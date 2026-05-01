import frappe
from frappe.model.document import Document
from frappe.utils import cint
from enp_integration.sms import send_sms
from frappe.utils import now_datetime
from frappe.utils import getdate, nowdate, now_datetime

from citizen_services.services_on_request.\
    doctype.services_on_request_cash_desk.\
    services_on_request_cash_desk\
import create_demand
from citizen_services.funeral_van.doctype.funeral_van.funeral_van import auto_fill_mandatory_na


class RequestForMobileToilet(Document):
    def validate(self):
        auto_fill_mandatory_na(self)
        if self.workflow_state == "Approved":
            create_demand(
                doctype=self.doctype,
                docname=self.name,
                config_doctype="Services On Request Rate List",
                config_child_doctype="Services On Request Rate Configuration",
                type_of_service=self.service,
                ulb_city_code=self.ulb_city_code,
                amount=self.total_service_charge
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
                message = f"प्रिय नागरिक, चलित शौचालय सुविधा हेतु आपका आवेदन क्र. {var_name} दिनांक {var_date} को म.प्र. ई-नगरपालिका पोर्टल पर सफलतापूर्वक प्राप्त हो गया है। नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|" 
                template_id = "1007434102783136940"  

            elif self.workflow_state == "Approved":
                message = f"Dear Citizen,your application for mobile toilet facility is given in your application no. {var_name}. Verification of {var_date} has been completed. Please log in with your contact number and pay the mandatory fee amount of Rs. {var_service_charge} for availing the service at: https://uatctz.uatenagarpalika.in/login . If you prefer another payment mode, please visit your respective ULB. Urban Development and Housing Department, M.P. Information by the Government."
                template_id = "1007009835997496131" 

            elif self.workflow_state == "Rejected":
                message = f"प्रिय नागरिक, चलित शौचालय सुविधा हेतु आपके आवेदन क्र. {var_name}, को निरस्त किया जाता है। कारण:{self.remark}|  अधिक जानकारी हेतु {var_name} पर क्लिक करें। नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
                template_id = "1007967212758735986" 

            elif self.workflow_state == "In Progress":
                message = f"प्रिय नागरिक, चलित शौचालय सुविधा हेतु आपके आवेदन क्र. {var_name} के संबंध में राशि रु {var_service_charge} का शुल्क भुगतान दिनांक {var_date} को किया गया है| आपकी रसीद क्र. {receipt_number} है| राशि की खाते में सफल प्राप्ति उपरांत भुगतान मान्य कर दिया जावेगा| नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
                template_id = "1007476878438207412"  

            elif self.workflow_state == "Completed":
                message = f" प्रिय नागरिक, चलित शौचालय सुविधा हेतु आपके आवेदन क्र. {var_name} के संबंध में दिनांक  {var_date} को कार्यवाही पूर्ण की गयी है| नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
                template_id = "1007422651527651616" 

            
            print("Msg:", message)
            send_sms_otp(self.mobile_number, message, template_id)


@frappe.whitelist()
def send_sms_otp(mobile, message, template_id):
    response = send_sms(
        recipient=mobile,
        message=message,
        template_id=template_id
    )
    return response

@frappe.whitelist()
def mt_get_service_charge(
    ulb_city_code=None,
    no_of_mobile_toilet_required=None,
    mobile_toilet_required=None,
    day=None,
    type_of_service =None,
    from_date = None,
    to_date = None
    ):

    from frappe.utils import cint, getdate

    total = 0
    day = cint(day or 1)

    if not ulb_city_code:
        return {"total_service_charge": 0}

    rate_list = frappe.get_value("Services On Request Rate List", {"ulb": ulb_city_code}, "name")
    if not rate_list:
        return {"total_service_charge": 0}

    service_type = type_of_service or None

    details = frappe.get_all(
        "Services On Request Rate Configuration",
        filters={
            "parent": rate_list,
            "parenttype": "Services On Request Rate List",
            "parentfield": "rate_details",
            "type_of_service": service_type,
            "valid_from": ["<=", from_date],
            "valid_to": [">=", to_date],
        },
        fields=["amount"],
        limit=1
    )


    rate = details[0].amount if details else 0

    # Calculate total charge
    if no_of_mobile_toilet_required and no_of_mobile_toilet_required != "Other":
        total = cint(no_of_mobile_toilet_required) * rate * day
    elif no_of_mobile_toilet_required == "Other":
        if mobile_toilet_required and str(mobile_toilet_required).isdigit():
            total = cint(mobile_toilet_required) * rate * day

    return {"total_service_charge": total}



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