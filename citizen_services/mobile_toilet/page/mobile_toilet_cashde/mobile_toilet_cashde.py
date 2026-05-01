import frappe
from frappe.utils import formatdate, format_datetime

@frappe.whitelist()
def get_mobile_applications(filters=None):
    import json
    if isinstance(filters, str):
        filters = json.loads(filters)

    conditions = {
        "workflow_state": "Approved"  # Only fetch approved applications
    }

    if filters.get("ulb_city_code"):
        conditions["ulb_city_code"] = filters["ulb_city_code"]
    if filters.get("application_no"):
        conditions["name"] = ["like", f"%{filters['application_no']}%"]
    if filters.get("mobile_number"):
        conditions["mobile_number"] = ["like", f"%{filters['mobile_number']}%"]
    if filters.get("email_id"):
        conditions["email_address"] = ["like", f"%{filters['email_id']}%"]
    if filters.get("applicant_name"):
        conditions["first_name"] = ["like", f"%{filters['applicant_name']}%"]

    docs = frappe.get_all("Request For Mobile Toilet",
        filters=conditions,
        fields=[
            "name", "first_name", "middle_name", "last_name", 
            "address", "creation", "service_required_from_date", "workflow_state"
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
            "service_date": formatdate(doc.service_required_from_date),
            "service_status": doc.workflow_state or "Pending"
        })

    return result
