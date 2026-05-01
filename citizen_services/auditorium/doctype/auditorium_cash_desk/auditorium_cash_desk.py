# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import frappe
import re
from frappe import _
from frappe.model.workflow import apply_workflow
from frappe.utils.pdf import get_pdf
from datetime import datetime
from frappe.model.document import Document
from frappe.model.mapper import get_mapped_doc
from enp_integration.modules.payment import create_payment_request
from frappe.utils import formatdate, money_in_words


class AuditoriumCashDesk(Document):

    def validate(self):
        if self.is_new() and self.upi and self.mode_of_collection == "ULB":

            email = (
                self.email_address
                if self.email_address and is_valid_email(self.email_address)
                else "abc@gmail.com"
            )

            payment_request = create_payment_request(
                self.enp_payment_gateway,
                self.applicant_name,
                self.epay_mobile_number,
                self.total_amount,
                email,
                "Application for Auditorium",
                self.application_id,
                self.doctype,
                self.name,
                ulb_code=self.ulb_city_code
            )

            if payment_request.get("status") == "Failed":
                self.set("upi", 0)
                frappe.throw(_(payment_request.get("message")))

    @frappe.whitelist()
    def preprocess_amount(self):
        try:
            static_amount, creation = frappe.db.get_value(
                "Auditorium Demand",
                {"application_id": self.application_id},
                ["static_amount", "creation"]
            )

            penalty = 0

            frappe.db.set_value(
                "Auditorium Demand",
                {"application_id": self.application_id},
                "penalty",
                penalty
            )

            return static_amount, penalty

        except Exception as e:
            return {"error": str(e)}

    @frappe.whitelist()
    def complete_collection(self, is_cheque=False):
        try:
            if int(self.pos) or int(self.cash) or is_cheque:
                self._complete_collection()
                self.payment_status = "Completed"
                if is_cheque:
                    self.is_check_approved = 1

            self.save(ignore_permissions=True)
            return True
        except Exception:
            return False

    def _complete_collection(self):
        payment_mode = "Cash"
        if int(self.cheque):
            payment_mode = "Cheque"
        if int(self.pos):
            payment_mode = "POS"
        if int(self.upi):
            payment_mode = "UPI"

        self.user_id = frappe.session.user

        demand_name = frappe.get_value(
            "Auditorium Demand",
            {"application_id": self.application_id},
            "name"
        )

        if not demand_name:
            frappe.throw(_("No demand found."))

        demand = frappe.get_doc("Auditorium Demand", demand_name)

        if demand.is_cleared:
            frappe.throw(_("Demand already cleared."))

        collection_doc = get_mapped_doc(
            self.doctype,
            self.name,
            {self.doctype: {"doctype": "Auditorium Collection"}},
            ignore_permissions=True
        )

        collection_doc.payment_status = "Completed"
        collection_doc.application_id = self.application_id
        collection_doc.payment_mode = payment_mode
        collection_doc.total_amount = self.total_amount or 0
        collection_doc.insert(ignore_permissions=True)

        demand.static_amount = self.static_amount
        demand.penalty = self.penalty
        demand.is_cleared = 1
        demand.save(ignore_permissions=True)

        reg_doc = frappe.get_doc("Application for Auditorium", self.application_id)
        if reg_doc.workflow_state == "Approved":
            frappe.flags.ignore_permissions = False
            try:
                apply_workflow(reg_doc, "Approve")
                reg_doc.reload()
            finally:
                frappe.flags.ignore_permissions = True

    @frappe.whitelist()
    def upsert_cash_desk_details(self):
        try:
            if not self.application_id:
                return

            reg = frappe.db.get_value(
                "Application for Auditorium",
                self.application_id,
                [
                    "ulb_city_code", "first_name", "last_name", "type_of_services",
                    "creation", "from_booking_date", "to_booking_date",
                    "mobile_number", "email_address", "address",
                    "sub_services", "total_service_charges"
                ],
                as_dict=True
            )

            if not reg:
                frappe.throw(_("Application for Auditorium not found"))

            for field, value in reg.items():
                setattr(self, field, value)

            from_date = reg.get("from_booking_date")
            to_date = reg.get("to_booking_date")

            if from_date and to_date:
                service_date = f"{formatdate(from_date, 'dd-mm-yyyy')} to {formatdate(to_date, 'dd-mm-yyyy')}"
            elif from_date:
                service_date = formatdate(from_date, "dd-mm-yyyy")
            else:
                service_date = ""

            self.service_name = "Application for Auditorium"
            self.applicant_name = f"{reg.get('first_name')} {reg.get('last_name')}"
            self.application_datetime = reg.get("creation")
            self.service_required_date = service_date

            demand_name = frappe.get_value(
                "Auditorium Demand",
                {"application_id": self.application_id},
                "name"
            )

            demand = frappe.get_doc("Auditorium Demand", demand_name)

            if demand.is_cleared:
                frappe.throw(_("Demand already cleared"))

            self.total_amount = demand.total_amount or 0
            self.static_amount = demand.static_amount

        except Exception:
            frappe.log_error(frappe.get_traceback(), "upsert_cash_desk_details Failed")
            return False


def is_valid_email(email: str) -> bool:
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None


@frappe.whitelist()
def download_cash_desk_files(doc_name, marriage_id, language=None):
    report_pdf = generate_cash_desk_pdf(doc_name, lang=language)

    if report_pdf:
        frappe.local.response.filename = f"{marriage_id}.pdf"
        frappe.local.response.filecontent = report_pdf
        frappe.local.response.type = "download"
    else:
        frappe.throw(_("Could not generate PDF."))


def generate_cash_desk_pdf(doc_name, lang=None, citizen=False):
    doc = frappe.get_doc("Auditorium Cash Desk", doc_name)

    ulb_name = frappe.get_doc("ULB", doc.ulb_city_code).ulb_name

    base_url = frappe.utils.get_url()
    logo_url = frappe.db.get_value("Website Settings", "Website Settings", "app_logo")
    logo_photo = f"{base_url}/{logo_url}"

    creation_date = doc.creation.date()

    template_path = "citizen_services/templates/includes/auditorium_bill_receipt.html"
    if lang:
        template_path = "citizen_services/templates/includes/auditorium_bill_receipt_hindi.html"
    if citizen:
        template_path = "citizen_services/templates/includes/citizen_auditorium_bill_receipt.html"

    old_lang = frappe.local.lang
    if lang:
        frappe.local.lang = lang

    html = frappe.render_template(template_path, {
        "logo_photo": logo_photo,
        "doc": doc,
        "application_date": creation_date,
        "ulb_city": ulb_name,
        "amount_in_words": money_in_words(doc.total_amount),
        "service_date": doc.service_required_date
    })

    frappe.local.lang = old_lang

    return get_pdf(html)


def penalty_calculator(static_amount, application_date, ulb_city_code):
    rate_config = frappe.db.get_value(
        "Auditorium Rate List",
        {"ulb_city_code": ulb_city_code},
        "name"
    )

    if not rate_config:
        return 0

    rate_data = frappe.get_all(
        "Auditorium Rate Configuration",
        filters={
            "parent": rate_config,
            "valid_from": ("<=", application_date),
            "valid_to": (">=", application_date)
        },
        fields=["penalty"],
        limit_page_length=1
    )

    if not rate_data:
        return 0

    return int((static_amount * rate_data[0].penalty) // 100)
