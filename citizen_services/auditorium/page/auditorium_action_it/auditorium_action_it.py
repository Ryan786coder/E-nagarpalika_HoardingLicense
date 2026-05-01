import frappe
from frappe.utils import formatdate

# ---------------- Helper ----------------
def get_permitted_ulb(user):
    """Returns a list of ULB codes the current user has permission to access."""
    permitted = frappe.get_all(
        "User Permission",
        filters={"user": user, "allow": "ULB"},
        fields=["for_value"]
    )
    return [p["for_value"] for p in permitted]

def get_ulb_map(ulb_codes):
    """Fetch ULB names in bulk to reduce DB queries."""
    if not ulb_codes:
        return {}
    ulbs = frappe.get_all("ULB", filters={"name": ["in", ulb_codes]}, fields=["name", "ulb_name"])
    return {u.name: u.ulb_name for u in ulbs}

# ---------------- Functions ----------------
@frappe.whitelist()
def get_action_item_details(application_no):
    if not application_no:
        return None

    user_ulbs = get_permitted_ulb(frappe.session.user)

    doc_list = frappe.get_all(
        "Application for Auditorium",
        filters={
            "name": application_no,
            **({"ulb_city_code": ["in", user_ulbs]} if user_ulbs else {})
        },
        fields=[
            "name", "first_name", "middle_name", "last_name", "ulb_city_code",
            "mobile_number", "address", "creation", "from_booking_date", "to_booking_date",
            "workflow_state"
        ],
        limit=1
    )

    if not doc_list:
        return None

    doc = doc_list[0]
    full_name = " ".join(part for part in [doc.first_name, doc.middle_name, doc.last_name] if part).strip()
    ulb_name = get_ulb_map([doc.ulb_city_code]).get(doc.ulb_city_code, "")

    return {
        "name": doc.name,
        "applicant_name": full_name,
        "mobile_number": doc.mobile_number,
        "address": doc.address,
        "city": ulb_name,
        "application_date": formatdate(doc.creation, "dd-mm-yyyy"),
        "from_booking_date": formatdate(doc.from_booking_date, "dd-mm-yyyy"),
        "to_booking_date": formatdate(doc.to_booking_date, "dd-mm-yyyy"),
        "service_status": doc.workflow_state or "Pending"
    }


@frappe.whitelist()
def get_latest_action_items():
    user_ulbs = get_permitted_ulb(frappe.session.user)

    filters = {"ulb_city_code": ["in", user_ulbs]} if user_ulbs else {}

    docs = frappe.get_all(
        "Application for Auditorium",
        filters=filters,
        fields=[
            "name", "first_name", "middle_name", "last_name", "ulb_city_code",
            "mobile_number", "address", "creation", "from_booking_date", "to_booking_date",
            "workflow_state"
        ],
        order_by="creation desc",
        limit=50
    )

    ulb_codes = list(set(doc.ulb_city_code for doc in docs if doc.ulb_city_code))
    ulb_map = get_ulb_map(ulb_codes)

    result = []
    for doc in docs:
        full_name = " ".join(part for part in [doc.first_name, doc.middle_name, doc.last_name] if part).strip()
        ulb_name = ulb_map.get(doc.ulb_city_code, "")

        result.append({
            "name": doc.name,
            "applicant_name": full_name,
            "mobile_number": doc.mobile_number,
            "address": doc.address,
            "city": ulb_name,
            "application_date": formatdate(doc.creation, "dd-mm-yyyy"),
            "from_booking_date": formatdate(doc.from_booking_date, "dd-mm-yyyy"),
            "to_booking_date": formatdate(doc.to_booking_date, "dd-mm-yyyy"),
            "service_status": doc.workflow_state or "Pending"
        })

    return result


@frappe.whitelist()
def get_application_details_sidebar(application_no):
    if not application_no:
        return None

    user_ulbs = get_permitted_ulb(frappe.session.user)
    doc = frappe.get_doc("Application for Auditorium", application_no)

    if user_ulbs and doc.ulb_city_code not in user_ulbs:
        frappe.throw("You do not have permission to access this application.")

    full_name = " ".join(part for part in [doc.first_name, doc.middle_name, doc.last_name] if part).strip()
    ulb_name = get_ulb_map([doc.ulb_city_code]).get(doc.ulb_city_code, "")

    from_booking = formatdate(doc.from_booking_date, "dd-mm-yyyy")
    to_booking = formatdate(doc.to_booking_date, "dd-mm-yyyy")

    return {
        "name": doc.name,
        "applicant_name": full_name,
        "first_name": doc.first_name or "",
        "last_name": doc.last_name or "",
        "mobile_no": doc.mobile_number or "",
        "alternate_number": doc.alternate_number or "",
        "address": doc.address or "",
        "ulb": doc.ulb_city_code or "",
        "city_ulb": ulb_name,
        "landmark": doc.landmark or "",
        "service": doc.type_of_services or "",
        "type_of_service": doc.sub_services or "",
        "from_booking_date": from_booking,
        "to_booking_date": to_booking,
        "ward": doc.ward or "",
        "service_reason": doc.reason_for_booking or "",
        "total_service_charges": doc.total_service_charges or 0,
        "service_time": doc.service_time or "",
        "capacity": doc.capacity or "",
        "service_status": doc.workflow_state or "",
        "remark": doc.remark or "",
        "completion_remark": doc.completion_remark or "",
        "pin_code": doc.pin_code or ""
    }


@frappe.whitelist()
def update_application_status(application_no, new_status, remarks=None, complete_remarks=None, total_amount=None):
    if not application_no or not new_status:
        frappe.throw("Application number and new status are required.")

    user_ulbs = get_permitted_ulb(frappe.session.user)
    doc = frappe.get_doc("Application for Auditorium", application_no)

    if user_ulbs and doc.ulb_city_code not in user_ulbs:
        frappe.throw("You do not have permission to update this application.")

    doc.workflow_state = new_status

    if remarks:
        doc.remark = remarks

    if complete_remarks:
        doc.completion_remark = complete_remarks

    try:
        amount = int(total_amount)
        if amount > 0:
            doc.total_service_charges = amount
    except (TypeError, ValueError):
        pass

    doc.save(ignore_permissions=True)
    frappe.db.commit()
    return {"status": "success", "new_status": new_status}
