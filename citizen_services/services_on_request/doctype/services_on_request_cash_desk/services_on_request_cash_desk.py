# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

from datetime import datetime
import frappe
from frappe import _
from frappe.model.document import Document
from frappe.model.workflow import apply_workflow
from frappe.model.mapper import get_mapped_doc
from enp_integration.modules.payment import create_payment_request
from frappe.utils import today
from frappe.utils import formatdate

from frappe.model.naming import make_autoname

import re


class ServicesOnRequestCashDesk(Document):


    def autoname(self):
        prefix = f"{self.ulb_city_code}-SR-"
        self.name = make_autoname(prefix + ".YY.-.########")

    def after_insert(self):
        if self.cheque == 1:
            self.create_cheque_log()

    def create_cheque_log(self):
        try:
            cheque_log = frappe.new_doc("Citizen services Cheque Log")

            # General details
            cheque_log.ulb_city_code = self.ulb_city_code
            cheque_log.reference_doctype = self.doctype
            cheque_log.reference_document = self.name
            cheque_log.posting_date = today()
            cheque_log.status = "Pending"

            # Additional Details
            cheque_log.application_id = self.application_id
            cheque_log.requested_date_of_service = self.service_required_date
            cheque_log.service_name = self.service_name

            # Cheque Details
            cheque_log.total_amount = self.total_amount
            cheque_log.cheque_number = self.cheque_number
            cheque_log.cheque_bank_name = self.cheque_bank_name
            cheque_log.cheque_drawer = self.cheque_drawer_name
            cheque_log.cheque_date = self.cheque_date

            cheque_log.flags.ignore_permissions=True
            cheque_log.save()
        except Exception as e:
            print(frappe.get_traceback())

    def validate(self):
        if self.is_new() and self.upi and self.mode_of_collection == "ULB":

            email = (
                self.email_address
                if self.email_address and is_valid_email(self.email_address)
                else "abc@gmail.com"
            )

            payment_request = create_payment_request(
                customer_name=self.applicant_name,
                mobile_no=self.epay_mobile_number,
                amount=self.total_amount,
                email=email,
                ref_document=self.service_name,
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
        
    
    @frappe.whitelist()
    def upsert_cash_desk_details(self):

        try:
        
            if not self.application_id:
                frappe.throw("Application ID is required")

            fields = [
                "ulb_city_code", "service_required_date","creation", "total_service_charge",
                "first_name", "last_name", "mobile_number", "address",
            ]

            if self.service_name in ["Request For Mobile Toilet"]:
                fields.append("service_required_to_date")

            if self.service_name not in ["Request For Mobile Toilet", "Funeral Van"]:
                fields.append("type_of_service")


            reg = frappe.db.get_value(
                self.service_name, self.application_id,
                fields,
                as_dict=True
            )

            if not reg:
                frappe.throw(f"No {self.service_name} application found for {self.application_id}")

            for field, value in reg.items():
                setattr(self, field, value)

            from_date = reg.get("service_required_date")
            to_date = reg.get("service_required_to_date", "")


            if from_date and to_date:
                service_date = (
                    f"{formatdate(from_date, 'dd-mm-yyyy')} to "
                    f"{formatdate(to_date, 'dd-mm-yyyy')}"
                )
            elif from_date:
                service_date = formatdate(from_date, "dd-mm-yyyy")
            else:
                service_date = ""

            self.applicant_name = f"{reg.get('first_name', '')} {reg.get('last_name', '')}"
            self.service_required_date = service_date
            date_val = reg.get('creation')
            self.application_datetime = date_val.strftime("%d-%m-%Y") if date_val else ""

            demand_name = frappe.get_value(
                "Services On Request Demand",
                {"application_id": self.application_id},
                "name"
            )

            if not demand_name:
                frappe.throw("No demand found for this application")

            demand = frappe.get_doc("Services On Request Demand", demand_name)

            if demand.is_cleared:
                frappe.throw("Demand already cleared")

            self.total_amount = demand.total_amount or 0
            self.static_amount = demand.static_amount

        except Exception as e:
            frappe.log_error(frappe.get_traceback(), f"Upsert Cash Desk Failed for {self.service_name} ({self.application_id})")
            frappe.throw(f"Failed to update cash desk details for {self.service_name}: {str(e)}")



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
            "Services On Request Demand",
            {"application_id": self.application_id},
            "name"
        )
        if not demand_doc:
            frappe.throw("No demand found.")

        demand = frappe.get_doc("Services On Request Demand", demand_doc)
        
        if int(demand.is_cleared):
            frappe.throw("Demand already cleared.")

        collection_doc = get_mapped_doc(
            self.doctype,
            self.name,
            { self.doctype: { "doctype": "Services On Request Collection" } },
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
            self.service_name,
            self.application_id,
            "workflow_state",
            "In Progress"
        )

        frappe.db.commit()

        # reg_doc = frappe.get_doc(self.service_name, self.application_id)
        # if reg_doc.workflow_state == "Approved":
        #     frappe.flags.ignore_permissions = True
        #     # try:
        #     #     apply_workflow(reg_doc, "Approve")
        #     #     reg_doc.reload()
        #     # finally:
        #     #     frappe.flags.ignore_permissions = False
        #     frappe.db.set_value(
        #         self.service_name,
        #         self.application_id,
        #         "workflow_state",
        #         "In Progress"
        #     )



def is_valid_email(email: str) -> bool:
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None


def create_demand(
    *,
    doctype,
    docname,
    type_of_service,
    config_doctype,
    config_child_doctype,
    ulb_city_code,
    amount=None,
):
    exists = frappe.db.exists("Services On Request Demand", {"application_id": docname})
    if exists:
        return
    demand_doc = get_mapped_doc(
        doctype,
        docname,
        {
            doctype : {
                "doctype": "Services On Request Demand"
            }
        },
        ignore_permissions=True
    )

    if amount:
        demand_doc.static_amount = amount
        demand_doc.total_amount = amount
    else:

        today_date = datetime.today().date()

        rate_config = frappe.db.get_value(config_doctype, {'ulb': ulb_city_code}, 'name')

        if rate_config:
            rate_data = frappe.get_all(
                config_child_doctype,
                filters={
                    'parent': rate_config,
                    'type_of_service': type_of_service,
                    'valid_from': ('<=', today_date),
                    'valid_to': ('>=', today_date)
                },
                fields=['amount'],
                limit_page_length=1
            )

        demand_doc.static_amount = rate_data[-1].amount
        demand_doc.total_amount = rate_data[-1].amount
    demand_doc.application_id = docname
    demand_doc.service_name = doctype
    demand_doc.insert(ignore_permissions=True, ignore_mandatory=True)
