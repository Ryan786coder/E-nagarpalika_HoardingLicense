from frappe.utils import getdate, format_datetime, now_datetime
import frappe
from frappe.model.workflow import apply_workflow, get_transitions, WorkflowTransitionError

@frappe.whitelist()
def get_complaints(
    complaint_no=None,
    from_date=None,
    to_date=None,
    complaint_type=None,
    status=None,
    page=1,
    page_size=12
):
    """
    Server-side paginated complaints API with ULB-based filtering
    """
    page = int(page)
    page_size = int(page_size)
    offset = (page - 1) * page_size

    filters = []

    if complaint_no:
        filters.append(("name", "like", f"%{complaint_no.strip()}%"))
    if complaint_type:
        filters.append(("complaint_type", "=", complaint_type))
    if status:
        filters.append(("workflow_state", "=", status))
    if from_date and to_date:
        filters.append(("creation", "between", [getdate(from_date), getdate(to_date)]))
    elif from_date:
        filters.append(("creation", ">=", getdate(from_date)))
    elif to_date:
        filters.append(("creation", "<=", getdate(to_date)))

    # --- ULB-based filtering ---
    ulb_permissions = frappe.get_all(
        "User Permission",
        filters={"user": frappe.session.user, "allow": "ULB"},
        pluck="for_value"
    )
    if ulb_permissions:
        filters.append(("ulb_city_code", "in", ulb_permissions))

    total = frappe.db.count("Application for Citizen Grievance", filters=filters)

    if total == 0:
        return {"data": [], "total": 0}

    complaints = frappe.get_all(
        "Application for Citizen Grievance",
        filters=filters,
        fields=[
            "name", "complaint_type", "complaint_subtype",
            "creation", "workflow_state", "remark", "completion_remark",
            "ulb_city_code"
        ],
        order_by="creation desc",
        limit_start=offset,
        limit_page_length=page_size
    )

    # Fetch descriptions for types and subtypes
    type_codes = {c.complaint_type for c in complaints if c.complaint_type}
    subtype_codes = {c.complaint_subtype for c in complaints if c.complaint_subtype}

    type_map = {}
    if type_codes:
        type_map = {
            t.complaint_code: t.complaint_type_description
            for t in frappe.get_all(
                "Grievance Complaint Type",
                filters={"complaint_code": ["in", list(type_codes)]},
                fields=["complaint_code", "complaint_type_description"]
            )
        }

    subtype_map = {}
    if subtype_codes:
        subtype_map = {
            s.sub_type_code: s.sub_type_description
            for s in frappe.get_all(
                "Grievance Sub Type",
                filters={"sub_type_code": ["in", list(subtype_codes)]},
                fields=["sub_type_code", "sub_type_description"]
            )
        }

    result = []
    for c in complaints:
        result.append({
            "complaint_no": c.name,
            "complaint_type": type_map.get(c.complaint_type, c.complaint_type),
            "sub_type": subtype_map.get(c.complaint_subtype, c.complaint_subtype),
            "application_date": c.creation,
            "status": c.workflow_state,
            "reason": c.remark,
            "completion_remark": c.completion_remark
        })

    return {"data": result, "total": total}


