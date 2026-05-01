# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from datetime import datetime
from frappe.utils.pdf import get_pdf
from frappe.model.document import Document
from frappe.model.workflow import apply_workflow
from frappe.model.mapper import get_mapped_doc
from frappe.utils import formatdate
from enp_integration.modules.payment import create_payment_request

import re

from citizen_services.marriage_certificate.doctype \
    .marriage_certificate_registration.marriage_certificate_registration \
    import send_sms_otp

class MovieShootingCashDesk(Document):
    def validate(self):
        if self.is_new() and self.upi and self.mode_of_collection == "ULB":

            email = (
                self.applicant_email_address
                if self.applicant_email_address and is_valid_email(self.applicant_email_address)
                else "abc@gmail.com"
            )

            payment_request = create_payment_request(
                self.enp_payment_gateway,
                f"{self.applicant_first_name} {self.applicant_last_name}",
                self.epay_mobile_number,
                self.total_amount,
                email,
                "Movie Shooting Permission",
                self.application_id,
                self.doctype,
                self.name,
                ulb_code=self.ulb_city_code
            )
            if payment_request.get('status') == "Failed":
                self.set('upi', 0)
                frappe.throw(_(payment_request.get('message')))
            # else:
            #     self._complete_collection()
            #     self.payment_status = "Completed"
            #     self.save() 

    @frappe.whitelist()
    def preprocess_amount(self):

        try:
            static_amount, creation = frappe.db.get_value(
                "Movie Shooting Demand",
                {"application_id": self.application_id},
                ["static_amount", "creation"]
            )

            penalty = 0

            # today_date = datetime.today().date()
            # application_date = creation.date()
            # if abs((application_date - today_date).days) > 180:
            #     penalty = penalty_calculator(static_amount, application_date, self.ulb_city_code)

            frappe.db.set_value(
                "Movie Shooting Demand",
                {"application_id": self.application_id},  # filter
                "penalty",
                penalty
            )
                
            return static_amount, penalty
    
        except Exception as e:
            return {"error": str(e)}


    @frappe.whitelist()
    def complete_collection(self, is_cheque = False):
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
        demand_doc = frappe.get_value(
            "Movie Shooting Demand",
            {"application_id": self.application_id},
            "name"
        )
        if not demand_doc:
            frappe.throw("No demand found.")

        demand = frappe.get_doc("Movie Shooting Demand", demand_doc)
        
        if int(demand.is_cleared):
            frappe.throw("Demand already cleared.")

        collection_doc = get_mapped_doc(
            self.doctype,
            self.name,
            { self.doctype: { "doctype": "Movie Shooting Collection" } }
        )

        collection_doc.payment_status = "Completed"
        collection_doc.application_id = self.application_id
        collection_doc.payment_mode = payment_mode
        collection_doc.total_amount = self.total_amount or 0
        collection_doc.insert(ignore_permissions=True)

        demand.is_cleared = 1
        demand.save(ignore_permissions=True)

        reg_doc = frappe.get_doc("Movie Shooting Permission", self.application_id)
        if reg_doc.workflow_state == "Payment Pending":
            frappe.flags.ignore_permissions = True
            try:
                apply_workflow(reg_doc, "Collect Payment")
                reg_doc.reload()
            finally:
                frappe.flags.ignore_permissions = False

    @frappe.whitelist()
    def upsert_cash_desk_details(self):
        try:
            if self.application_id:
                reg = frappe.db.get_value(
                    "Movie Shooting Permission", self.application_id,
                    [
                        "ulb_city_code", "permission_charges", "other_charges", "total_amount", "sub_service",
                        "project_name", "director_name", "project_type", "production_house_name",
                        "production_registration_no", "office_address", "poc_mobile_no", "applicant_first_name",
                        "applicant_last_name", "applicant_email_address", "creation"
                    ],
                    as_dict=True
                )

                if not reg:
                    frappe.throw(f"No Movie Shooting Permission found for {self.application_id}")

                for field, value in reg.items():
                    setattr(self, field, value)

                creation_date = reg.get("creation")
                self.application_date = creation_date.strftime("%Y-%m-%m") if creation_date else None

                demand_name = frappe.get_value(
                    "Movie Shooting Demand",
                    {"application_id": self.application_id},
                    "name"
                )

                if not demand_name:
                    frappe.throw(f"No demand found for this Movie Shooting Application {self.application_id}")

                demand = frappe.get_doc("Movie Shooting Demand", demand_name)

                if int(demand.is_cleared):
                    frappe.throw("Demand already cleared")

        except Exception as e:
            frappe.log_error(frappe.get_traceback(), "set_cash_desk_details Failed")
            return False
    
    def after_insert(self):
        doc = frappe.get_doc("Movie Shooting Permission", self.application_id)
        send_payment_received_sms(doc, self.name)

