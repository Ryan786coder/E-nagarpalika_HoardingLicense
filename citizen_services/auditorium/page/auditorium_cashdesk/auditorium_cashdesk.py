import frappe
from frappe.utils import formatdate, format_datetime

@frappe.whitelist()
def get_auditorium_applications(filters=None):
    import json
    if isinstance(filters, str):
        filters = json.loads(filters)

    conditions = {
        "workflow_state": "Approved"  
    }

    if filters.get("select_cityulb"):
        conditions["ulb_city_code"] = filters["select_cityulb"]
    if filters.get("application_no"):
        conditions["name"] = ["like", f"%{filters['application_no']}%"]
    if filters.get("mobile_number"):
        conditions["mobile_number"] = ["like", f"%{filters['mobile_number']}%"]
    if filters.get("email_id"):
        conditions["email_id"] = ["like", f"%{filters['email_id']}%"]
    if filters.get("applicant_name"):
        conditions["first_name"] = ["like", f"%{filters['applicant_name']}%"]

    docs = frappe.get_all("Application for Auditorium",
        filters=conditions,
        fields=[
            "name", "first_name", "middle_name", "last_name", 
            "address", "creation", "from_booking_date","to_booking_date", "workflow_state"
        ]
    )

    result = []
    for doc in docs:
        if doc.middle_name:
            full_name = f"{doc.first_name} {doc.middle_name} {doc.last_name}"
        else:
            full_name = f"{doc.first_name} {doc.last_name}"

        result.append({
            "name": doc.name,
            "applicant_name": full_name.strip(),
            "address": doc.address,
            "application_date": formatdate(doc.creation, "dd-mm-yyyy"),
            "service_date": formatdate(doc.from_booking_date),
            "service_status": doc.workflow_state or "Pending"
        })

    return result