@frappe.whitelist()
def get_complaint_details(complaint_no):
    """
    Fetch detailed info for a single complaint with ULB-based permission check
    """
    if not complaint_no:
        return

    doc = frappe.get_doc("Application for Citizen Grievance", complaint_no)

    # --- ULB permission check ---
    ulb_permissions = frappe.get_all(
        "User Permission",
        filters={"user": frappe.session.user, "allow": "ULB"},
        pluck="for_value"
    )
    if ulb_permissions and doc.ulb_city_code not in ulb_permissions:
        frappe.throw("You do not have permission to view this complaint.")

    # Fetch complaint type and subtype descriptions
    complaint_type_desc = frappe.db.get_value(
        "Grievance Complaint Type",
        {"complaint_code": doc.complaint_type},
        "complaint_type_description"
    ) if doc.complaint_type else None

    complaint_subtype_desc = frappe.db.get_value(
        "Grievance Sub Type",
        {"sub_type_code": doc.complaint_subtype},
        "sub_type_description"
    ) if doc.complaint_subtype else None

    applicant_name = " ".join(filter(None, [doc.first_name, doc.middle_name, doc.last_name]))

    # Child table history
    log_history = [{
        "level": row.level,
        "status": row.status,
        "approver_id": row.approve_id,
        "DateTime": format_datetime(row.datetime, "dd-MM-yyyy HH:mm")
    } for row in doc.log_details]

    # Construct full address
    full_address = ", ".join([str(p).strip() for p in [
        doc.house_flat_no, doc.building_house_name, doc.street_name,
        doc.area_locality, doc.landmark, doc.towncity
    ] if p and str(p).strip()])

    full_address1 = ", ".join([str(p).strip() for p in [
        doc.houseflat_no, doc.buildinghouse_name, doc.street_name1, doc.area_locality1
    ] if p and str(p).strip()])

    # File URL
    file_url = frappe.db.get_value("File", {"file_url": doc.attach_smpn}, "file_url") if doc.attach_smpn else None

    return {
        "name": doc.name,
        "applicant_name": applicant_name,
        "complaint_type": complaint_type_desc,
        "complaint_subtype": complaint_subtype_desc,
        "service_status": doc.workflow_state,
        "ward": doc.ward,
        "zone": doc.zone,
        "mobile_number": doc.mobile_number,
        "alternate_mobile_number": doc.alternate_mobile_number,
        "email_address": doc.email_address,
        "remark": doc.remark,
        "completion_remark": doc.completion_remark,
        "remark1": doc.remark1,
        "ulb_city_code": doc.ulb_city_code,
        "pincode": doc.pincode,
        "landmark": doc.landmark,
        "complaint_description": doc.complaint_description,
        "towncity": doc.towncity,
        "full_address": full_address,
        "full_address1": full_address1,
        "attach_smpn": file_url,
        "workflow_history": log_history
    }


@frappe.whitelist()
def update_application_status(application_no, action, remarks=None, complete_remarks=None):
    """
    Update workflow status of a complaint with ULB-based permission check
    """
    if not application_no:
        return {"status": "error", "message": "Application number missing."}

    try:
        doc = frappe.get_doc("Application for Citizen Grievance", application_no)

        # --- ULB permission check ---
        ulb_permissions = frappe.get_all(
            "User Permission",
            filters={"user": frappe.session.user, "allow": "ULB"},
            pluck="for_value"
        )
        if ulb_permissions and doc.ulb_city_code not in ulb_permissions:
            return {"status": "error", "message": "You do not have permission to update this application."}

        transitions = get_transitions(doc)
        valid_actions = [t.get("action") for t in transitions]
        if action not in valid_actions:
            return {
                "status": "error",
                "message": f"Not a valid workflow action. Available actions: {valid_actions}"
            }

        # Check allowed role
        allowed_role = next((t.get("allowed") for t in transitions if t.get("action") == action), None)
        user_roles = frappe.get_roles(frappe.session.user)
        if allowed_role and allowed_role not in user_roles and "System Manager" not in user_roles:
            return {
                "status": "error",
                "message": f"Current user lacks role '{allowed_role}' required to perform this action."
            }

        # Apply workflow
        updated_doc = apply_workflow(doc, action)

        # Set remarks & metadata
        if remarks:
            updated_doc.remark = remarks
        if complete_remarks:
            updated_doc.completion_remark = complete_remarks
        updated_doc.last_action_by = frappe.session.user
        updated_doc.last_action_on = now_datetime()

        updated_doc.save(ignore_permissions=True)
        frappe.db.commit()

        return {
            "status": "success",
            "message": f"Application {application_no} updated via '{action}'.",
            "new_state": updated_doc.workflow_state
        }

    except WorkflowTransitionError as e:
        return {"status": "error", "message": f"Workflow transition failed: {str(e)}"}
    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "update_application_status_failed")
        return {"status": "error", "message": str(e)}