def send_payment_received_sms(doc, transaction_id):
    today_date = formatdate(frappe.utils.nowdate(), "mm-dd-yyyy")

    message = (
        f"फ़िल्म शूटिंग की अनुमति हेतु आपके आवेदन क्र. "
        f"{doc.total_amount} के संबंध में राशि रु {doc.name} का शुल्क भुगतान दिनांक {today_date} को किया गया है| "
        f"आपकी रसीद क्र. {transaction_id} है| राशि की खाते में सफल प्राप्ति उपरांत भुगतान मान्य कर दिया जावेगा| "
        f"नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
    )

    send_sms_otp(
        mobile=doc.poc_mobile_no,
        message=message,
        template_id="1007276604819836552"
    )
        
def is_valid_email(email: str) -> bool:
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None


@frappe.whitelist()
def download_cash_desk_files(doc_name, marriage_id, citizen=False, language=None):

    report_pdf = generate_cash_desk_pdf(doc_name, citizen, lang=language)
    
    if report_pdf:
        frappe.local.response.filename = f"{marriage_id}.pdf"
        frappe.local.response.filecontent = report_pdf
        frappe.local.response.type = "download"
    else:
        frappe.throw(_("Could not generate PDF for the selected report type."))


def generate_cash_desk_pdf(doc_name, citizen, lang):

    doc = frappe.get_doc("Movie Shooting Cash Desk", doc_name)

    ulb_city = doc.ulb_city_code
    ulb_name = frappe.get_doc("ULB", ulb_city).ulb_name

    base_url = frappe.utils.get_url()
    logo_url = frappe.db.get_value("Website Settings", "Website Settings", "app_logo")
    logo_photo = f"{base_url}/{logo_url}"

    creation_date = doc.creation
    if isinstance(creation_date, str):
        creation_date = datetime.strptime(creation_date, "%Y-%m-%d %H:%M:%S.%f").date()
    else:
        creation_date = creation_date.date()

    template_path = "citizen_services/templates/includes/movie_pdf_templates/movie_bill_templates.html"

    if lang:
        template_path = "citizen_services/templates/includes/movie_pdf_templates/movie_bill_hindi_template.html"

    if citizen:
        template_path = "citizen_services/templates/includes/movie_pdf_templates/movie_citizen_bill.html"

    html = frappe.render_template(template_path, {
        "logo_photo": logo_photo,
        "doc": doc,
        "application_date": creation_date,
        "ulb_city": ulb_name,
        "amount_in_words": frappe.utils.money_in_words(int(doc.total_amount)) if doc.total_amount else "",
    })

    if lang:
        current_language = frappe.local.lang
        frappe.local.lang = lang
    if lang:
        frappe.local.lang = current_language

    pdf = get_pdf(html)

    return pdf


@frappe.whitelist()
def get_duplicate_receipt_data(movie_id, ulb_city_code):
    filters = {}
    filters["payment_status"] = "Completed"
    if movie_id:
        filters["application_id"] = movie_id
    if ulb_city_code:
        filters["ulb_city_code"] = ulb_city_code

    return frappe.get_all(
        "Movie Shooting Cash Desk",
        filters=filters,
        fields=[
            "name",
            "application_id",
            "payment_status",
            "user_id",
            "total_amount",
        ]
    )
