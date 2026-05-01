import frappe
from frappe.model.document import Document
from enp_integration.sms import send_sms
from frappe.utils import getdate
from frappe.utils import nowdate
from frappe.utils import today
from frappe.utils import now_datetime


from citizen_services.services_on_request.\
    doctype.services_on_request_cash_desk.\
    services_on_request_cash_desk\
import create_demand
from citizen_services.funeral_van.doctype.funeral_van.funeral_van import auto_fill_mandatory_na



class SepticSewerageApplication(Document):

    def validate(self):
        auto_fill_mandatory_na(self)
        if self.workflow_state == "Approved":
            create_demand(
                doctype=self.doctype,
                docname=self.name,
                config_doctype="Services On Request Rate List",
                config_child_doctype="Services On Request Rate Configuration",
                type_of_service=self.type_of_service,
                ulb_city_code=self.ulb_city_code,
            )

    def on_update(self):
        # Fetch receipt_number dynamically from Services On Request Collection
        receipt_number = None
        sor_record = frappe.get_value(
            "Services On Request Collection",
            {"application_id": self.name},
            "name"
        )
        if sor_record:
            receipt_number = sor_record
        else:
            receipt_number = "N/A"

        if self.workflow_state:
            var_name = self.name
            var_date = now_datetime().strftime("%d-%m-%Y")
            var_service_charge = getattr(self, 'total_service_charge', '')   

            # Dynamically create message and template_id based on workflow_state
            if self.workflow_state == "Pending":
                message = f"प्रिय नागरिक, सेप्टिक टैंक/सीवरेज की सफाई हेतु आपका आवेदन क्र. {var_name} दिनांक {var_date} को म.प्र. ई-नगरपालिका पोर्टल पर सफलतापूर्वक प्राप्त हो गया है। नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
                template_id = "1007262217261205440"  

            elif self.workflow_state == "Approved":
                message = f"Dear Citizen, your application for cleaning of septic tank/sewerage is mentioned in your application no. {var_name}. Verification of {var_date} has been completed. Please log in with your contact number and pay the mandatory fee amount of Rs. {var_service_charge} for availing the service at: https://uatctz.uatenagarpalika.in/login . If you prefer another payment mode, please visit your respective ULB. Urban Development and Housing Department, M.P. Information by the Government."
                template_id = "1007009835997496131" 

            elif self.workflow_state == "Rejected":
                message = f"प्रिय नागरिक, सेप्टिक टैंक/सीवरेज की सफाई हेतु आपके आवेदन क्र. {var_name}, को निरस्त किया जाता है। कारण:{self.remark}|  अधिक जानकारी हेतु {var_name} पर क्लिक करें। नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
                template_id = "1007871934484364293" 

            elif self.workflow_state == "In Progress":
                message = f"प्रिय नागरिक, सेप्टिक टैंक/सीवरेज की सफाई हेतु आपके आवेदन क्र. {var_name} के संबंध में राशि रु {var_service_charge} का शुल्क भुगतान दिनांक {var_date} को किया गया है| आपकी रसीद क्र. {receipt_number} है| राशि की खाते में सफल प्राप्ति उपरांत भुगतान मान्य कर दिया जावेगा| नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
                template_id = "1007854870584855607"  

            elif self.workflow_state == "Completed":
                message = f" प्रिय नागरिक, सेप्टिक टैंक/सीवरेज की सफाई हेतु आपके आवेदन क्र. {var_name} के संबंध में दिनांक  {var_date} को कार्यवाही पूर्ण की गयी है| नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
                template_id = "1007854870584855607" 

            
            print("Msg:", message)
            send_sms_otp(self.mobile_number, message, template_id)



    def autoname(self):
        year_suffix = frappe.utils.now_datetime().strftime('%y') 
        prefix = f"SC-{year_suffix}-"

        last = frappe.db.sql(f"""
            SELECT name FROM `tabSeptic Sewerage Application`
            WHERE name LIKE %s
            ORDER BY CAST(SUBSTRING(name, LENGTH(%s) + 1) AS UNSIGNED) DESC
            LIMIT 1
        """, (prefix + "%", prefix))

        if last:
            last_name = last[0][0]
            last_number_part = last_name.split('-')[-1]
            last_number = int(last_number_part)
            next_number = last_number + 1
        else:
            next_number = 1

        new_name = f"{prefix}{str(next_number).zfill(10)}"

        while frappe.db.exists("Septic Sewerage Application", new_name):
            next_number += 1
            new_name = f"{prefix}{str(next_number).zfill(10)}"

        self.name = new_name



@frappe.whitelist()
def send_sms_otp(mobile, message, template_id):
    response = send_sms(
        recipient=mobile,
        message=message,
        template_id=template_id
    )
    return response


# ----------------Rate Config----------------
@frappe.whitelist()
def get_service_charge(ulb, service_required_date, tank_size_liters):

    # Get parent rate list for this ULB
    rate_list = frappe.get_value("Services On Request Rate List", {"ulb": ulb}, "name")

    frappe.logger().info(f"Found Rate List: {rate_list}")
    if not rate_list:
        return None

    details = frappe.get_all(
        "Services On Request Rate Configuration",
        filters={
            "parent": rate_list,
            "parenttype": "Services On Request Rate List",
            "parentfield": "rate_details",
            "type_of_service": tank_size_liters,
            "valid_from": ["<=", getdate(service_required_date)],
            "valid_to": [">=", getdate(service_required_date)]
        },
        fields=["amount"],
        limit=1
    )

    frappe.logger().info(f"Child Table Query Result: {details}")

    if details:
        return details[0].amount
    return 0


#-----------------------------Auto-Rejected----------------------
# def auto_reject_unpaid_applications():
#     today = nowdate()

#     applications = frappe.get_all(
#         "Septic Sewerage Application",
#         filters={
#             "workflow_state": "Approved",
#             "service_required_date": ["<", today]
#         },
#         fields=["name", "workflow_state"]
#     )

#     if not applications:
#         frappe.logger().info("No applications found for auto rejection.")
#         return

#     for app in applications:
#         doc = frappe.get_doc("Septic Sewerage Application", app.name)

#         # Reject only if payment is not received
#         if doc.workflow_state != "In Progress":
#             doc.workflow_state = "Rejected"
#             doc.remark = "Payment not completed on time. Auto-rejected by scheduler."

#             # Save ignoring permissions → scheduler runs as Administrator
#             doc.save(ignore_permissions=True)

#     frappe.db.commit()
#     frappe.logger().info(f"Auto rejected {len(applications)} unpaid applications.")




@frappe.whitelist()
@frappe.validate_and_sanitize_search_inputs
def get_types_of_service(doctype, txt, searchfield, start, page_len, filters):
    ulb = filters.get("ulb")
    service = filters.get("doctype")

    if not ulb:
        return []

    codes = frappe.db.get_all(
        "Services On Request Rate Configuration",
        filters={"parent": ulb, "parenttype": "Services On Request Rate List", "service_name": service},
        pluck="type_of_service"
    )

    if not codes:
        frappe.msgprint("No type_of_service codes found for this ULB + service")
        return []

    rows = frappe.db.get_all(
        "Types of Services",
        filters={
            "name": ["in", codes],
            "is_disabled": 0
        },
        fields=["name", "service_type"]
    )

    return [[r["name"], r["service_type"]] for r in rows]



