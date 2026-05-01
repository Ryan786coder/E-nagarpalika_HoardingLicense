import frappe
from frappe.utils import formatdate

@frappe.whitelist()
def get_water_applications(filters=None):
    import json
    if isinstance(filters, str):
        filters = json.loads(filters)

    # Always enforce Approved
    conditions = {"workflow_state": "Approved"}

    # Apply filters
    if filters:
        if filters.get("ulb_city_code"):
            conditions["ulb_city_code"] = filters["ulb_city_code"]
        if filters.get("application_no"):
            conditions["name"] = ["like", f"%{filters['application_no']}%"]
        if filters.get("mobile_number"):
            conditions["mobile_number"] = ["like", f"%{filters['mobile_number']}%"]
        if filters.get("email_id"):
            conditions["email_id"] = ["like", f"%{filters['email_id']}%"]
        if filters.get("applicant_name"):
            conditions["first_name"] = ["like", f"%{filters['applicant_name']}%"]

    docs = frappe.get_all(
        "Request for Water Tanker Supply",
        filters=conditions,
        fields=[
            "name", "first_name", "middle_name", "last_name",
            "address", "creation", "service_required_date", "workflow_state"
        ]
    )

    result = []
    for doc in docs:
        full_name = " ".join(filter(None, [doc.first_name, doc.middle_name, doc.last_name]))
        result.append({
            "name": doc.name,
            "applicant_name": full_name.strip(),
            "address": doc.address,
            "application_date": formatdate(doc.creation, "dd-mm-yyyy"),
            "service_date": formatdate(doc.service_required_date),
            "service_status": doc.workflow_state or "Pending"
        })

    return result
