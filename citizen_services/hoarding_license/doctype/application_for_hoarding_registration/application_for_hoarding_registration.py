# Copyright (c) 2025, Sadikur Rahman and contributors
# For license information, please see license.txt

import frappe
from frappe import _
import json
from frappe.model.document import Document
import datetime
from erpnext.accounts.utils import get_fiscal_year
from frappe.utils import nowdate,now
from frappe.utils import nowdate, getdate, today
from frappe import _
import re
from frappe.model.workflow import apply_workflow
from frappe.model.mapper import get_mapped_doc
from frappe.utils import cint, now, getdate, flt
from citizen_services.hoarding_license.api.common_utils import create_demand_hoarding
from enp_integration.emudra import emudra_verification
from citizen_services.hoarding_license.utils.common import hoarding_log_error



class ApplicationForHoardingRegistration(Document):
    
    def on_update(self):
        self.update_on_demand_generation()
        self.final_approval()
        
    def update_on_demand_generation(self):
        if not self.get("__islocal"):
            doc_before_save = self.get_doc_before_save()
            if (
                doc_before_save
                and doc_before_save.workflow_state != "Approved by HOD"
                and self.workflow_state == "Inspection Done"
            ):
                
                if flt(self.application_processing_fee) > 0:
                    create_demand_hoarding(self.name,"Application For Hoarding Registration","Demand generated from Hoarding Application","Hoarding Application Number")
                    self.demand_date = now()
                    
                    

    def final_approval(self):
        if not self.get("__islocal"):
            doc_before_save = self.get_doc_before_save()

            if (
                doc_before_save
                and self.workflow_state == "Approved by HOD"
            ):
                master_docs = frappe.get_all(
                    "Hoarding Non Company License Master",
                    filters={"application_number": self.name},
                    fields=["name"]
                )

                for m in master_docs:
                    master_doc = frappe.get_doc("Hoarding Non Company License Master", m.name)

                    master_doc.connection_date = now()
                    master_doc.is_approved = 1
                    master_doc.save(ignore_permissions=True)
                    self.db_set("hoarding_license_id", m.name)
                    
    
    @frappe.whitelist()               
    def create_collection(self):
        date = nowdate()
        fiscal_year_name = get_fiscal_year(date=date,as_dict=1).get('name')
        if not date:
                date = today()
        if self.is_non_company == 1:
            is_non_company = 1
            application_number = self.name
        else:
            is_non_company = 0

        if self.cash:
            payment_mode = "Cash"
        elif self.cheque_act:
            payment_mode = "Cheque"
        elif self.pos:
            payment_mode = "POS"
        else:
            payment_mode = "NetBanking"
        
        credit_doc = frappe.get_doc({
            "doctype": "Hoarding Collection",
            "ulb": self.ulb,
            "application_number": application_number,
            "posting_date": date,
            "assessment_year": fiscal_year_name,
            "month": getdate(nowdate()).month,
            "is_non_company": is_non_company,
            "amount": self.application_processing_fee,
            "remark": "Payment from Hoarding Application",
            "applicant_name": self.applicant_name,
            "mobile_number": self.mobile_number,
            "reference_doctype": "Application For Hoarding Registration",
            "reference_id": self.name,
            "mode_of_collection": self.mode_of_collection,
            "payment_mode": payment_mode,
            "collection_status": "Completed"
        })
        credit_doc.flags.ignore_links = True
        credit_doc.save(ignore_permissions=True)
        self.db_set("payment_collected_date", date)
        
            


    
@frappe.whitelist()
def get_company_data(ulb, registration_number):
    parent = frappe.db.get_value("Hoarding License Master", {
        "select_ulb": ulb,
        "name": registration_number
    }, "name")

    if not parent:
        return {"error": "No matching Hoarding License Master record found."}

    owner_details = frappe.get_all("Hoarding Owners Details",  
        filters={"parent": parent},
        fields=["name1", "mobile_number","email"]
    )

    return {
        "owners": owner_details or []
    }


@frappe.whitelist()
def digi_sign_method(name):
    try:
        #master_docs = frappe.get_all(
        #    "Hoarding Non Company License Master",
        #    filters={"application_number": name},
        #    fields=["name"]
        #)

        #m = master_docs[0]
        master_doc = frappe.get_doc("Hoarding Non Company License Master", name)
        if master_doc:
            e_sign_url=emudra_verification(master_doc.ulb,"Hoarding Non Company License Master",master_doc.name, "esigned_certificate_url",master_doc.esigned_certificate_url)
            return e_sign_url, master_doc.name
    except Exception as e:
         hoarding_log_error("E-Mudra Failed", frappe.get_traceback())
         

@frappe.whitelist()
def update_digi_sign(digi_id, e_sig_url, application_number):
    try:
        # Fetch all active child records
        license_details = frappe.get_all(
            "License Certificate Details",
            filters={
                "parent": digi_id,
                "certificate_status": "Active"
            },
            fields=["name"]
        )

        if not license_details:
            frappe.throw(f"No active License Certificate Details found for {digi_id}")

        # Loop through active child records and update
        for detail in license_details:
            child_doc = frappe.get_doc("License Certificate Details", detail.name)
            child_doc.digital_signature = True
            child_doc.certificate_with_signature = e_sig_url
            child_doc.flags.ignore_permissions = True
            child_doc.save()

        # Update the application document
        application_doc = frappe.get_doc("Application For Hoarding Registration", application_number)
        application_doc.digital_signature = True
        application_doc.save()

        frappe.db.commit()

    except Exception as e:
        hoarding_log_error("Hoarding Certificate Update Signature Failed", frappe.get_traceback())
        

@frappe.whitelist()
def test_update_digi_sign(digi_id,e_sig_url,application_number):
    try:
        hoarding_doc = frappe.get_doc("Hoarding Non Company License Master", {"name":digi_id})
        hoarding_doc.digital_signature = True
        hoarding_doc.esigned_certificate_url = e_sig_url
        hoarding_doc.flags.ignore_permissions = True
        hoarding_doc.save()
        application_doc = frappe.get_doc("Application For Hoarding Registration", application_number)
        application_doc.digital_signature = True
        application_doc.save()
        frappe.db.commit()
    except Exception as e:
        hoarding_log_error("Hoarding Certificate Update Signature Failed", frappe.get_traceback())
       

@frappe.whitelist()
def error_log_digital_signature(hoarding_id=None, error_message=None, error_stack=None):
    try:
        log_msg = f"JS Error while checking digital signature for Hoarding ID {hoarding_id or 'N/A'}"
        log_detail = f"\nError Message: {error_message}\nError Stack:\n{error_stack}"
        hoarding_log_error(log_msg, log_detail,hoarding_id=hoarding_id)
    except Exception as e:
        hoarding_log_error("Hoarding Certificate JS Error Logging Failed", frappe.get_traceback(),hoarding_id=hoarding_id)