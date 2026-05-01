import frappe
from frappe.utils import formatdate

# ---------------- Helper ----------------
def get_permitted_ulb(user):
    """
    Returns a list of ULBs the current user has permission to access.
    """
    permitted = frappe.get_all(
        "User Permission",
        filters={"user": user, "allow": "ULB"},
        fields=["for_value"]
    )
    return [p["for_value"] for p in permitted]

# ---------------- Functions ----------------
@frappe.whitelist()
def get_action_item_details(application_no=None, applicant_name=None, mobile_number=None):
    """
    Search by Application No OR Applicant Name OR Mobile Number
    """
    user_ulbs = get_permitted_ulb(frappe.session.user)

    filters = {}

    # ULB permission filter
    if user_ulbs:
        filters["ulb_city_code"] = ["in", user_ulbs]

    # Application number filter (exact)
    if application_no:
        filters["name"] = application_no

    # Mobile number filter (partial match)
    if mobile_number:
        filters["mobile_number"] = ["like", f"%{mobile_number}%"]

    docs = frappe.get_all(
        "Request for Litter Collection",
        filters=filters,
        fields=[
            "name",
            "first_name",
            "middle_name",
            "last_name",
            "ulb_city_code",
            "mobile_number",
            "address",
            "creation",
            "service_required_date",
            "workflow_state"
        ],
        order_by="creation desc",
        limit_page_length=20
    )

    result = []

    for doc in docs:
        full_name = " ".join(
            part for part in [doc.first_name, doc.middle_name, doc.last_name] if part
        ).strip()

        # Applicant name filter (partial match)
        if applicant_name and applicant_name.lower() not in full_name.lower():
            continue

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
            "applicant_name": full_name,
            "mobile_number": doc.mobile_number,
            "address": doc.address,
            "city": ulb_name,
            "application_date": formatdate(doc.creation, "dd-mm-yyyy"),
            "service_required_date": formatdate(doc.service_required_date, "dd-mm-yyyy"),
            "service_status": doc.workflow_state or "Pending"
        })

    return result


@frappe.whitelist()
def get_latest_action_items():
    user_ulbs = get_permitted_ulb(frappe.session.user)

    filters = {}
    if user_ulbs:  # Only filter by ULB if user has assigned ULBs
        filters["ulb_city_code"] = ["in", user_ulbs]

    docs = frappe.get_all(
        "Request for Litter Collection",
        filters=filters,
        fields=[
            "name", "first_name", "middle_name", "last_name","ulb_city_code","mobile_number",
            "address", "creation", "service_required_date", "workflow_state"
        ],
        order_by="creation desc",
        limit=50
    )
    
    result = []
    for doc in docs:
        full_name = " ".join(part for part in [doc.first_name, doc.middle_name, doc.last_name] if part).strip()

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
            "applicant_name": full_name,
            "mobile_number": doc.mobile_number,
            "address": doc.address,
            "city": ulb_name,
            "application_date": formatdate(doc.creation, "dd-mm-yyyy"),
            "service_required_date": formatdate(doc.service_required_date, "dd-mm-yyyy"),
            "service_status": doc.workflow_state or "Pending"
        })

    return result


@frappe.whitelist()
def get_application_details_sidebar(application_no):
    if not application_no:
        return None

    user_ulbs = get_permitted_ulb(frappe.session.user)
    doc = frappe.get_doc("Request for Litter Collection", application_no)

    if user_ulbs and doc.ulb_city_code not in user_ulbs:
        frappe.throw("You do not have permission to access this application.")

    full_name = " ".join(part for part in [doc.first_name, doc.middle_name, doc.last_name] if part).strip()

    # ULB details
    ulb_code = doc.ulb_city_code or ""
    ulb_name = ""

    if ulb_code:
        try:
            ulb_doc = frappe.get_doc("ULB", ulb_code)
            ulb_name = ulb_doc.ulb_name or ""
        except frappe.DoesNotExistError:
            pass# ULB details
    ulb_code = doc.ulb_city_code or ""
    ulb_name = ""

    if ulb_code:
        try:
            ulb_doc = frappe.get_doc("ULB", ulb_code)
            ulb_name = ulb_doc.ulb_name or ""
        except frappe.DoesNotExistError:
            pass

    # Fetch Type of Service Name
    service_type_name = ""
    if doc.type_of_service:
        service_type_doc = frappe.db.get_value(
            "Types of Services",
            {"service_code": doc.type_of_service},
            "service_type"
        )
        service_type_name = service_type_doc or ""

    # Fetch file URL safely
    file_url = None
    if doc.photo_of_litter:
        file_url = frappe.db.get_value("File", {"file_url": doc.photo_of_litter}, "file_url")

    return {
        "name": doc.name,
        "applicant_name": full_name,
        "first_name": doc.first_name,
        "last_name": doc.last_name,
        "mobile_no": doc.mobile_number or "",
        "alternate_number": doc.alternate_number or "",
        "address": doc.address or "",
        "ulb": doc.ulb_city_code,
        "ulb_code": ulb_code,
        "city_ulb": ulb_name or "",
        "landmark": doc.landmark or "",
        "service": doc.service or "",
        "type_of_service": service_type_name,
        "service_required_date": doc.service_required_date.strftime('%d/%m/%Y') if doc.service_required_date else "",
        "ward": doc.ward or "",
        "service_reason": doc.service_reason or "",
        "total_service_charge": doc.total_service_charge or 0,
        "service_status": doc.workflow_state,
        "remark": doc.remark,
        "email_address": doc.email_address,
        "pin_code": doc.pin_code,
        "photo_of_litter": file_url
    }


@frappe.whitelist()
def update_application_status(application_no, new_status, remarks=None, complete_remarks=None):
    if not application_no or not new_status:
        frappe.throw("Request number and new status are required.")

    user_ulbs = get_permitted_ulb(frappe.session.user)
    doc = frappe.get_doc("Request for Litter Collection", application_no)

    if user_ulbs and doc.ulb_city_code not in user_ulbs:
        frappe.throw("You do not have permission to update this application.")

    if int(doc.total_service_charge) == 0:
        new_status = "In Progress"
    doc.workflow_state = new_status

    if remarks:
        doc.remark = remarks  

    if complete_remarks:
        doc.complete_remark = complete_remarks  

    doc.save(ignore_permissions=True)
    frappe.db.commit()
    return {"status": "success", "new_status": new_status}
