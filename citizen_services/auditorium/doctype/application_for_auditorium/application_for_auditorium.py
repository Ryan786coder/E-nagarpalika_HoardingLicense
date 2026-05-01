import frappe
from frappe import _
from frappe.utils import now
from datetime import datetime, date
from enp_integration.sms import send_sms
from frappe.model.mapper import get_mapped_doc
from frappe.model.document import Document
from frappe.utils import now_datetime
from citizen_services.funeral_van.doctype.funeral_van.funeral_van import auto_fill_mandatory_na


class ApplicationforAuditorium(Document):

    def validate(self):
        auto_fill_mandatory_na(self)
        self.create_payment_demand()

    def on_update(self):
        receipt_number = None
        sor_record = frappe.get_value(
            "Auditorium Collection",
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
            var_service_charge = getattr(self, 'total_service_charges', '')   

            # Dynamically create message and template_id based on workflow_state
            if self.workflow_state == "Pending":
                message = f"प्रिय नागरिक, सभागार/सार्वजनिक मनोरंजन पार्क/सार्वजनिक पार्क की बुकिंग हेतु आपका आवेदन क्र. {var_name} दिनांक {var_date} को म.प्र. ई-नगरपालिका पोर्टल पर सफलतापूर्वक प्राप्त हो गया है। नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
                template_id = "1007260155669264766"  

            elif self.workflow_state == "Approved":
                message = f"Dear Citizen, your application for Auditorium/Public Amusement/Public Garden is mentioned in your application no. {var_name}. Verification of {var_date} has been completed. Please log in with your contact number and pay the mandatory fee amount of Rs. {var_service_charge} for availing the service at: https://uatctz.uatenagarpalika.in/login . If you prefer another payment mode, please visit your respective ULB. Urban Development and Housing Department, M.P. Information by the Government."
                template_id = "1007009835997496131" 

            elif self.workflow_state == "Rejected":
                message = f"प्रिय नागरिक, सभागार/सार्वजनिक मनोरंजन पार्क/सार्वजनिक पार्क की बुकिंग हेतु आपके आवेदन क्र. {var_name}, को निरस्त किया जाता है। कारण:{self.remark}|  अधिक जानकारी हेतु {var_name} पर क्लिक करें। नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
                template_id = "1007097907675255158" 

            elif self.workflow_state == "In Progress":
                message = f"प्रिय नागरिक, सभागार/सार्वजनिक मनोरंजन पार्क/सार्वजनिक पार्क की बुकिंग हेतु आपके आवेदन क्र. {var_name} के संबंध में राशि रु {var_service_charge} का शुल्क भुगतान दिनांक {var_date} को किया गया है| आपकी रसीद क्र. {receipt_number} है| राशि की खाते में सफल प्राप्ति उपरांत भुगतान मान्य कर दिया जावेगा| नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
                template_id = "1007731562606935662"  

            elif self.workflow_state == "Completed":
                message = f"प्रिय नागरिक, सभागार/सार्वजनिक मनोरंजन पार्क/सार्वजनिक पार्क की बुकिंग हेतु आपके आवेदन क्र. {var_name} के संबंध में दिनांक  {var_date} को कार्यवाही पूर्ण की गयी है| नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
                template_id = "1007159884564849298" 

            
            print("Msg:", message)
            send_sms_otp(self.mobile_number, message, template_id)

        
    # -------------------------------Create Demand -------------------------------------------------------
    def create_payment_demand(self):
        try:
            if self.workflow_state == "Approved":
                
                exists = frappe.db.exists("Auditorium Demand", {"application_id": self.name})
                if exists:
                    return
                demand_doc = get_mapped_doc(
                    self.doctype,
                    self.name,
                    {
                        self.doctype: {
                            "doctype": "Auditorium Demand"
                        }
                    }
                )
                
                demand_doc.static_amount = self.total_service_charges
                demand_doc.total_amount = self.total_service_charges
                demand_doc.application_id = self.name
                demand_doc.insert(ignore_permissions=True, ignore_mandatory=True)

        except Exception:
            pass
	
@frappe.whitelist()
def send_sms_otp(mobile, message, template_id):
    response = send_sms(
        recipient=mobile,
        message=message,
        template_id=template_id
    )
    return response


@frappe.whitelist()
@frappe.validate_and_sanitize_search_inputs
def get_sub_service(doctype, txt, searchfield, start, page_len, filters):
    ulb = filters.get("ulb")
    if not ulb:
        return []

    # Fetch sub-services for selected ULB
    rate_list = frappe.get_value("Auditorium Rate List", {"ulb_city_code": ulb}, "name")

    if rate_list:
        services_list = frappe.db.get_all(
            "Auditorium Rate Configuration",
            filters={"parent": rate_list},
            pluck="sub_service"
        )
    else:
        services_list = []

    services_list.append(["Other"])



    return [[s] for s in services_list]


@frappe.whitelist()
@frappe.validate_and_sanitize_search_inputs
def get_service_time(doctype, txt, searchfield, start, page_len, filters):
    ulb = filters.get("ulb")
    service_time_list = []

    # Try to fetch based on ULB
    if ulb:
        rate_list = frappe.get_value("Auditorium Rate List", {"ulb_city_code": ulb}, "name")
        if rate_list:
            service_time_list = frappe.db.get_all(
                "Auditorium Rate Configuration",
                filters={"parent": rate_list},
                pluck="service_time"
            )

    # Fallback: if no ULB data found, show all service_time from master doctype
    if not service_time_list or filters.get("sub_service") == "Other":
        service_time_list = frappe.db.get_all(
            "Auditorium Service Time",
            pluck="name"
        )

    # Return distinct values
    return [[st] for st in list(set(service_time_list)) if st]


# ----------------Rate Config----------------
@frappe.whitelist()
def get_service_charge(ulb, sub_services, days):
    rate_list = frappe.get_value("Auditorium Rate List", {"ulb_city_code": ulb}, "name")
    if not rate_list:
        return {"status": "error", "message": "Rate list not found for this ULB"}

    details = frappe.get_all(
        "Auditorium Rate Configuration",
        filters={
            "parent": rate_list,
            "sub_service": sub_services
        },
        fields=["amount"],
        limit=1
    )

    if not details:
        return {"status": "error", "message": f"No rate found for sub-service {sub_services}"}

    rate = details[0].amount or 0

    try:
        total_amount = float(rate) * int(days)
    except Exception:
        return {"status": "error", "message": "Invalid days or rate value"}

    return {
        "status": "success",
        "sub_service": sub_services,
        "rate_per_day": rate,
        "days": days,
        "total_amount": total_amount
    }


@frappe.whitelist()
def check_booked_slots(ulb, sub_service, from_date, to_date):
    if not ulb or not sub_service or not from_date:
        return []

    bookings = frappe.db.get_all(
        "Application for Auditorium",
        filters={
            "ulb_city_code": ulb,
            "sub_services": sub_service,
            "workflow_state": ["not in", ["Rejected", "Cancelled"]],
            "from_booking_date": ["between", [from_date, to_date]]
        },
        fields=["name", "from_booking_date", "service_time"]
    )

    return bookings
