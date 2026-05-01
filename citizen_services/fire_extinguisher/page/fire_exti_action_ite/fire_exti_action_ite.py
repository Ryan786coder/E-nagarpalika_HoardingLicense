import frappe
from frappe.utils import formatdate

@frappe.whitelist()
def get_action_item_details(application_no):
    if not application_no:
        return None

    doc = frappe.get_all(
        "Request for Fire Extinguisher",
        filters={"name": application_no},
        fields=[
            "name", "first_name", "middle_name", "last_name","ulb_city_code","mobile_number",
            "address", "creation", "service_required_date", "workflow_state","email_address","pin_code"
        ],
        limit=1
    )

    if not doc:
        return None

    doc = doc[0]

    first = doc.first_name or ""
    middle = doc.middle_name or ""
    last = doc.last_name or ""

    full_name = " ".join(part for part in [first, middle, last] if part).strip()

    # Get ULB Name
    ulb_name = ""
    if doc.ulb_city_code:
        try:
            ulb_doc = frappe.get_doc("ULB", doc.ulb_city_code)
            ulb_name = ulb_doc.ulb_name or ""
        except frappe.DoesNotExistError:
            pass


    return {
        "name": doc.name,
        "applicant_name": full_name.strip(),
        "mobile_number": doc.mobile_number,
        "address": doc.address,
        "city": ulb_name,
        "application_date": formatdate(doc.creation, "dd-mm-yyyy"),
        "service_required_date": formatdate(doc.service_required_date, "dd-mm-yyyy"),
        "service_status": doc.workflow_state or "Pending"
    }


@frappe.whitelist()
def get_latest_action_items():
    docs = frappe.get_all(
        "Request for Fire Extinguisher",
        fields=[
            "name", "first_name", "middle_name", "last_name","ulb_city_code","mobile_number",
            "address", "creation", "service_required_date", "workflow_state","email_address","pin_code"
        ],
        order_by="creation desc",
        limit=50
    )
    
    result = []
    for doc in docs:
        first = doc.first_name or ""
        middle = doc.middle_name or ""
        last = doc.last_name or ""

        full_name = " ".join(part for part in [first, middle, last] if part).strip()

        # Get ULB Name
        ulb_name = ""
        if doc.ulb_city_code:
            try:
                ulb_doc = frappe.get_doc("ULB", doc.ulb_city_code)
                ulb_name = ulb_doc.ulb_name or ""
            except frappe.DoesNotExistError:
                pass


        result.append({
            "name": doc.name,
            "applicant_name": full_name.strip(),
            "mobile_number": doc.mobile_number,
            "address": doc.address,
            "city":ulb_name,
            "application_date": formatdate(doc.creation, "dd-mm-yyyy"),
            "service_required_date": formatdate(doc.service_required_date, "dd-mm-yyyy"),
            "service_status": doc.workflow_state or "Pending"
        })

    return result

@frappe.whitelist()
def get_application_details_sidebar(application_no):
    if not application_no:
        return None

    doc = frappe.get_doc("Request for Fire Extinguisher", application_no)

    first = doc.get("first_name") or ""
    middle = doc.get("middle_name") or ""
    last = doc.get("last_name") or ""
    full_name = " ".join(part for part in [first, middle, last] if part).strip()

    # ULB details
    ulb_code = doc.ulb_city_code or ""
    ulb_name = ""

    if ulb_code:
        try:
            ulb_doc = frappe.get_doc("ULB", ulb_code)
            ulb_name = ulb_doc.ulb_name or ""
        except frappe.DoesNotExistError:
            pass

    service_required_date = doc.get("service_required_date")
    formatted_service_required_date = (
        service_required_date.strftime('%d/%m/%Y') if service_required_date else ""
    )

    return {
        "name": doc.name,
        "applicant_name": full_name,
        "first_name": first,
        "last_name": last,
        "mobile_no": doc.get("mobile_number") or "",
        "alternate_number": doc.get("alternate_number") or "",
        "address": doc.get("address") or "",
        "ulb": doc.get("ulb_city_code") or "",
        "ulb_code": ulb_code,
        "city_ulb": ulb_name,
        "landmark": doc.get("landmark") or "",
        "service": doc.get("service") or "",
        "type_of_service": doc.get("type_of_service") or "",
        "service_required_date": formatted_service_required_date,
        "ward": doc.get("ward") or "",
        "service_reason": doc.get("service_reason") or "",
        "total_service_charge": doc.get("total_service_charge") or 0,
        "service_status": doc.get("workflow_state") or "",
        "remark": doc.get("remark") or "",
        "email_address": doc.get("email_address") or "",
        "pin_code": doc.get("pin_code") or ""
    }



@frappe.whitelist()
def update_application_status(application_no, new_status, remarks=None, complete_remarks=None):
    if not application_no or not new_status:
        frappe.throw("Request number and new status are required.")

    doc = frappe.get_doc("Request for Fire Extinguisher", application_no)
    if int(doc.total_service_charge) == 0:
        new_status = "In Progress"
    doc.workflow_state = new_status

    # For Pending -> Approved/Rejected flow
    if remarks:
        doc.remark = remarks  

    # For In Progress -> Completed flow
    if complete_remarks:
        doc.complete_remark = complete_remarks  

    doc.save(ignore_permissions=True)
    frappe.db.commit()
    return {"status": "success", "new_status": new_status}

