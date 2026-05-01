# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from datetime import datetime
from enp_integration.sms import send_sms
from frappe.utils import formatdate,nowdate


class FuneralVan(Document):

    def validate(self):
        auto_fill_mandatory_na(self)
    def on_update(self):
        if self.has_value_changed("workflow_state"):
            alert_sms_on_workflow_change(self)
            self.handle_workflow_state()

    def handle_workflow_state(self):
        if self.workflow_state == "Approved":
            if self.total_service_charge == 0:
                self.flags.skip_workflow_handler = True
                self.db_set("workflow_state", "In Progress")
                return
            mobile_number = self.mobile_number

            applicant_name = " ".join(filter(None, [self.first_name, self.middle_name, self.last_name]))

            self.create_demand(
                application_id=self.name,
                ulb_city_code=self.ulb_city_code,
                applicant_name=applicant_name,
                mobile_number=mobile_number,
                address=self.address,
                application_datetime=self.application_date_and_time,
                service_name=self.doctype,
                type_of_service=self.service,
                static_amount=self.total_service_charge,
                remarks=self.remarks,
                total_amount=self.total_service_charge
            )

    def create_demand(self, **kwargs):
        exists = frappe.db.exists(
            "Services On Request Demand", {"application_id": kwargs.get("application_id")}
        )
        if exists:
            return

        demand_doc = frappe.get_doc({
            "doctype": "Services On Request Demand",
            "application_id": kwargs.get("application_id"),
            "ulb_city_code": kwargs.get("ulb_city_code"),
            "applicant_name": kwargs.get("applicant_name"),
            "mobile_number": kwargs.get("mobile_number"),
            "address": kwargs.get("address"),
            "application_datetime": kwargs.get("application_datetime"),
            "service_name": kwargs.get("service_name"),
            "type_of_service": kwargs.get("type_of_service"),
            "static_amount": kwargs.get("static_amount"),
            "remarks": kwargs.get("remarks"),
            "total_amount":kwargs.get("total_amount")
        })

        demand_doc.insert(ignore_permissions=True, ignore_mandatory=True)




# def alert_sms_on_approval(doc):
#     if doc.workflow_state == "Pending":
#         message = (
#             f"शव वाहन सुविधा हेतु आपका आवेदन क्र. {doc.name} दिनांक {doc.service_required_date} "
#             f"को म.प्र. ई-नगरपालिका पोर्टल पर सफलतापूर्वक प्राप्त हो गया है। "
#             f"नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
#         )
#         template_id = "1007036119529887711"


#         mobile_number = doc.mobile_number
#         ulb_city_code = doc.ulb_city_code
#         doctype = doc.doctype
#         docname = doc.name

#         send_sms_otp(mobile_number=mobile_number,
#         message=message,
#             template_id=template_id,
#             doctype=doctype,
#             docname=docname,
#             ulb_city_code=ulb_city_code
#         )

def alert_sms_on_workflow_change(doc):
    """
    Send SMS based on workflow_state
    """

    SMS_CONFIG = {
        "Pending": {
            "template_id": "1007036119529887711",
            "message": (
                "शव वाहन सुविधा हेतु आपका आवेदन क्र. {application_no} दिनांक {date} "
                "को म.प्र. ई-नगरपालिका पोर्टल पर सफलतापूर्वक प्राप्त हो गया है। "
                "नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
            ),
            "vars": lambda d: {
                "application_no": d.name,
                "date": formatdate(d.service_required_date)
            }
        },

        "Approved": {
            "template_id": "1007177065368223880",
            "message": (
                "शव वाहन सुविधा हेतु आपके आवेदन क्र. {application_no} का सत्यापन पूर्ण कर लिया गया है| "
                "कृप्या सेवा प्राप्ति हेतु अनिवार्य शुल्क राशि रु {amount} का भुगतान करने हेतु {payment_link} पर क्लिक करें। "
                "नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
            ),
            "vars": lambda d: {
                "application_no": d.name,
                "amount": d.total_service_charge,
                "payment_link": "https://uatctz.uatenagarpalika.in/login"
            }
        },

        "In Progress": {
            
            "template_id": "1007761400047634884",
            "message": (
                "शव वाहन सुविधा हेतु आपके आवेदन क्र. {application_no} के संबंध में "
                "राशि रु {amount} का शुल्क भुगतान दिनांक {payment_date} को किया गया है| "
                "आपकी रसीद क्र. {receipt_no} है| "
                "राशि की खाते में सफल प्राप्ति उपरांत भुगतान मान्य कर दिया जावेगा| "
                "नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
            ),
            "vars": lambda d: {
                "application_no": d.name,
                "amount": d.total_service_charge,
                "payment_date": formatdate(d.modified),
                "receipt_no": frappe.db.get_value("Services On Request Collection",{"service_name": doc.doctype,"application_id": doc.name},"name") or ""
            }
        },

        "Completed": {
            "template_id": "1007884704687658370",
            "message": (
                "शव वाहन सुविधा हेतु आपके आवेदन क्र. {application_no} के संबंध में "
                "दिनांक {completed_date} को कार्यवाही पूर्ण की गयी है| "
                "नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
            ),
            "vars": lambda d: {
                "application_no": d.name,
                "completed_date": formatdate(d.modified)
            }
        }
    }

    config = SMS_CONFIG.get(doc.workflow_state)
    if not config:
        return

    variables = config["vars"](doc)
    message = config["message"].format(**variables)

    send_sms_otp(
        mobile_number=doc.mobile_number,
        message=message,
        template_id=config["template_id"],
        doctype=doc.doctype,
        docname=doc.name,
        ulb_city_code=doc.ulb_city_code
    )


def send_sms_otp(mobile_number, message, template_id, doctype, docname, ulb_city_code):
    response = send_sms(
        recipient=mobile_number,
        message=message,
        template_id=template_id,
        doctype=doctype,
        docname=docname,
        ulb=ulb_city_code
    )
    return response




ALLOWED_FIELD_TYPES = ["Data", "Link", "Small Text", "Select"]

def auto_fill_mandatory_na(doc):
    if doc.owner != "DBT":
        return
    doctype_meta = frappe.get_meta(doc.doctype)

    for df in doctype_meta.fields:
        if not df.fieldname:
            continue
        if df.reqd and df.fieldtype in ALLOWED_FIELD_TYPES:
            current_value = doc.get(df.fieldname)
            if not current_value:
                doc.set(df.fieldname, "N/A")



@frappe.whitelist()
def rate_for_funeral_van(ulb_city_code, service):
    cache_key = f"funeral_van_rate::{ulb_city_code}::{service}"
    cached_amount = frappe.cache().get_value(cache_key)

    if cached_amount is not None:
        return cached_amount

    amount = frappe.db.get_value(
        "Services On Request Rate Configuration",
        filters={
            "service_name": "Funeral Van",
            "type_of_service": service,
            "parent": ulb_city_code,
            "valid_from": ["<=", nowdate()],
            "valid_to": [">=", nowdate()],
        },
        fieldname="amount"
    )

    amount = amount or 0

    frappe.cache().set_value(cache_key, amount, expires_in_sec=3600)

    return amount
