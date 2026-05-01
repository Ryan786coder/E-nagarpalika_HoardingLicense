# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.utils.pdf import get_pdf
from datetime import datetime
from frappe.model.document import Document
from frappe.model.workflow import apply_workflow
from frappe.model.mapper import get_mapped_doc
from enp_integration.modules.payment import create_payment_request
from frappe.utils import formatdate
from frappe.model.naming import make_autoname


import re

from citizen_services.marriage_certificate.doctype \
    .marriage_certificate_registration.marriage_certificate_registration \
    import send_sms_otp


class MarriageCertificateCashDesk(Document):

    def autoname(self):
        prefix = f"{self.ulb_city_code}-MGR-"
        self.name = make_autoname(prefix + ".YY.-.########")

    def validate(self):
        if self.is_new() and self.upi and self.mode_of_collection == "ULB":

            email = (
                self.groom_email_id
                if self.groom_email_id and is_valid_email(self.groom_email_id)
                else "abc@gmail.com"
            )

            payment_request = create_payment_request(
                customer_name=f"{self.groom_first_name} {self.groom_last_name}",
                mobile_no=self.epay_mobile_number,
                amount=self.total_amount,
                email=email,
                ref_document="Marriage Certificate Registration",
                ref_name=self.application_id,
                document_type=self.doctype,
                document_name=self.name,
                ulb_code=self.ulb_city_code,
                enp_payment_gateway=self.enp_payment_gateway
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
                "Marriage Certificate Demand",
                {"application_id": self.application_id},
                ["static_amount", "creation"]
            )

            penalty = 0

            today_date = datetime.today().date()
            application_date = creation.date()
            due_days = abs((application_date - today_date).days)
            penalty = penalty_calculator(due_days, self.ulb_city_code)

            frappe.db.set_value(
                "Marriage Certificate Demand",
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
            if int(self.pos) or int(self.cash) or int(self.challan) or is_cheque:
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
        if int(self.challan):
            payment_mode = "Challan"
        self.user_id = frappe.session.user
        demand_doc = frappe.get_value(
            "Marriage Certificate Demand",
            {"application_id": self.application_id},
            "name"
        )
        if not demand_doc:
            frappe.throw("No demand found.")

        demand = frappe.get_doc("Marriage Certificate Demand", demand_doc)
        
        if int(demand.is_cleared):
            frappe.throw("Demand already cleared.")

        collection_doc = get_mapped_doc(
            self.doctype,
            self.name,
            { self.doctype: { "doctype": "Marriage Certificate Collection" } },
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

        frappe.db.set_value(
            "Marriage Certificate Registration",
            self.application_id,
            "workflow_state",
            "Payment Received"
        )

        frappe.db.commit()

        # reg_doc = frappe.get_doc("Marriage Certificate Registration", self.application_id)
        # if reg_doc.workflow_state == "Approved":
        #     frappe.flags.ignore_permissions = True
        #     try:
        #         apply_workflow(reg_doc, "Collect Payment")
        #         reg_doc.reload()
        #     finally:
        #         frappe.flags.ignore_permissions = False

    @frappe.whitelist()
    def upsert_cash_desk_details(self):
        try:
            if not self.application_id:
                frappe.throw("Application ID is required")

            reg = frappe.db.get_value(
                "Marriage Certificate Registration",
                self.application_id,
                [
                    "ulb_city_code", "date_of_marriage", "bride_first_name",
                    "bride_last_name", "bride_mobile_no", "bride_email_id",
                    "groom_first_name", "groom_last_name", "groom_mobile_no",
                    "groom_email_id", "is_old", "creation"
                ],
                as_dict=True
            )

            if not reg:
                frappe.throw(f"No Marriage Certificate Registration found for {self.application_id}")

            for field, value in reg.items():
                setattr(self, field, value)

            self.challan_depositor_name = f"{reg.get('groom_first_name', '')} {reg.get('groom_last_name', '')}"

            is_old = int(reg.get("is_old"))

            if is_old:
                demand_name = frappe.db.get_value(
                    "Marriage Certificate Demand",
                    {"application_id": self.application_id},
                    "name"
                )
                if demand_name:
                    demand = frappe.get_doc("Marriage Certificate Demand", demand_name)

                    penalty = 0

                    today_date = datetime.today().date()
                    creation = (
                        reg.get("creation").date()
                        if reg.get("creation")
                        else datetime.today().date()
                    )
                    application_date = creation
                    due_days = abs((application_date - today_date).days)
                    penalty = int(penalty_calculator(due_days, self.ulb_city_code))

                    frappe.db.set_value(
                        "Marriage Certificate Demand",
                        {"application_id": self.application_id},
                        "penalty",
                        penalty
                    )

                    amount = demand.get("static_amount")

                    self.static_amount = amount
                    self.penalty = penalty
                    self.total_amount = amount + penalty

                else:
                    demand_doc = frappe.new_doc("Marriage Certificate Demand")

                    today_date = datetime.today().date()

                    rate_config = frappe.db.get_value(
                        "Marriage Amount Configuration",
                        {"ulb_city_code": self.ulb_city_code},
                        "name"
                    )

                    if not rate_config:
                        frappe.throw("Rate configuration missing for this ULB")

                    rate_data = frappe.get_all(
                        "Marriage Rate Mapping Table",
                        filters={
                            "parent": rate_config,
                            "valid_from": ("<=", today_date),
                            "valid_to": (">=", today_date)
                        },
                        fields=["amount"],
                        limit_page_length=1
                    )

                    if not rate_data:
                        frappe.throw("No valid rate mapping found for today's date")

                    amount = int(rate_data[0].amount)

                    penalty = 0

                    today_date = datetime.today().date()
                    application_date = (
                        reg.get("creation").date()
                        if reg.get("creation")
                        else datetime.today().date()
                    )
                    due_days = abs((application_date - today_date).days)
                    penalty = int(penalty_calculator(due_days, self.ulb_city_code))

                    demand_doc.application_id = self.application_id
                    demand_doc.ulb_city_code = self.ulb_city_code
                    demand_doc.static_amount = amount
                    demand_doc.penalty = penalty
                    demand_doc.total_amount = amount + penalty

                    demand_doc.save(ignore_permissions=True)

                    self.static_amount = amount
                    self.penalty = penalty
                    self.total_amount = amount + penalty

            else:

                demand_name = frappe.db.get_value(
                    "Marriage Certificate Demand",
                    {"application_id": self.application_id},
                    "name"
                )

                if not demand_name:
                    frappe.throw("No demand found for this Marriage Certificate")

                demand = frappe.get_doc("Marriage Certificate Demand", demand_name)

                if demand.is_cleared:
                    frappe.throw("Demand already cleared")
                
                amount = demand.get("static_amount")
                
                penalty = 0

                today_date = datetime.today().date()
                creation = reg.get("creation").date()
                application_date = creation
                due_days = abs((application_date - today_date).days)
                penalty = penalty_calculator(due_days, self.ulb_city_code)

                demand.static_amount = amount
                demand.penalty = penalty
                demand.total_amount = amount + penalty

                demand.save(ignore_permissions=True)

                self.static_amount = amount
                self.penalty = penalty
                self.total_amount = amount + penalty

        except Exception:
            frappe.log_error(frappe.get_traceback(), "set_cash_desk_details Failed")
            return False

    
    def after_insert(self):
        doc = frappe.get_doc("Marriage Certificate Registration", self.application_id)
        send_payment_received_sms(doc,self.name)


def send_payment_received_sms(doc, transaction_id):
    today_date = formatdate(frappe.utils.nowdate(), "mm-dd-yyyy")

    message = (
        f"प्रिय नागरिक, आपके द्वारा विवाह पंजीयन आवेदन क्र. {doc.name} के संबंध में "
        f"राशि रु {doc.total_amount} का शुल्क भुगतान दिनांक {today_date} को किया गया है| "
        f"आपकी रसीद क्र. {transaction_id} है| राशि की खाते में सफल प्राप्ति उपरांत "
        f"भुगतान मान्य कर दिया जावेगा| नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
    )

    mobiles = [doc.bride_mobile_no, doc.groom_mobile_no]
    mobiles = [m for m in mobiles if m]

    for mobile in mobiles:
        send_sms_otp(
            mobile=mobile,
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

    doc = frappe.get_doc("Marriage Certificate Cash Desk", doc_name)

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

    template_path = "citizen_services/templates/includes/marriage_pdf_templates/marriage_bill_template.html"

    if lang:
        template_path = "citizen_services/templates/includes/marriage_pdf_templates/marriage_bill_hindi_template.html"

    if citizen:
        template_path = "citizen_services/templates/includes/marriage_pdf_templates/marriage_citizen_bill.html"

    html = frappe.render_template(template_path, {
        "logo_photo": logo_photo,
        "doc": doc,
        "application_date": creation_date,
        "ulb_city": ulb_name,
        "amount_in_words": num_to_words_rupees(int(doc.total_amount)) if doc.total_amount else "",
    })

    if lang:
        current_language = frappe.local.lang
        frappe.local.lang = lang
    if lang:
        frappe.local.lang = current_language

    pdf = get_pdf(html)

    return pdf

@frappe.whitelist()
def get_duplicate_receipt_data(marriage_id, ulb_city_code):
    filters = {}
    filters["payment_status"] = "Completed"
    if marriage_id:
        filters["application_id"] = marriage_id
    if ulb_city_code:
        filters["ulb_city_code"] = ulb_city_code

    return frappe.get_all(
        "Marriage Certificate Cash Desk",
        filters=filters,
        fields=[
            "name",
            "application_id",
            "payment_status",
            "user_id",
            "total_amount",
        ]
    )


def num_to_words_rupees(number):
    ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
            "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
            "Seventeen", "Eighteen", "Nineteen"]

    tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"]

    def two_digit_word(n):
        if n < 20:
            return ones[n]
        else:
            return tens[n // 10] + (" " + ones[n % 10] if n % 10 != 0 else "")

    def three_digit_word(n):
        word = ""
        if n >= 100:
            word += ones[n // 100] + " Hundred"
            if n % 100 != 0:
                word += " and "
        word += two_digit_word(n % 100)
        return word

    def int_to_indian_words(n):
        parts = []
        if n >= 10**7:
            parts.append(two_digit_word(n // 10**7) + " Crore")
            n %= 10**7
        if n >= 10**5:
            parts.append(two_digit_word(n // 10**5) + " Lakh")
            n %= 10**5
        if n >= 1000:
            parts.append(two_digit_word(n // 1000) + " Thousand")
            n %= 1000
        if n > 0:
            parts.append(three_digit_word(n))
        return " ".join([p for p in parts if p])

    # Split into rupees and paise
    rupees = int(number)
    paise = round((number - rupees) * 100)

    words = ""
    if rupees > 0:
        words += int_to_indian_words(rupees) + " Rupees"
    if paise > 0:
        if words:
            words += " and "
        words += int_to_indian_words(paise) + " Paise"
    if not words:
        words = "Zero Rupees"
    
    return words + " Only"


def penalty_calculator(due_days, ulb_city_code):

    rate_data = frappe.get_all(
        'Marriage Penalty Config Child',
        filters={
            'parent': ulb_city_code,
            'parenttype': 'Marriage Penalty Config',
            'from_days': ('<=', due_days),
            'to_days': ('>=', due_days)
        },
        fields=['penalty_charge'],
        limit_page_length=1
    )

    return rate_data[0].get("penalty_charge", 0) if rate_data else 0









    