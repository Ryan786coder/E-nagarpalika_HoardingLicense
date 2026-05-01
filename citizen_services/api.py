import frappe
import os
import json
import pandas as pd
from frappe.utils import get_files_path, cint, getdate
from frappe.utils.pdf import get_pdf
from frappe.utils.jinja import render_template
from frappe.utils.file_manager import save_file


@frappe.whitelist()
def get_combined_action_counts():
    result = {}
    roles = frappe.get_roles(frappe.session.user)
    logged_in_user = frappe.session.user

    register_states = get_states_based_on_role(roles)

    if register_states:
        counts = fetch_combined_counts(register_states, logged_in_user)

        result = {
            state: counts.get(state, 0) for state in register_states if state != "Total"
        }

        total_count = sum(counts.get(state, 0) for state in register_states if state != "Total")
        result["Total"] = total_count

        result.update(counts.get("user_actions", {}))

    return result


@frappe.whitelist()
def get_filterable_states():
    roles = frappe.get_roles(frappe.session.user)
    return [s for s in get_states_based_on_role(roles) if s != "Total"]


def get_states_based_on_role(roles):
    if "Septic Sewerage Clerk" in roles:
        return ["Pending", "Approved","In Progress","Completed","Rejected", "Total"]
    if "Septic Sewerage HOD" in roles:
        return ["Pending", "Approved","In Progress","Completed","Rejected", "Total"]
    return []


def fetch_combined_counts(states, user):
    property_counts = frappe.db.get_list(
        "Septic Sewerage Application",
        filters={"workflow_state": ["in", states]},
        fields=["workflow_state", "count(name) as state_count"],
        group_by="workflow_state",
        as_list=False
    )

    # user_action_counts = frappe.db.get_all(
    #     "Approval Attachment",
    #     filters={
    #         "action_by": user,
    #         "parenttype": "Septic Sewerage Application"
    #     },
    #     fields=["parent as pr_name", "count(name) as user_action_count"],
    #     group_by="parent",
    #     as_list=False
    # )

    counts = {}
    user_actions = {}

    for row in property_counts:
        state = row["workflow_state"]
        counts[state] = counts.get(state, 0) + cint(row["state_count"])

    # for row in user_action_counts:
    #     property_name = row["pr_name"]
    #     state = frappe.db.get_value("Septic Sewerage Application", property_name, "workflow_state")
    #     if state:
    #         user_actions[state] = user_actions.get(state, 0) + cint(row["user_action_count"])

    # counts["user_actions"] = user_actions
    return counts


@frappe.whitelist()
def download_pdf_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    frappe.log_error("PDF Report Debug", f"Received filters: {filters}")

    applications = frappe.get_all(
        "Septic Sewerage Application",
        filters=filters,
        fields=[
            "name", "ulb_city_code","type_of_service","first_name","middle_name","last_name", "service_required_date",
            "workflow_state", "creation","mobile_number","address"
        ],
        order_by="creation desc"
    )

    for app in applications:
        app["ulb_name"] = frappe.get_value("ULB", app["ulb_city_code"], "ulb_name")

    context = {
        "applications": applications,
        "ulb_name": frappe.defaults.get_user_default("company") or "ULB",
        "user_email": frappe.session.user  # remove space
    }

    html = render_template("citizen_services/templates/septic_report_template.html", context)
    pdf = get_pdf(html)

    file_name = f"Septic_Report_{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.pdf"
    file_path = os.path.join(get_files_path(), file_name)

    with open(file_path, "wb") as f:
        f.write(pdf)

    return f"/files/{file_name}"



@frappe.whitelist()
def download_excel_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    data = frappe.get_all(
        "Septic Sewerage Application",
        filters=filters,
        fields=[
            "name",  # Application No
            "creation",  # Application Date
            "service_required_date",
            "ulb_city_code",
            "type_of_service",
            "first_name",
            "middle_name",
            "last_name",
            "workflow_state",
            "mobile_number",
            "address",
        ]
    )

    formatted_data = []
    for row in data:
        applicant_name = " ".join(filter(None, [
            row.get("first_name", ""),
            row.get("middle_name", ""),
            row.get("last_name", "")
        ])).strip()

        ulb_code = row.get("ulb_city_code", "")
        ulb_name = ""
        if ulb_code:
            ulb_title = frappe.get_value("ULB Master", ulb_code, "ulb_name") or ""
            ulb_name = f"{ulb_code} : {ulb_title}" if ulb_title else ulb_code

        formatted_data.append({
            "Select ULB/City": ulb_name,
            "Application No": row.get("name", ""),
            "Applicant Name": applicant_name,
            "Application Date": row["creation"].strftime("%d-%m-%Y") if row.get("creation") else "",
            "Service Required Date": row["service_required_date"].strftime("%d-%m-%Y") if row.get("service_required_date") else "",
            "Status": row.get("workflow_state", ""),
            "Sub Service": row.get("type_of_service", ""),
            "Mobile No.": row.get("mobile_number", ""),
            "Address": row.get("address", "")
        })

    df = pd.DataFrame(formatted_data)    
    file_name = f"Septic_Applications_Filtered{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.xlsx"
    file_path = os.path.join(get_files_path(), file_name)
    df.to_excel(file_path, index=False)

    return f"/files/{file_name}"


@frappe.whitelist()
def get_pending_action():
    try:
        doctype_name = "Septic Sewerage Application"
        user = frappe.session.user
        user_roles = frappe.get_roles(user)
        limit = 5
        result = []

        # Get ULB assigned to user (User Permission)
        ulb_permissions = frappe.get_all(
            "User Permission",
            filters={
                "user": user,
                "allow": "ULB"
            },
            pluck="for_value"
        )

        # Apply ULB filter only if assigned
        ulb_filter = {}
        if ulb_permissions:
            ulb_filter["ulb_city_code"] = ["in", ulb_permissions]

        applications = []

        # HOD Role
        if "Septic Sewerage HOD" in user_roles:
            filters = {"workflow_state": "In Progress", **ulb_filter}

            applications = frappe.get_all(
                doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name",
                    "creation", "service_required_date", "workflow_state"
                ],
                order_by="modified desc",
                limit=limit
            )

            if len(applications) < limit:
                remaining = limit - len(applications)
                pending_filters = {"workflow_state": "Pending", **ulb_filter}

                pending_apps = frappe.get_all(
                    doctype_name,
                    filters=pending_filters,
                    fields=[
                        "name", "first_name", "middle_name", "last_name",
                        "creation", "service_required_date", "workflow_state"
                    ],
                    order_by="modified desc",
                    limit=remaining
                )
                applications.extend(pending_apps)

        # Clerk Role
        elif "Septic Sewerage Clerk" in user_roles:
            filters = {"workflow_state": "Pending", **ulb_filter}

            applications = frappe.get_all(
                doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name",
                    "creation", "service_required_date", "workflow_state"
                ],
                order_by="modified desc",
                limit=limit
            )

        # Format result
        for app in applications:
            full_name = " ".join(filter(None, [
                app.get("first_name"),
                app.get("middle_name"),
                app.get("last_name")
            ]))

            result.append({
                "name": app.name,
                "applicant_name": full_name.strip(),
                "application_date": app.creation,
                "service_required_date": app.service_required_date,
                "workflow_state": app.workflow_state
            })

        return {"success": True, "data": result}

    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Error in get_pending_action")
        frappe.throw(f"Error fetching data: {str(e)}")




# ------------------------------------------------------FOR MOBILE TOILET---------------------------------------------

@frappe.whitelist()
def mt_get_combined_action_counts():
    result = {}
    roles = frappe.get_roles(frappe.session.user)
    logged_in_user = frappe.session.user

    register_states = get_states_based_on_role(roles)

    if register_states:
        counts = mt_fetch_combined_counts(register_states, logged_in_user)

        result = {
            state: counts.get(state, 0) for state in register_states if state != "Total"
        }

        total_count = sum(counts.get(state, 0) for state in register_states if state != "Total")
        result["Total"] = total_count

        result.update(counts.get("user_actions", {}))

    return result


@frappe.whitelist()
def mt_get_filterable_states():
    roles = frappe.get_roles(frappe.session.user)
    return [s for s in mt_get_states_based_on_role(roles) if s != "Total"]

def mt_get_states_based_on_role(roles):
    if "Mobile Toilet Clerk" in roles:
        return ["Pending", "Approved", "Rejected","In Progress","Completed", "Total"]
    if "Mobile Toilet HOD" in roles:
        return ["Pending", "Approved", "Rejected","In Progress","Completed", "Total"]
    return []

def mt_fetch_combined_counts(states, user):
    property_counts = frappe.db.get_list(
        "Request For Mobile Toilet",
        filters={"workflow_state": ["in", states]},
        fields=["workflow_state", "count(name) as state_count"],
        group_by="workflow_state",
        as_list=False
    )

    user_action_counts = frappe.db.get_all(
        "Approval Attachment",
        filters={
            "action_by": user,
            "parenttype": "Request For Mobile Toilet"
        },
        fields=["parent as pr_name", "count(name) as user_action_count"],
        group_by="parent",
        as_list=False
    )

    counts = {}
    user_actions = {}

    for row in property_counts:
        state = row["workflow_state"]
        counts[state] = counts.get(state, 0) + cint(row["state_count"])

    for row in user_action_counts:
        property_name = row["pr_name"]
        state = frappe.db.get_value("Request For Mobile Toilet", property_name, "workflow_state")
        if state:
            user_actions[state] = user_actions.get(state, 0) + cint(row["user_action_count"])

    counts["user_actions"] = user_actions
    return counts

@frappe.whitelist()
def mt_download_pdf_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    frappe.log_error("PDF Report Debug", f"Received filters: {filters}")

    applications = frappe.get_all(
        "Request For Mobile Toilet",
        filters=filters,
        fields=[
            "name", "ulb_city_code","first_name","middle_name","last_name", "service_required_date","service_required_to_date",
            "workflow_state", "creation","mobile_number","email_address","address",
            "service","no_of_mobile_toilet_required"
        ],
        order_by="creation desc"
    )

    for app in applications:
        app["ulb_name"] = frappe.get_value("ULB", app["ulb_city_code"], "ulb_name")

    context = {
        "applications": applications,
        "ulb_name": frappe.defaults.get_user_default("company") or "ULB",
        "user_email": frappe.session.user 
    }

    html = render_template("citizen_services/templates/mobile_toilet_template.html", context)
    pdf = get_pdf(html)

    file_name = f"Mobile_Report_{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.pdf"
    file_path = os.path.join(get_files_path(), file_name)

    with open(file_path, "wb") as f:
        f.write(pdf)

    return f"/files/{file_name}"
@frappe.whitelist()
def fv_download_pdf_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    frappe.log_error("PDF Report Debug", f"Received filters: {filters}")

    applications = frappe.get_all(
        "Funeral Van",
        filters=filters,
        fields=[
            "name", "ulb_city_code","first_name","middle_name","last_name", "service_required_date",
            "workflow_state", "creation","mobile_number","email","address",
            "service","relation_with_deceased"
        ],
        order_by="creation desc"
    )

    for app in applications:
        app["ulb_name"] = frappe.get_value("ULB", app["ulb_city_code"], "ulb_name")

    context = {
        "applications": applications,
        "ulb_name": frappe.defaults.get_user_default("company") or "ULB",
        "user_email": frappe.session.user 
    }

    html = render_template("citizen_services/templates/funeral_van_pdf.html", context)
    pdf = get_pdf(html)

    file_name = f"Funeral_Report_{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.pdf"
    file_path = os.path.join(get_files_path(), file_name)

    with open(file_path, "wb") as f:
        f.write(pdf)

    return f"/files/{file_name}"


@frappe.whitelist()
def mt_download_excel_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    # Fetch filtered records
    data = frappe.get_all(
        "Request For Mobile Toilet",
        filters=filters,
        fields=[
            "name",  # Application No
            "creation",  # Application Date
            "service_required_date",
            "service_required_to_date",
            "service",
            "no_of_mobile_toilet_required",
            "ulb_city_code",
            "first_name",
            "middle_name",
            "last_name",
            "workflow_state",
            "mobile_number",
            "address"
        ]
    )

    formatted_data = []
    for row in data:
        applicant_name = " ".join(filter(None, [
            row.get("first_name", ""),
            row.get("middle_name", ""),
            row.get("last_name", "")
        ])).strip()

        ulb_code = row.get("ulb_city_code", "")
        ulb_name = ""
        if ulb_code:
            ulb_title = frappe.get_value("ULB Master", ulb_code, "ulb_name") or ""
            ulb_name = f"{ulb_code} : {ulb_title}" if ulb_title else ulb_code

        formatted_data.append({
            "Select ULB/City": ulb_name,
            "Application No": row.get("name", ""),
            "Applicant Name": applicant_name,
            "Service": row.get("service", ""),
            "No. of Mobile Toilet Required": row.get("no_of_mobile_toilet_required", ""),
            "Application Date": row["creation"].strftime("%d-%m-%Y") if row.get("creation") else "",
            "Service Required Date": (
                f"{row['service_required_date'].strftime('%d/%m/%Y')} - {row['service_required_to_date'].strftime('%d/%m/%Y')}"
                if row.get("service_required_date") and row.get("service_required_to_date")
                else ""),
            "Status": row.get("workflow_state", ""),
            "Mobile No.": row.get("mobile_number", ""),
            "Address": row.get("address", "")
        })

    df = pd.DataFrame(formatted_data)    
    file_name = f"Mobile_Applications_Filtered{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.xlsx"
    file_path = os.path.join(get_files_path(), file_name)
    df.to_excel(file_path, index=False)

    return f"/files/{file_name}"

@frappe.whitelist()
def fv_download_excel_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)
    data = frappe.get_all(
        "Funeral Van",
        filters=filters,
        fields=[
            "name", 
            "creation",  
            "service_required_date",
            "service",
            "ulb_city_code",
            "first_name",
            "middle_name",
            "relation_with_deceased",
            "last_name",
            "workflow_state",
            "mobile_number",
            "address"
        ]
    )

    formatted_data = []
    for row in data:
        applicant_name = " ".join(filter(None, [
            row.get("first_name", ""),
            row.get("middle_name", ""),
            row.get("last_name", "")
        ])).strip()

        ulb_code = row.get("ulb_city_code", "")
        ulb_name = ""
        if ulb_code:
            ulb_title = frappe.get_value("ULB Master", ulb_code, "ulb_name") or ""
            ulb_name = f"{ulb_code} : {ulb_title}" if ulb_title else ulb_code

        formatted_data.append({
            "Select ULB/City": ulb_name,
            "Application No": row.get("name", ""),
            "Applicant Name": applicant_name,
            "Relation with Deceased" : row.get("relation_with_deceased"),
            "Service": row.get("service", ""),
            "Application Date": row["creation"].strftime("%d-%m-%Y") if row.get("creation") else "",
            "Service Required Date": row.get("service_required_date" , " "),
            "Status": row.get("workflow_state", ""),
            "Mobile No.": row.get("mobile_number", ""),
            "Address": row.get("address", "")
        })

    df = pd.DataFrame(formatted_data)    
    file_name = f"Funeral_Applications_Filtered{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.xlsx"
    file_path = os.path.join(get_files_path(), file_name)
    df.to_excel(file_path, index=False)

    return f"/files/{file_name}"

@frappe.whitelist()
def mt_get_pending_action():
    try:
        mt_doctype_name = "Request For Mobile Toilet"
        user = frappe.session.user
        user_roles = frappe.get_roles(user)
        limit = 5
        result = []

        # Get ULB assigned to user (User Permission)
        ulb_permissions = frappe.get_all(
            "User Permission",
            filters={
                "user": user,
                "allow": "ULB"
            },
            pluck="for_value"
        )

        # Apply ULB filter only if assigned
        ulb_filter = {}
        if ulb_permissions:
            ulb_filter["ulb_city_code"] = ["in", ulb_permissions]

        applications = []

        # HOD Role
        if "Mobile Toilet HOD" in user_roles:
            filters = {"workflow_state": "In Progress", **ulb_filter}

            applications = frappe.get_all(
                mt_doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name",
                    "creation", "service_required_date", "workflow_state"
                ],
                order_by="modified desc",
                limit=limit
            )

            if len(applications) < limit:
                remaining = limit - len(applications)
                pending_filters = {"workflow_state": "Pending", **ulb_filter}

                pending_apps = frappe.get_all(
                    mt_doctype_name,
                    filters=pending_filters,
                    fields=[
                        "name", "first_name", "middle_name", "last_name",
                        "creation", "service_required_date", "workflow_state"
                    ],
                    order_by="modified desc",
                    limit=remaining
                )
                applications.extend(pending_apps)

        # Clerk Role
        elif "Mobile Toilet Clerk" in user_roles:
            filters = {"workflow_state": "Pending", **ulb_filter}

            applications = frappe.get_all(
                mt_doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name",
                    "creation", "service_required_date", "workflow_state"
                ],
                order_by="modified desc",
                limit=limit
            )

        # Format result
        for app in applications:
            full_name = " ".join(filter(None, [
                app.get("first_name"),
                app.get("middle_name"),
                app.get("last_name")
            ]))

            result.append({
                "name": app.name,
                "applicant_name": full_name.strip(),
                "application_date": app.creation,
                "service_required_date": app.service_required_date,
                "workflow_state": app.workflow_state
            })

        return {"success": True, "data": result}

    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Error in mt_get_pending_action")
        frappe.throw(f"Error fetching data: {str(e)}")


# ------------------------------------------------------FOR MARRIAGE CERTIFICATE Registration---------------------------------------------

@frappe.whitelist()
def mc_get_combined_action_counts():
    result = {}
    roles = frappe.get_roles(frappe.session.user)
    logged_in_user = frappe.session.user

    register_states = mc_get_states_based_on_role(roles)

    if register_states:
        counts = mc_fetch_combined_counts(register_states, logged_in_user)

        result = {
            state: counts.get(state, 0) for state in register_states if state != "Total"
        }

        total_count = sum(counts.get(state, 0) for state in register_states if state != "Total")
        result["Total"] = total_count

        result.update(counts.get("user_actions", {}))

    return result


@frappe.whitelist()
def mv_get_combined_action_counts():
    result = {}
    roles = frappe.get_roles(frappe.session.user)
    logged_in_user = frappe.session.user

    register_states = mv_get_states_based_on_role(roles)

    if register_states:
        counts = mv_fetch_combined_counts(register_states, logged_in_user)

        result = {
            state: counts.get(state, 0) for state in register_states if state != "Total"
        }

        total_count = sum(counts.get(state, 0) for state in register_states if state != "Total")
        result["Total"] = total_count

        result.update(counts.get("user_actions", {}))

    return result

@frappe.whitelist()
def fv_get_filterable_states():
    roles = frappe.get_roles(frappe.session.user)
    return [s for s in fv_get_states_based_on_role(roles) ]

@frappe.whitelist()
def mc_get_filterable_states():
    roles = frappe.get_roles(frappe.session.user)
    return [s for s in mc_get_states_based_on_role(roles) if s != "Total"]

@frappe.whitelist()
def mv_get_filterable_states():
    roles = frappe.get_roles(frappe.session.user)
    return [s for s in mv_get_states_based_on_role(roles) if s != "Total"]


def mc_get_states_based_on_role(roles):
    if "Marriage Clerk" in roles:
        return ["Pending", "Resubmitted", "Approved","Payment Received", "Rejected","Completed", "Total"]
    if "Marriage Registrar" in roles:
        return ["Payment Received", "Rejected", "Completed", "Total"]
    return []

def mv_get_states_based_on_role(roles):
    if "Movie Shooting Clerk" in roles:
        return ["Pending", "Resubmitted", "Approved by Clerk", "Payment Pending", "Payment Received", "Rejected","Completed", "Total"]
    if "Movie Shooting HOD" in roles:
        return ["Payment Received", "Rejected", "Completed", "Total"]
    return []


def mv_fetch_combined_counts(states, user):
    property_counts = frappe.db.get_list(
        "Movie Shooting Permission",
        filters={"workflow_state": ["in", states]},
        fields=["workflow_state", "count(name) as state_count"],
        group_by="workflow_state",
        as_list=False
    )

    user_action_counts = frappe.db.get_all(
        "Approval Attachment",
        filters={
            "action_by": user,
            "parenttype": "Movie Shooting Permission"
        },
        fields=["parent as pr_name", "count(name) as user_action_count"],
        group_by="parent",
        as_list=False
    )

    counts = {}
    user_actions = {}

    for row in property_counts:
        state = row["workflow_state"]
        counts[state] = counts.get(state, 0) + cint(row["state_count"])

    for row in user_action_counts:
        property_name = row["pr_name"]
        state = frappe.db.get_value("Movie Shooting Permission", property_name, "workflow_state")
        if state:
            user_actions[state] = user_actions.get(state, 0) + cint(row["user_action_count"])

    counts["user_actions"] = user_actions
    return counts


def mc_fetch_combined_counts(states, user):
    property_counts = frappe.db.get_list(
        "Marriage Certificate Registration",
        filters={"workflow_state": ["in", states]},
        fields=["workflow_state", "count(name) as state_count"],
        group_by="workflow_state",
        as_list=False
    )

    user_action_counts = frappe.db.get_all(
        "Approval Attachment",
        filters={
            "action_by": user,
            "parenttype": "Marriage Certificate Registration"
        },
        fields=["parent as pr_name", "count(name) as user_action_count"],
        group_by="parent",
        as_list=False
    )

    counts = {}
    user_actions = {}

    for row in property_counts:
        state = row["workflow_state"]
        counts[state] = counts.get(state, 0) + cint(row["state_count"])

    for row in user_action_counts:
        property_name = row["pr_name"]
        state = frappe.db.get_value("Marriage Certificate Registration", property_name, "workflow_state")
        if state:
            user_actions[state] = user_actions.get(state, 0) + cint(row["user_action_count"])

    counts["user_actions"] = user_actions
    return counts


@frappe.whitelist()
def mc_download_pdf_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    frappe.log_error("PDF Report Debug", f"Received filters: {filters}")

    applications = frappe.get_all(
        "Marriage Certificate Registration",
        filters=filters,
        fields=[
            "name","bride_first_name","bride_middle_name","bride_last_name","groom_first_name","groom_middle_name","groom_last_name",
            "date_of_marriage","workflow_state","creation" ,"groom_samagra","bride_samagra"
        ],
        order_by="creation desc"
    )

    context = {
        "applications": applications,
        "ulb_name": frappe.defaults.get_user_default("company") or "ULB",
        "user_email": frappe.session.user  # remove space
    }

    html = render_template("citizen_services/templates/includes/marriage_pdf_templates/marriage_cert_template.html", context)
    pdf = get_pdf(html)

    file_name = f"Marriage_Report_{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.pdf"
    file_path = os.path.join(get_files_path(), file_name)

    with open(file_path, "wb") as f:
        f.write(pdf)

    return f"/files/{file_name}"


@frappe.whitelist()
def mv_download_pdf_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    frappe.log_error("PDF Report Debug", f"Received filters: {filters}")

    applications = frappe.get_all(
        "Movie Shooting Permission",
        filters=filters,
        fields=[
            "name","applicant_first_name","applicant_middle_name","applicant_last_name",
            "sub_service","project_name","production_house_name","workflow_state","creation"
        ],
        order_by="creation desc"
    )

    context = {
        "applications": applications,
        "ulb_name": frappe.defaults.get_user_default("company") or "ULB",
        "user_email": frappe.session.user  # remove space
    }

    html = render_template("citizen_services/templates/includes/movie_pdf_templates/movie_cert_template.html", context)
    pdf = get_pdf(html)

    file_name = f"Movie_Report_{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.pdf"
    file_path = os.path.join(get_files_path(), file_name)

    with open(file_path, "wb") as f:
        f.write(pdf)

    return f"/files/{file_name}"


@frappe.whitelist()
def mv_download_excel_report(filters=None):
    import pandas as pd
    import os
    from frappe.utils import get_files_path, getdate, now_datetime

    if isinstance(filters, str):
        filters = json.loads(filters)

    data = frappe.get_all(
        "Movie Shooting Permission",
        filters=filters,
        fields=[
            "name","applicant_first_name","applicant_middle_name","applicant_last_name",
            "sub_service","project_name","production_house_name","workflow_state","creation"
        ],
    )

    def safe_join(parts):
        return " ".join([str(p).strip() for p in parts if p]).strip()

    def safe_date(val):
        if not val:
            return ""
        if hasattr(val, "strftime"):
            return val.strftime("%d-%m-%Y")
        try:
            return getdate(val).strftime("%d-%m-%Y")
        except Exception:
            return str(val)

    formatted_data = []
    for row in data:
        applicant_name = safe_join([row.get("applicant_first_name"), row.get("applicant_middle_name"), row.get("applicant_last_name")])

        formatted_data.append({
            "Application No": str(row.get("name", "")),
            "Applicant Name": applicant_name,
            "Project Name": str(row.get("project_name", "")),
            "Production House": str(row.get("production_house_name", "")),
            "Date of Marriage": safe_date(row.get("date_of_marriage")),
            "Application Date": safe_date(row.get("creation")),
            "Status": str(row.get("workflow_state", "")),
        })

    df = pd.DataFrame(formatted_data)
    file_name = f"Movie_Applications_{now_datetime().strftime('%Y%m%d_%H%M%S')}.xlsx"
    file_path = os.path.join(get_files_path(), file_name)
    df.to_excel(file_path, index=False)

    return {
        "file_url": f"/files/{file_name}"
    }


@frappe.whitelist()
def mc_download_excel_report(filters=None):
    import pandas as pd
    import os
    from frappe.utils import get_files_path, getdate, now_datetime

    if isinstance(filters, str):
        filters = json.loads(filters)

    data = frappe.get_all(
        "Marriage Certificate Registration",
        filters=filters,
        fields=[
            "name",
            "bride_first_name",
            "bride_middle_name",
            "bride_last_name",
            "groom_first_name",
            "groom_middle_name",
            "groom_last_name",
            "bride_samagra",
            "groom_samagra",
            "date_of_marriage",
            "workflow_state",
            "creation"
        ]
    )

    def safe_join(parts):
        return " ".join([str(p).strip() for p in parts if p]).strip()

    def safe_date(val):
        if not val:
            return ""
        if hasattr(val, "strftime"):
            return val.strftime("%d-%m-%Y")
        try:
            return getdate(val).strftime("%d-%m-%Y")
        except Exception:
            return str(val)

    formatted_data = []
    for row in data:
        bride_name = safe_join([row.get("bride_first_name"), row.get("bride_middle_name"), row.get("bride_last_name")])
        groom_name = safe_join([row.get("groom_first_name"), row.get("groom_middle_name"), row.get("groom_last_name")])

        formatted_data.append({
            "Application No": str(row.get("name", "")),
            "Groom Name": groom_name,
            "Bride Name": bride_name,
            "Groom UID SSSM ID No.": str(row.get("groom_samagra", "")),
            "Bride UID SSSM ID No.": str(row.get("bride_samagra", "")),
            "Date of Marriage": safe_date(row.get("date_of_marriage")),
            "Application Date": safe_date(row.get("creation")),
            "Status": str(row.get("workflow_state", "")),
        })

    df = pd.DataFrame(formatted_data)
    file_name = f"Marriage_Applications_{now_datetime().strftime('%Y%m%d_%H%M%S')}.xlsx"
    file_path = os.path.join(get_files_path(), file_name)
    df.to_excel(file_path, index=False)

    return {
        "file_url": f"/files/{file_name}"
    }


@frappe.whitelist()
def mc_get_pending_action():
    try:
        doctype_name = "Marriage Certificate Registration"
        roles = frappe.get_roles(frappe.session.user)

        pending_state = "Pending"
        if "Marriage Registrar" in roles:
            pending_state = "Payment Received"

        filters = {"workflow_state": pending_state}

        ulbs = frappe.get_all(
            "User Permission",
            filters={
                "user": frappe.session.user,
                "allow": "ULB"
            },
            pluck="for_value"
        )

        if ulbs:
            filters["ulb_city_code"] = ["in", ulbs]

        applications = frappe.get_all(
            doctype_name,
            filters=filters,
            fields=[
                "name", 
                "bride_first_name", "bride_middle_name", "bride_last_name", 
                "groom_first_name", "groom_middle_name", "groom_last_name",  
                "creation", "workflow_state"
            ],
            order_by="modified desc",
            limit=5
        )

        result = []
        for app in applications:
            groom_name = " ".join(filter(None, [app.groom_first_name, app.groom_middle_name, app.groom_last_name]))
            bride_name = " ".join(filter(None, [app.bride_first_name, app.bride_middle_name, app.bride_last_name]))

            workflow_state = app.workflow_state
            if pending_state == "Payment Received":
                workflow_state = "Do Esign"

            result.append({
                "name": app.name,
                "groom_name": groom_name,
                "bride_name": bride_name,
                "application_date": app.creation,
                "workflow_state": workflow_state
            })

        return {"success": True, "data": result}

    except Exception:
        frappe.log_error(frappe.get_traceback(), "Error in mc_get_pending_action")
        frappe.throw("Error fetching data")



@frappe.whitelist()
def mv_get_pending_action():
    try:
        matching_doctypes = frappe.get_all("DocType", filters={"name": ["like", "%Movie%"]}, pluck="name")
        frappe.log_error(title="Matching Doctypes for 'Movie'", message=str(matching_doctypes))

        doctype_name = "Movie Shooting Permission"

        roles = frappe.get_roles(frappe.session.user)

        pending_state = "Pending"

        if "Movie Shooting HOD" in roles:
            pending_state = "Payment Received"


        applications = frappe.get_all(
            doctype_name,
            filters={"workflow_state": pending_state},
            fields=[
                "name", 
                "sub_service", "production_house_name",
                "project_type", "production_registration_no",
                "creation", "workflow_state", "applicant_first_name",
                "applicant_last_name", "project_name"
            ],
            order_by="modified desc",
            limit=5
        )

        result = []
        for app in applications:
            workflow_state = app.workflow_state
            if pending_state == "Payment Received":
                workflow_state = "Do Esign"

            result.append({
                "name": app.name,
                "applicant_name": f"{app.applicant_first_name} {app.applicant_last_name}",
                "sub_service": app.sub_service,
                "project_name": app.project_name,
                "production_house_name": app.production_house_name,
                "application_date": app.creation,
                "workflow_state": workflow_state
            })

        return {"success": True, "data": result}

    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Error in get_pending_action")
        frappe.throw(f"Error fetching data: {str(e)}")

@frappe.whitelist()
def fv_get_pending_action():
    user = frappe.session.user
    roles = frappe.get_roles(user)

    workflow_states = []
    if "Funeral HOD" in roles:
        workflow_states.append("In Progress")
    if "Funeral Clerk" in roles:
        workflow_states.append("Pending")

    if not workflow_states:
        return {"success": True, "data": []}

    ulb_list = frappe.get_all(
        "User Permission",
        filters={
            "user": user,
            "allow": "ULB"
        },
        pluck="for_value"
    )

    if not ulb_list:
        return {"success": True, "data": []}

    try:
        applications = frappe.get_all(
            "Funeral Van",
            filters={
                "workflow_state": ["in", workflow_states],
                "ulb_city_code": ["in", ulb_list]   # ✅ ULB match
            },
            fields=[
                "name",
                "application_date_and_time",
                "ulb_city_code",
                "service",
                "service_required_date",
                "first_name",
                "middle_name",
                "last_name",
                "creation",
                "workflow_state"
            ],
            order_by="modified desc",
            limit=5
        )

        result = []
        for app in applications:
            full_name = " ".join(
                filter(None, [app.first_name, app.middle_name, app.last_name])
            )

            result.append({
                "name": app.name,
                "full_name": full_name.strip(),
                "service_date": app.service_required_date,
                "application_date": app.creation,
                "workflow_state": app.workflow_state
            })

        return {"success": True, "data": result}

    except Exception:
        frappe.log_error(frappe.get_traceback(), "Error in fv_get_pending_action")
        frappe.throw("Error fetching data")



@frappe.whitelist()
def fv_get_combined_action_counts():
    result = {}
    roles = frappe.get_roles(frappe.session.user)
    logged_in_user = frappe.session.user

    register_states = fv_get_states_based_on_role(roles)

    if register_states:
        counts = fv_fetch_combined_counts(register_states, logged_in_user)

        result = {
            state: counts.get(state, 0)
            for state in register_states if state != "Total"
        }

        total_count = sum(result.values())
        result["Total"] = total_count

    return result


def fv_fetch_combined_counts(states, user):
    funeral_counts = frappe.db.get_list(
        "Funeral Van",
        filters={"workflow_state": ["in", states]},
        fields=["workflow_state", "count(name) as state_count"],
        group_by="workflow_state",
        as_list=False
    )

    counts = {}

    for row in funeral_counts:
        state = row["workflow_state"]
        counts[state] = counts.get(state, 0) + cint(row["state_count"])

    return counts


def fv_get_states_based_on_role(roles):
    if "Funeral Clerk" or "Funeral HOD" in roles:
        return ["Pending","Approved", "In Progress", "Rejected","Completed"]
    return []


@frappe.whitelist()
def fv_reject_application(docname=None, remarks=None):
    if docname and remarks:
        doc = frappe.get_doc("Funeral Van", docname)
        doc.workflow_state = "Rejected"
        doc.remarks = remarks
        doc.save() 
        frappe.db.commit()  
        return {"message": "success"}


@frappe.whitelist()
def fv_approve_application(docname=None, remarks=None):
    if docname and remarks:
        doc = frappe.get_doc("Funeral Van", docname)
        doc.workflow_state = "Approved"
        doc.remarks = remarks
        doc.save()  
        frappe.db.commit()
        return {"message": "success"}
    

# ---------------------------------------------------------- Auditorium ------------------------------------------------------------------------------
@frappe.whitelist()
def au_get_combined_action_counts():
    result = {}
    roles = frappe.get_roles(frappe.session.user)
    logged_in_user = frappe.session.user

    register_states = au_get_states_based_on_role(roles)

    if register_states:
        counts = au_fetch_combined_counts(register_states, logged_in_user)

        result = {
            state: counts.get(state, 0) for state in register_states if state != "Total"
        }

        total_count = sum(counts.get(state, 0) for state in register_states if state != "Total")
        result["Total"] = total_count

        result.update(counts.get("user_actions", {}))

    return result


@frappe.whitelist()
def au_get_filterable_states():
    roles = frappe.get_roles(frappe.session.user)
    return [s for s in au_get_states_based_on_role(roles) if s != "Total"]


def au_get_states_based_on_role(roles):
    if "Septic Sewerage Clerk" in roles:
        return ["Pending", "Approved", "Rejected","In Progress","Completed", "Total"]
    if "Septic Sewerage HOD" in roles:
        return ["Pending", "Approved", "Rejected","In Progress","Completed", "Total"]
    return []


def au_fetch_combined_counts(states, user):
    property_counts = frappe.db.get_list(
        "Application for Auditorium",
        filters={"workflow_state": ["in", states]},
        fields=["workflow_state", "count(name) as state_count"],
        group_by="workflow_state",
        as_list=False
    )

    user_action_counts = frappe.db.get_all(
        "Approval Attachment",
        filters={
            "action_by": user,
            "parenttype": "Application for Auditorium"
        },
        fields=["parent as pr_name", "count(name) as user_action_count"],
        group_by="parent",
        as_list=False
    )

    counts = {}
    user_actions = {}

    for row in property_counts:
        state = row["workflow_state"]
        counts[state] = counts.get(state, 0) + cint(row["state_count"])

    for row in user_action_counts:
        property_name = row["pr_name"]
        state = frappe.db.get_value("Application for Auditorium", property_name, "workflow_state")
        if state:
            user_actions[state] = user_actions.get(state, 0) + cint(row["user_action_count"])

    counts["user_actions"] = user_actions
    return counts


@frappe.whitelist()
def au_download_pdf_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    frappe.log_error("PDF Report Debug", f"Received filters: {filters}")

    applications = frappe.get_all(
        "Application for Auditorium",
        filters=filters,
        fields=[
            "name", "ulb_city_code","type_of_services","first_name","middle_name","last_name", "from_booking_date",
            "workflow_state", "creation","mobile_number","alternate_number","email_address","address",
            "pin_code","landmark"
        ],
        order_by="creation desc"
    )

    for app in applications:
        app["ulb_name"] = frappe.get_value("ULB", app["ulb_city_code"], "ulb_name")

    context = {
        "applications": applications,
        "ulb_name": frappe.defaults.get_user_default("company") or "ULB",
        "user_email": frappe.session.user  # remove space
    }

    html = render_template("citizen_services/templates/auditorium_report_template.html", context)
    pdf = get_pdf(html)

    file_name = f"Auditorium_Report_{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.pdf"
    file_path = os.path.join(get_files_path(), file_name)

    with open(file_path, "wb") as f:
        f.write(pdf)

    return f"/files/{file_name}"



@frappe.whitelist()
def au_download_excel_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    data = frappe.get_all(
        "Application for Auditorium",
        filters=filters,
        fields=[
            "name",  # Application No
            "creation",  # Application Date
            "from_booking_date",
            "ulb_city_code",
            "type_of_services",
            "first_name",
            "middle_name",
            "last_name",
            "workflow_state",
            "mobile_number",
            "alternate_number",
            "email_address",
            "address",
            "pin_code",
            "landmark"
        ]
    )

    formatted_data = []
    for row in data:
        applicant_name = " ".join(filter(None, [
            row.get("first_name", ""),
            row.get("middle_name", ""),
            row.get("last_name", "")
        ])).strip()

        ulb_code = row.get("ulb_city_code", "")
        ulb_name = ""
        if ulb_code:
            ulb_title = frappe.get_value("ULB Master", ulb_code, "ulb_name") or ""
            ulb_name = f"{ulb_code} : {ulb_title}" if ulb_title else ulb_code

        formatted_data.append({
            "Select ULB/City": ulb_name,
            "Application No": row.get("name", ""),
            "Applicant Name": applicant_name,
            "Application Date": row["creation"].strftime("%d-%m-%Y") if row.get("creation") else "",
            "Service Required Date": row["service_required_date"].strftime("%d-%m-%Y") if row.get("service_required_date") else "",
            "Status": row.get("workflow_state", ""),
            "Sub Service": row.get("type_of_services", ""),
            "Mobile No.": row.get("mobile_number", ""),
            "Address": row.get("address", ""),
        })

    df = pd.DataFrame(formatted_data)    
    file_name = f"Auditorium_Applications_Filtered{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.xlsx"
    file_path = os.path.join(get_files_path(), file_name)
    df.to_excel(file_path, index=False)

    return f"/files/{file_name}"

@frappe.whitelist()
def au_get_pending_action():
    try:
        doctype_name = "Application for Auditorium"
        user = frappe.session.user
        user_roles = frappe.get_roles(user)
        limit = 5
        result = []

        # Get ULB assigned to user (User Permission)
        ulb_permissions = frappe.get_all(
            "User Permission",
            filters={
                "user": user,
                "allow": "ULB"
            },
            pluck="for_value"
        )

        # Apply ULB filter only if assigned
        ulb_filter = {}
        if ulb_permissions:
            ulb_filter["ulb_city_code"] = ["in", ulb_permissions]

        applications = []

        # HOD Role
        if "Auditorium HOD" in user_roles:
            filters = {"workflow_state": "In Progress", **ulb_filter}

            applications = frappe.get_all(
                doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name",
                    "creation", "from_booking_date", "to_booking_date",
                    "workflow_state"
                ],
                order_by="modified desc",
                limit=limit
            )

            if len(applications) < limit:
                remaining = limit - len(applications)
                pending_filters = {"workflow_state": "Pending", **ulb_filter}

                pending_apps = frappe.get_all(
                    doctype_name,
                    filters=pending_filters,
                    fields=[
                        "name", "first_name", "middle_name", "last_name",
                        "creation", "from_booking_date", "to_booking_date",
                        "workflow_state"
                    ],
                    order_by="modified desc",
                    limit=remaining
                )
                applications.extend(pending_apps)

        # Clerk Role
        elif "Auditorium Clerk" in user_roles:
            filters = {"workflow_state": "Pending", **ulb_filter}

            applications = frappe.get_all(
                doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name",
                    "creation", "from_booking_date", "to_booking_date",
                    "workflow_state"
                ],
                order_by="modified desc",
                limit=limit
            )

        # Format result
        for app in applications:
            full_name = " ".join(filter(None, [
                app.get("first_name"),
                app.get("middle_name"),
                app.get("last_name")
            ]))

            result.append({
                "name": app.name,
                "applicant_name": full_name.strip(),
                "application_date": app.creation,
                "from_booking_date": app.from_booking_date,
                "to_booking_date": app.to_booking_date,
                "workflow_state": app.workflow_state
            })

        return {"success": True, "data": result}

    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Error in au_get_pending_action")
        frappe.throw(f"Error fetching data: {str(e)}")



# ------------------------------------------------------------- Water Tanker--------------------------------------------------------------------------

@frappe.whitelist()
def wt_get_combined_action_counts():
    result = {}
    roles = frappe.get_roles(frappe.session.user)
    logged_in_user = frappe.session.user

    register_states = wt_get_states_based_on_role(roles)

    if register_states:
        counts = wt_fetch_combined_counts(register_states, logged_in_user)

        result = {
            state: counts.get(state, 0) for state in register_states if state != "Total"
        }

        total_count = sum(counts.get(state, 0) for state in register_states if state != "Total")
        result["Total"] = total_count

        result.update(counts.get("user_actions", {}))

    return result


@frappe.whitelist()
def wt_get_filterable_states():
    roles = frappe.get_roles(frappe.session.user)
    return [s for s in wt_get_states_based_on_role(roles) if s != "Total"]


def wt_get_states_based_on_role(roles):
    if "Water Tanker Clerk" in roles:
        return ["Pending", "Approved", "Rejected","In Progress","Completed", "Total"]
    if "Water Tanker HOD" in roles:
        return ["Pending", "Approved", "Rejected","In Progress","Completed", "Total"]
    return []


def wt_fetch_combined_counts(states, user):
    property_counts = frappe.db.get_list(
        "Request for Water Tanker Supply",
        filters={"workflow_state": ["in", states]},
        fields=["workflow_state", "count(name) as state_count"],
        group_by="workflow_state",
        as_list=False
    )

    user_action_counts = frappe.db.get_all(
        "Approval Attachment",
        filters={
            "action_by": user,
            "parenttype": "Request for Water Tanker Supply"
        },
        fields=["parent as pr_name", "count(name) as user_action_count"],
        group_by="parent",
        as_list=False
    )

    counts = {}
    user_actions = {}

    for row in property_counts:
        state = row["workflow_state"]
        counts[state] = counts.get(state, 0) + cint(row["state_count"])

    for row in user_action_counts:
        property_name = row["pr_name"]
        state = frappe.db.get_value("Request for Water Tanker Supply", property_name, "workflow_state")
        if state:
            user_actions[state] = user_actions.get(state, 0) + cint(row["user_action_count"])

    counts["user_actions"] = user_actions
    return counts


@frappe.whitelist()
def wt_download_pdf_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    frappe.log_error("PDF Report Debug", f"Received filters: {filters}")

    applications = frappe.get_all(
        "Request for Water Tanker Supply",
        filters=filters,
        fields=[
            "name", "ulb_city_code","type_of_service","first_name","middle_name","last_name", "service_required_date",
            "workflow_state", "creation","mobile_number","address"
        ],
        order_by="creation desc"
    )

    for app in applications:
        app["ulb_name"] = frappe.get_value("ULB", app["ulb_city_code"], "ulb_name")

    context = {
        "applications": applications,
        "ulb_name": frappe.defaults.get_user_default("company") or "ULB",
        "user_email": frappe.session.user  # remove space
    }

    html = render_template("citizen_services/templates/litter_report_template.html", context)
    pdf = get_pdf(html)

    file_name = f"Water_Tanker_Report_{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.pdf"
    file_path = os.path.join(get_files_path(), file_name)

    with open(file_path, "wb") as f:
        f.write(pdf)

    return f"/files/{file_name}"



@frappe.whitelist()
def wt_download_excel_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    data = frappe.get_all(
        "Request for Water Tanker Supply",
        filters=filters,
        fields=[
            "name",  # Application No
            "creation",  # Application Date
            "service_required_date",
            "ulb_city_code",
            "type_of_service",
            "first_name",
            "middle_name",
            "last_name",
            "workflow_state",
            "mobile_number",
            "address",
        ]
    )

    formatted_data = []
    for row in data:
        applicant_name = " ".join(filter(None, [
            row.get("first_name", ""),
            row.get("middle_name", ""),
            row.get("last_name", "")
        ])).strip()

        ulb_code = row.get("ulb_city_code", "")
        ulb_name = ""
        if ulb_code:
            ulb_title = frappe.get_value("ULB Master", ulb_code, "ulb_name") or ""
            ulb_name = f"{ulb_code} : {ulb_title}" if ulb_title else ulb_code

        formatted_data.append({
            "Select ULB/City": ulb_name,
            "Application No": row.get("name", ""),
            "Applicant Name": applicant_name,
            "Application Date": row["creation"].strftime("%d-%m-%Y") if row.get("creation") else "",
            "Service Required Date": row["service_required_date"].strftime("%d-%m-%Y") if row.get("service_required_date") else "",
            "Status": row.get("workflow_state", ""),
            "Sub Service": row.get("type_of_service", ""),
            "Mobile No.": row.get("mobile_number", ""),
            "Address": row.get("address", ""),
            
        })

    df = pd.DataFrame(formatted_data)    
    file_name = f"Water_Tanker_Applications_Filtered{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.xlsx"
    file_path = os.path.join(get_files_path(), file_name)
    df.to_excel(file_path, index=False)

    return f"/files/{file_name}"


@frappe.whitelist()
def wt_get_pending_action():
    try:
        doctype_name = "Request for Water Tanker Supply"
        user = frappe.session.user
        user_roles = frappe.get_roles(user)
        limit = 5
        result = []

        # Get ULB assigned to user (User Permission)
        ulb_permissions = frappe.get_all(
            "User Permission",
            filters={
                "user": user,
                "allow": "ULB"
            },
            pluck="for_value"
        )

        # Apply ULB filter only if assigned
        ulb_filter = {}
        if ulb_permissions:
            ulb_filter["ulb_city_code"] = ["in", ulb_permissions]

        applications = []

        # HOD Role
        if "Water Tanker HOD" in user_roles:
            filters = {"workflow_state": "In Progress", **ulb_filter}

            applications = frappe.get_all(
                doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name",
                    "creation", "service_required_date", "workflow_state"
                ],
                order_by="modified desc",
                limit=limit
            )

            if len(applications) < limit:
                remaining = limit - len(applications)
                pending_filters = {"workflow_state": "Pending", **ulb_filter}

                pending_apps = frappe.get_all(
                    doctype_name,
                    filters=pending_filters,
                    fields=[
                        "name", "first_name", "middle_name", "last_name",
                        "creation", "service_required_date", "workflow_state"
                    ],
                    order_by="modified desc",
                    limit=remaining
                )
                applications.extend(pending_apps)

        # Clerk Role
        elif "Water Tanker Clerk" in user_roles:
            filters = {"workflow_state": "Pending", **ulb_filter}

            applications = frappe.get_all(
                doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name",
                    "creation", "service_required_date", "workflow_state"
                ],
                order_by="modified desc",
                limit=limit
            )

        # Format result
        for app in applications:
            full_name = " ".join(filter(None, [
                app.get("first_name"),
                app.get("middle_name"),
                app.get("last_name")
            ]))

            result.append({
                "name": app.name,
                "applicant_name": full_name.strip(),
                "application_date": app.creation,
                "service_required_date": app.service_required_date,
                "workflow_state": app.workflow_state
            })

        return {"success": True, "data": result}

    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Error in wt_get_pending_action")
        frappe.throw(f"Error fetching data: {str(e)}")



# -------------------------------------- Litter Collection --------------------------------------------------------------------------
@frappe.whitelist()
def lc_get_combined_action_counts():
    result = {}
    roles = frappe.get_roles(frappe.session.user)
    logged_in_user = frappe.session.user

    register_states = lc_get_states_based_on_role(roles)

    if register_states:
        counts = lc_fetch_combined_counts(register_states, logged_in_user)

        result = {
            state: counts.get(state, 0) for state in register_states if state != "Total"
        }

        total_count = sum(counts.get(state, 0) for state in register_states if state != "Total")
        result["Total"] = total_count

        result.update(counts.get("user_actions", {}))

    return result


@frappe.whitelist()
def lc_get_filterable_states():
    roles = frappe.get_roles(frappe.session.user)
    return [s for s in lc_get_states_based_on_role(roles) if s != "Total"]


def lc_get_states_based_on_role(roles):
    if "Litter Collection Clerk" in roles:
        return ["Pending", "Approved", "Rejected","In Progress","Completed", "Total"]
    if "Litter Collection HOD" in roles:
        return ["Pending", "Approved", "Rejected","In Progress","Completed", "Total"]
    return []


def lc_fetch_combined_counts(states, user):
    property_counts = frappe.db.get_list(
        "Request for Litter Collection",
        filters={"workflow_state": ["in", states]},
        fields=["workflow_state", "count(name) as state_count"],
        group_by="workflow_state",
        as_list=False
    )

    user_action_counts = frappe.db.get_all(
        "Approval Attachment",
        filters={
            "action_by": user,
            "parenttype": "Request for Litter Collection"
        },
        fields=["parent as pr_name", "count(name) as user_action_count"],
        group_by="parent",
        as_list=False
    )

    counts = {}
    user_actions = {}

    for row in property_counts:
        state = row["workflow_state"]
        counts[state] = counts.get(state, 0) + cint(row["state_count"])

    for row in user_action_counts:
        property_name = row["pr_name"]
        state = frappe.db.get_value("Request for Litter Collection", property_name, "workflow_state")
        if state:
            user_actions[state] = user_actions.get(state, 0) + cint(row["user_action_count"])

    counts["user_actions"] = user_actions
    return counts


@frappe.whitelist()
def lc_download_pdf_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    applications = frappe.get_all(
        "Request for Litter Collection",
        filters=filters,
        fields=[
            "name", "ulb_city_code","type_of_service","first_name","middle_name","last_name", "service_required_date",
            "workflow_state", "creation","mobile_number","address"
        ],
        order_by="creation desc"
    )

    for app in applications:
        app["ulb_name"] = frappe.get_value("ULB", app["ulb_city_code"], "ulb_name")

    context = {
        "applications": applications,
        "ulb_name": frappe.defaults.get_user_default("company") or "ULB",
        "user_email": frappe.session.user  # remove space
    }

    html = render_template("citizen_services/templates/litter_report_template.html", context)
    pdf = get_pdf(html)

    file_name = f"litter_Colllection_Report_{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.pdf"
    file_path = os.path.join(get_files_path(), file_name)

    with open(file_path, "wb") as f:
        f.write(pdf)

    return f"/files/{file_name}"



@frappe.whitelist()
def lc_download_excel_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    data = frappe.get_all(
        "Request for Litter Collection",
        filters=filters,
        fields=[
            "name",  # Application No
            "creation",  # Application Date
            "service_required_date",
            "ulb_city_code",
            "type_of_service",
            "first_name",
            "middle_name",
            "last_name",
            "workflow_state",
            "mobile_number",
            "address",
        ]
    )

    formatted_data = []
    for row in data:
        applicant_name = " ".join(filter(None, [
            row.get("first_name", ""),
            row.get("middle_name", ""),
            row.get("last_name", "")
        ])).strip()

        ulb_code = row.get("ulb_city_code", "")
        ulb_name = ""
        if ulb_code:
            ulb_title = frappe.get_value("ULB Master", ulb_code, "ulb_name") or ""
            ulb_name = f"{ulb_code} : {ulb_title}" if ulb_title else ulb_code

        formatted_data.append({
            "Select ULB/City": ulb_name,
            "Application No": row.get("name", ""),
            "Applicant Name": applicant_name,
            "Application Date": row["creation"].strftime("%d-%m-%Y") if row.get("creation") else "",
            "Service Required Date": row["service_required_date"].strftime("%d-%m-%Y") if row.get("service_required_date") else "",
            "Status": row.get("workflow_state", ""),
            "Type of Service": row.get("type_of_service", ""),
            "Mobile No.": row.get("mobile_number", ""),
            "Address": row.get("address", "")
        })

    df = pd.DataFrame(formatted_data)    
    file_name = f"Litter_Collection_Applications_Filtered{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.xlsx"
    file_path = os.path.join(get_files_path(), file_name)
    df.to_excel(file_path, index=False)

    return f"/files/{file_name}"


@frappe.whitelist()
def lc_get_pending_action():
    try:
        doctype_name = "Request for Litter Collection"
        user = frappe.session.user
        user_roles = frappe.get_roles(user)
        limit = 5
        result = []

        # Get ULB assigned to user (User Permission)
        ulb_permissions = frappe.get_all(
            "User Permission",
            filters={
                "user": user,
                "allow": "ULB"
            },
            pluck="for_value"
        )

        # Apply ULB filter only if assigned
        ulb_filter = {}
        if ulb_permissions:
            ulb_filter["ulb_city_code"] = ["in", ulb_permissions]

        applications = []

        # HOD Role
        if "Litter Collection HOD" in user_roles:
            filters = {"workflow_state": "In Progress", **ulb_filter}

            applications = frappe.get_all(
                doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name",
                    "creation", "service_required_date", "workflow_state"
                ],
                order_by="modified desc",
                limit=limit
            )

            if len(applications) < limit:
                remaining = limit - len(applications)
                pending_filters = {"workflow_state": "Pending", **ulb_filter}

                pending_apps = frappe.get_all(
                    doctype_name,
                    filters=pending_filters,
                    fields=[
                        "name", "first_name", "middle_name", "last_name",
                        "creation", "service_required_date", "workflow_state"
                    ],
                    order_by="modified desc",
                    limit=remaining
                )
                applications.extend(pending_apps)

        # Clerk Role
        elif "Litter Collection Clerk" in user_roles:
            filters = {"workflow_state": "Pending", **ulb_filter}

            applications = frappe.get_all(
                doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name",
                    "creation", "service_required_date", "workflow_state"
                ],
                order_by="modified desc",
                limit=limit
            )

        # Format result
        for app in applications:
            full_name = " ".join(filter(None, [
                app.get("first_name"),
                app.get("middle_name"),
                app.get("last_name")
            ]))

            result.append({
                "name": app.name,
                "applicant_name": full_name.strip(),
                "application_date": app.creation,
                "service_required_date": app.service_required_date,
                "workflow_state": app.workflow_state
            })

        return {"success": True, "data": result}

    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Error in lc_get_pending_action")
        frappe.throw(f"Error fetching data: {str(e)}")


# -------------------------------------- Debris Collection --------------------------------------------------------------------------
@frappe.whitelist()
def dc_get_combined_action_counts():
    result = {}
    roles = frappe.get_roles(frappe.session.user)
    logged_in_user = frappe.session.user

    register_states = dc_get_states_based_on_role(roles)

    if register_states:
        counts = dc_fetch_combined_counts(register_states, logged_in_user)

        result = {
            state: counts.get(state, 0) for state in register_states if state != "Total"
        }

        total_count = sum(counts.get(state, 0) for state in register_states if state != "Total")
        result["Total"] = total_count

        result.update(counts.get("user_actions", {}))

    return result


@frappe.whitelist()
def dc_get_filterable_states():
    roles = frappe.get_roles(frappe.session.user)
    return [s for s in dc_get_states_based_on_role(roles) if s != "Total"]


def dc_get_states_based_on_role(roles):
    if "Debris Collection Clerk" in roles:
        return ["Pending", "Approved", "Rejected","In Progress","Completed", "Total"]
    if "Debris Collection HOD" in roles:
        return ["Pending", "Approved", "Rejected","In Progress","Completed", "Total"]
    return []


def dc_fetch_combined_counts(states, user):
    property_counts = frappe.db.get_list(
        "Request for Debris Collection",
        filters={"workflow_state": ["in", states]},
        fields=["workflow_state", "count(name) as state_count"],
        group_by="workflow_state",
        as_list=False
    )

    user_action_counts = frappe.db.get_all(
        "Approval Attachment",
        filters={
            "action_by": user,
            "parenttype": "Request for Debris Collection"
        },
        fields=["parent as pr_name", "count(name) as user_action_count"],
        group_by="parent",
        as_list=False
    )

    counts = {}
    user_actions = {}

    for row in property_counts:
        state = row["workflow_state"]
        counts[state] = counts.get(state, 0) + cint(row["state_count"])

    for row in user_action_counts:
        property_name = row["pr_name"]
        state = frappe.db.get_value("Request for Debris Collection", property_name, "workflow_state")
        if state:
            user_actions[state] = user_actions.get(state, 0) + cint(row["user_action_count"])

    counts["user_actions"] = user_actions
    return counts


@frappe.whitelist()
def dc_download_pdf_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    applications = frappe.get_all(
        "Request for Debris Collection",
        filters=filters,
        fields=[
            "name", "ulb_city_code","type_of_service","first_name","middle_name","last_name", "service_required_date",
            "workflow_state", "creation","mobile_number","address"
        ],
        order_by="creation desc"
    )

    for app in applications:
        app["ulb_name"] = frappe.get_value("ULB", app["ulb_city_code"], "ulb_name")

    context = {
        "applications": applications,
        "ulb_name": frappe.defaults.get_user_default("company") or "ULB",
        "user_email": frappe.session.user  # remove space
    }

    html = render_template("citizen_services/templates/debris_report_template.html", context)
    pdf = get_pdf(html)

    file_name = f"Debris_Colllection_Report_{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.pdf"
    file_path = os.path.join(get_files_path(), file_name)

    with open(file_path, "wb") as f:
        f.write(pdf)

    return f"/files/{file_name}"



@frappe.whitelist()
def dc_download_excel_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    data = frappe.get_all(
        "Request for Debris Collection",
        filters=filters,
        fields=[
            "name",  # Application No
            "creation",  # Application Date
            "service_required_date",
            "ulb_city_code",
            "type_of_service",
            "first_name",
            "middle_name",
            "last_name",
            "workflow_state",
            "mobile_number",
            "address",
        ]
    )

    formatted_data = []
    for row in data:
        applicant_name = " ".join(filter(None, [
            row.get("first_name", ""),
            row.get("middle_name", ""),
            row.get("last_name", "")
        ])).strip()

        ulb_code = row.get("ulb_city_code", "")
        ulb_name = ""
        if ulb_code:
            ulb_title = frappe.get_value("ULB Master", ulb_code, "ulb_name") or ""
            ulb_name = f"{ulb_code} : {ulb_title}" if ulb_title else ulb_code

        formatted_data.append({
            "Select ULB/City": ulb_name,
            "Application No": row.get("name", ""),
            "Applicant Name": applicant_name,
            "Application Date": row["creation"].strftime("%d-%m-%Y") if row.get("creation") else "",
            "Service Required Date": row["service_required_date"].strftime("%d-%m-%Y") if row.get("service_required_date") else "",
            "Status": row.get("workflow_state", ""),
            "Type of Service": row.get("type_of_service", ""),
            "Mobile No.": row.get("mobile_number", ""),
            "Address": row.get("address", "")
        })

    df = pd.DataFrame(formatted_data)    
    file_name = f"Debris_Collection_Applications_Filtered{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.xlsx"
    file_path = os.path.join(get_files_path(), file_name)
    df.to_excel(file_path, index=False)

    return f"/files/{file_name}"


@frappe.whitelist()
def dc_get_pending_action():
    try:
        doctype_name = "Request for Debris Collection"
        user = frappe.session.user
        user_roles = frappe.get_roles(user)
        limit = 5
        result = []

        # Get ULB assigned to user (User Permission)
        ulb_permissions = frappe.get_all(
            "User Permission",
            filters={
                "user": user,
                "allow": "ULB"
            },
            pluck="for_value"
        )

        # Apply ULB filter only if assigned
        ulb_filter = {}
        if ulb_permissions:
            ulb_filter["ulb_city_code"] = ["in", ulb_permissions]

        applications = []

        # HOD Role
        if "Debris Collection HOD" in user_roles:
            filters = {"workflow_state": "In Progress", **ulb_filter}

            applications = frappe.get_all(
                doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name",
                    "creation", "service_required_date", "workflow_state"
                ],
                order_by="modified desc",
                limit=limit
            )

            if len(applications) < limit:
                remaining = limit - len(applications)
                pending_filters = {"workflow_state": "Pending", **ulb_filter}

                pending_apps = frappe.get_all(
                    doctype_name,
                    filters=pending_filters,
                    fields=[
                        "name", "first_name", "middle_name", "last_name",
                        "creation", "service_required_date", "workflow_state"
                    ],
                    order_by="modified desc",
                    limit=remaining
                )
                applications.extend(pending_apps)

        # Clerk Role
        elif "Debris Collection Clerk" in user_roles:
            filters = {"workflow_state": "Pending", **ulb_filter}

            applications = frappe.get_all(
                doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name",
                    "creation", "service_required_date", "workflow_state"
                ],
                order_by="modified desc",
                limit=limit
            )

        # Format result
        for app in applications:
            full_name = " ".join(filter(None, [
                app.get("first_name"),
                app.get("middle_name"),
                app.get("last_name")
            ]))

            result.append({
                "name": app.name,
                "applicant_name": full_name.strip(),
                "application_date": app.creation,
                "service_required_date": app.service_required_date,
                "workflow_state": app.workflow_state
            })

        return {"success": True, "data": result}

    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Error in dc_get_pending_action")
        frappe.throw(f"Error fetching data: {str(e)}")



############################################### Road Cutting ##############################################################

# @frappe.whitelist()
# def rc_get_combined_action_counts():
#     result = {}
#     roles = frappe.get_roles(frappe.session.user)
#     logged_in_user = frappe.session.user

#     register_states = rc_get_states_based_on_role(roles)
#     print("register_states : ",register_states)
#     if register_states:
#         counts = rc_fetch_combined_counts(register_states, logged_in_user)

#         result = {
#             state: counts.get(state, 0) for state in register_states if state != "Total"
#         }

#         total_count = sum(counts.get(state, 0) for state in register_states if state != "Total")
#         result["Total"] = total_count

#         result.update(counts.get("user_actions", {}))
#     return result


# @frappe.whitelist()
# def rc_get_filterable_states():
#     roles = frappe.get_roles(frappe.session.user)
#     return [s for s in rc_get_states_based_on_role(roles) if s != "Total"]

# def rc_get_states_based_on_role(roles):
#     if "Road Cutting Clerk" in roles:
#         return ["Pending", "Approved by Clerk", "Rejected","Completed", "Total"]
#     if "Road Cutting HOD" in roles:
#         return ["Pending", "Approved by Clerk", "Rejected", "Site Inspected","Payment Received","Approved by HOD", "Final Inspected","Completed", "Total"]
#     if "Road Cutting Inspector" in roles:
#         return ["Approved by Clerk","Approved"]
#     return []

# def rc_fetch_combined_counts(states, user):


#     extra_states = ["Payment Pending"]
#     all_states = list(set(states + extra_states))

#     property_counts = frappe.db.get_list(
#         "Road Cutting Application",
#         filters={"workflow_state": ["in", all_states]},
#         fields=["workflow_state", "count(name) as state_count"],
#         group_by="workflow_state",
#         as_list=False
#     )

#     # Initialize counts for each desired state
#     counts = {state: 0 for state in states}

#     # Mapping for alias → actual workflow state
#     STATE_MAPPING = {
#         "Payment Pending": "Site Inspected",  # Treat “Payment Success” as “Pending”
        
#         # "Payment Done": "Payment Received",
#         # "Payment Successful": "Payment Received"
#     }


#     user_action_counts = frappe.db.get_all(
#         "Approval Attachment",
#         filters={
#             "action_by": user,
#             "parenttype": "Road Cutting Application"
#         },
#         fields=["parent as pr_name", "count(name) as user_action_count"],
#         group_by="parent",
#         as_list=False
#     )

#     # counts = {}
#     user_actions = {}

#     for row in property_counts:
#         # state = row["workflow_state"]
#         # counts[state] = counts.get(state, 0) + cint(row["state_count"])
#         mapped_state = STATE_MAPPING.get(row.workflow_state, row.workflow_state)
#         print("mapped state-------------",mapped_state)
#         if mapped_state in counts:
#             print('counts=============',counts)
#             counts[mapped_state] += row.state_count
#         else:
#             counts[mapped_state] = row.state_count

#     for row in user_action_counts:
#         property_name = row["pr_name"]
#         state = frappe.db.get_value("Road Cutting Application", property_name, "workflow_state")
#         if state:
#             user_actions[state] = user_actions.get(state, 0) + cint(row["user_action_count"])

#     counts["user_actions"] = user_actions
#     return counts


import frappe
from frappe.utils import cint


def normalize(state):
    return (state or "").strip().lower()


@frappe.whitelist()
def rc_get_combined_action_counts():
    result = {}
    roles = frappe.get_roles(frappe.session.user)
    user = frappe.session.user

    register_states = rc_get_states_based_on_role(roles)

    if not register_states:
        return {}

    counts = rc_fetch_combined_counts(register_states, user)

    # Normalize keys for safe access
    normalized_counts = {normalize(k): v for k, v in counts.items()}

    # Prepare result with original labels
    for state in register_states:
        if state == "Total":
            continue
        result[state] = normalized_counts.get(normalize(state), 0)

    # Total
    result["Total"] = sum(result.values())

    # User actions
    result.update(counts.get("user_actions", {}))

    return result


@frappe.whitelist()
def rc_get_filterable_states():
    roles = frappe.get_roles(frappe.session.user)
    return [s for s in rc_get_states_based_on_role(roles) if s != "Total"]


def rc_get_states_based_on_role(roles):
    if "Road Cutting Clerk" in roles:
        return ["Pending", "Approved by Clerk", "Rejected", "Completed", "Total"]

    if "Road Cutting HOD" in roles:
        return [
            "Pending",
            "Approved by Clerk",
            "Rejected",
            "Site Inspected",
            "Payment Received",
            "Approved by HOD",
            "Final Inspected",
            "Completed",
            "Total"
        ]

    if "Road Cutting Inspector" in roles:
        return ["Approved by Clerk", "Approved"]

    return []


def rc_fetch_combined_counts(states, user):
    # Include extra states if needed
    extra_states = ["Payment Pending"]
    all_states = list(set(states + extra_states))

    # Fetch counts
    property_counts = frappe.db.get_list(
        "Road Cutting Application",
        filters={"workflow_state": ["in", all_states]},
        fields=["workflow_state", "count(name) as state_count"],
        group_by="workflow_state",
        as_list=False
    )

    # Normalize base states
    counts = {normalize(state): 0 for state in states}

    # Mapping
    STATE_MAPPING = {
        normalize("Payment Pending"): normalize("Site Inspected"),
    }

    # Process counts
    for row in property_counts:
        db_state = normalize(row.workflow_state)

        mapped_state = STATE_MAPPING.get(db_state, db_state)

        if mapped_state in counts:
            counts[mapped_state] += cint(row.state_count)
        else:
            counts[mapped_state] = cint(row.state_count)

    # User action counts
    user_action_counts = frappe.db.get_all(
        "Approval Attachment",
        filters={
            "action_by": user,
            "parenttype": "Road Cutting Application"
        },
        fields=["parent as pr_name", "count(name) as user_action_count"],
        group_by="parent",
        as_list=False
    )

    user_actions = {}

    for row in user_action_counts:
        state = frappe.db.get_value(
            "Road Cutting Application",
            row["pr_name"],
            "workflow_state"
        )

        if state:
            norm_state = normalize(state)
            user_actions[norm_state] = user_actions.get(norm_state, 0) + cint(row["user_action_count"])

    counts["user_actions"] = user_actions


    return counts



@frappe.whitelist()
def rc_download_pdf_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    frappe.log_error("PDF Report Debug", f"Received filters: {filters}")

    applications = frappe.get_all(
        "Road Cutting Application",
        filters=filters,
        fields=[
            "name", "select_ulbcity","first_name","middle_name","last_name", "service_required_date",
            "workflow_state", "creation","mobile_number","email_address","applicant_address"
        ],
        order_by="creation desc"
    )

    for app in applications:
        app["ulb_name"] = frappe.get_value("ULB", app["select_ulbcity"], "ulb_name")

    context = {
        "applications": applications,
        "ulb_name": frappe.defaults.get_user_default("company") or "ULB",
        "user_email": frappe.session.user 
    }

    html = render_template("citizen_services/templates/road_cutting_template.html", context)
    pdf = get_pdf(html)

    file_name = f"Road_Cutting_Report_{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.pdf"
    file_path = os.path.join(get_files_path(), file_name)

    with open(file_path, "wb") as f:
        f.write(pdf)

    return f"/files/{file_name}"

@frappe.whitelist()
def rc_download_excel_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    # Fetch filtered records
    data = frappe.get_all(
        "Road Cutting Application",
        filters=filters,
        fields=[
            "name",  # Application No
            "creation",  # Application Date
            "requesting_authority",
            "service_required_date",
            "select_ulbcity",
            "first_name",
            "middle_name",
            "last_name",
            "mobile_number",
            "applicant_address",
            "workflow_state"
        ]
    )
    formatted_data = []
    for row in data:
        applicant_name = " ".join(filter(None, [
            row.get("first_name", ""),
            row.get("middle_name", ""),
            row.get("last_name", "")
        ])).strip()

        ulb_code = row.get("select_ulbcity", "")
        ulb_name = ""
        if ulb_code:
            ulb_title = frappe.get_value("ULB Master", ulb_code, "ulb_name") or ""
            ulb_name = f"{ulb_code} : {ulb_title}" if ulb_title else ulb_code

        formatted_data.append({
            "Select ULB/City": ulb_name,
            "Application No": row.get("name", ""),
            "Applicant Name": applicant_name,
            "Application Date": row["creation"].strftime("%d-%m-%Y") if row.get("creation") else "",
            "Applied By":row.get("requesting_authority"),
            "Service Required Date": (
                f"{row['service_required_date'].strftime('%d/%m/%Y')}"
                if row.get("service_required_date")
                else ""),
            "Mobile No.": row.get("mobile_number", ""),
            "Address": row.get("applicant_address", ""),
            "Status": row.get("workflow_state", "")
        })

    df = pd.DataFrame(formatted_data)    
    file_name = f"_Applications_Filtered{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.xlsx"
    file_path = os.path.join(get_files_path(), file_name)
    df.to_excel(file_path, index=False)

    return {
        "file_url": f"/files/{file_name}"
    }


@frappe.whitelist()
def rc_get_pending_action():
    try:
        mt_doctype_name = "Road Cutting Application"
        logged_in_user = frappe.session.user
        user_roles = frappe.get_roles(logged_in_user)
        limit = 5
        result = []

        # Get ULB assigned to user (User Permission)
        ulb_permissions = frappe.get_all(
            "User Permission",
            filters={
                "user": logged_in_user,
                "allow": "ULB"
            },
            pluck="for_value"
        )

        # Apply ULB filter only if assigned
        ulb_filter = {}
        if ulb_permissions:
            ulb_filter["select_ulbcity"] = ["in", ulb_permissions]

        applications = [] 


        # If HOD role
        if "Road Cutting HOD" in user_roles:
            applications = frappe.get_all(
                mt_doctype_name,
                filters={"workflow_state": ["in", ["Payment Received", "Final Inspected"]],**ulb_filter},
                fields=[
                    "name", "first_name", "middle_name", "last_name", 
                    "creation", "workflow_state","requesting_authority"
                ],
                order_by="modified desc",
                limit=limit
            )
        elif "Road Cutting Clerk" in user_roles:
            applications = frappe.get_all(
                mt_doctype_name,
                filters={"workflow_state": "Pending",**ulb_filter},
                fields=[
                    "name", "first_name", "middle_name", "last_name", 
                    "creation", "workflow_state","requesting_authority"
                ],
                order_by="modified desc",
                limit=limit
            )
        else:
            applications = []

        # Format result
        for app in applications:
            cash_desk = frappe.db.get_value("Road Cutting Application",{"name":app.name},["total_amount"],as_dict=1)
            full_name = " ".join(filter(None, [app.get("first_name"), app.get("middle_name"), app.get("last_name")]))
            result.append({
                "name": app.name,
                "applicant_name": full_name.strip(),
                "application_date": getdate(app.creation),
                "workflow_state": app.workflow_state,
                "requesting_authority":app.requesting_authority,
                "total_amount":cash_desk.total_amount if cash_desk else 0
            })

        return {"success": True, "data": result}

    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Error in get_pending_action")
        frappe.throw(f"Error fetching data: {str(e)}")


# -----------------------------------------------------------Citizen Grievance----------------------------------------------------------------------
@frappe.whitelist()
def cg_get_combined_action_counts():
    result = {}
    roles = frappe.get_roles(frappe.session.user)
    logged_in_user = frappe.session.user

    register_states = cg_get_states_based_on_role(roles)

    if register_states:
        counts = cg_fetch_combined_counts(register_states, logged_in_user)

        result = {
            state: counts.get(state, 0) for state in register_states if state != "Total"
        }

        total_count = sum(counts.get(state, 0) for state in register_states if state != "Total")
        result["Total"] = total_count

        result.update(counts.get("user_actions", {}))

    return result


@frappe.whitelist()
def cg_get_filterable_states():
    roles = frappe.get_roles(frappe.session.user)
    return [s for s in cg_get_states_based_on_role(roles) if s != "Total"]


def cg_get_states_based_on_role(roles):
    if "Grievance Clerk" in roles:
        return ["Pending", "Forwarded to CMO", "Rejected","Closed","Total"]
    if "Grievance CMO" in roles:
        return ["Pending", "Forwarded to CMO", "Rejected","Closed", "Total"]
    return []


def cg_fetch_combined_counts(states, user):
    property_counts = frappe.db.get_list(
        "Application for Citizen Grievance",
        filters={"workflow_state": ["in", states]},
        fields=["workflow_state", "count(name) as state_count"],
        group_by="workflow_state",
        as_list=False
    )

    user_action_counts = frappe.db.get_all(
        "Approval Attachment",
        filters={
            "action_by": user,
            "parenttype": "Application for Citizen Grievance"
        },
        fields=["parent as pr_name", "count(name) as user_action_count"],
        group_by="parent",
        as_list=False
    )

    counts = {}
    user_actions = {}

    for row in property_counts:
        state = row["workflow_state"]
        counts[state] = counts.get(state, 0) + cint(row["state_count"])

    for row in user_action_counts:
        property_name = row["pr_name"]
        state = frappe.db.get_value("Application for Citizen Grievance", property_name, "workflow_state")
        if state:
            user_actions[state] = user_actions.get(state, 0) + cint(row["user_action_count"])

    counts["user_actions"] = user_actions
    return counts


@frappe.whitelist()
def cg_download_pdf_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    applications = frappe.get_all(
        "Application for Citizen Grievance",
        filters=filters,
        fields=[
            "name", "ulb_city_code","complaint_type","first_name","middle_name","last_name",
            "workflow_state", "creation","mobile_number","complaint_type"
        ],
        order_by="creation desc"
    )

    for app in applications:
        app["ulb_name"] = frappe.get_value("ULB", app["ulb_city_code"], "ulb_name")

    context = {
        "applications": applications,
        "ulb_name": frappe.defaults.get_user_default("company") or "ULB",
        "user_email": frappe.session.user  # remove space
    }

    html = render_template("citizen_services/templates/grievance_report_template.html", context)
    pdf = get_pdf(html)

    file_name = f"Grievance_Report_{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.pdf"
    file_path = os.path.join(get_files_path(), file_name)

    with open(file_path, "wb") as f:
        f.write(pdf)

    return f"/files/{file_name}"



@frappe.whitelist()
def cg_download_excel_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    data = frappe.get_all(
        "Application for Citizen Grievance",
        filters=filters,
        fields=[
            "name",  # Application No
            "creation",  # Application Date
            "ulb_city_code",
            "complaint_type",
            "first_name",
            "middle_name",
            "last_name",
            "workflow_state",
            "mobile_number"
        ]
    )

    formatted_data = []
    for row in data:
        applicant_name = " ".join(filter(None, [
            row.get("first_name", ""),
            row.get("middle_name", ""),
            row.get("last_name", "")
        ])).strip()

        ulb_code = row.get("ulb_city_code", "")
        ulb_name = ""
        if ulb_code:
            ulb_title = frappe.get_value("ULB Master", ulb_code, "ulb_name") or ""
            ulb_name = f"{ulb_code} : {ulb_title}" if ulb_title else ulb_code

        formatted_data.append({
            "Select ULB/City": ulb_name,
            "Application No": row.get("name", ""),
            "Applicant Name": applicant_name,
            "Application Date": row["creation"].strftime("%d-%m-%Y") if row.get("creation") else "",
            "Status": row.get("workflow_state", ""),
            "Type of Service": row.get("type_of_service", ""),
            "Mobile No.": row.get("mobile_number", "")
        })

    df = pd.DataFrame(formatted_data)    
    file_name = f"Grievance_Applications_Filtered{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.xlsx"
    file_path = os.path.join(get_files_path(), file_name)
    df.to_excel(file_path, index=False)

    return f"/files/{file_name}"


@frappe.whitelist()
def cg_get_pending_action():
    try:
        doctype_name = "Application for Citizen Grievance"
        user = frappe.session.user
        user_roles = frappe.get_roles(user)
        limit = 5
        result = []

        # Get ULB assigned to user (User Permission)
        ulb_permissions = frappe.get_all(
            "User Permission",
            filters={
                "user": user,
                "allow": "ULB"
            },
            pluck="for_value"
        )

        # Apply ULB filter only if assigned
        ulb_filter = {}
        if ulb_permissions:
            ulb_filter["ulb_city_code"] = ["in", ulb_permissions]

        applications = []

        # HOD Role
        if "Grievance CMO" in user_roles:
            filters = {"workflow_state": "In Progress", **ulb_filter}

            applications = frappe.get_all(
                doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name",
                    "creation", "workflow_state"
                ],
                order_by="modified desc",
                limit=limit
            )

            if len(applications) < limit:
                remaining = limit - len(applications)
                pending_filters = {"workflow_state": "Pending", **ulb_filter}

                pending_apps = frappe.get_all(
                    doctype_name,
                    filters=pending_filters,
                    fields=[
                        "name", "first_name", "middle_name", "last_name",
                        "creation", "workflow_state"
                    ],
                    order_by="modified desc",
                    limit=remaining
                )
                applications.extend(pending_apps)

        # Clerk Role
        elif "Grievance Clerk" in user_roles:
            filters = {"workflow_state": "Pending", **ulb_filter}

            applications = frappe.get_all(
                doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name",
                    "creation", "workflow_state"
                ],
                order_by="modified desc",
                limit=limit
            )

        # Format result
        for app in applications:
            full_name = " ".join(filter(None, [
                app.get("first_name"),
                app.get("middle_name"),
                app.get("last_name")
            ]))

            result.append({
                "name": app.name,
                "applicant_name": full_name.strip(),
                "application_date": app.creation,
                "workflow_state": app.workflow_state
            })

        return {"success": True, "data": result}

    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Error in cg_get_pending_action")
        frappe.throw(f"Error fetching data: {str(e)}")


###############################################  Tree Cutting #####################################################

@frappe.whitelist()
def tc_get_combined_action_counts():
    result = {}
    roles = frappe.get_roles(frappe.session.user)
    logged_in_user = frappe.session.user

    register_states = tc_get_states_based_on_role(roles)
    print("register_states : ",register_states)
    if register_states:
        counts = tc_fetch_combined_counts(register_states, logged_in_user)

        result = {
            state: counts.get(state, 0) for state in register_states if state != "Total"
        }

        total_count = sum(counts.get(state, 0) for state in register_states if state != "Total")
        result["Total"] = total_count

        result.update(counts.get("user_actions", {}))
    return result


@frappe.whitelist()
def tc_get_filterable_states():
    roles = frappe.get_roles(frappe.session.user)
    return [s for s in tc_get_states_based_on_role(roles) if s != "Total"]

def tc_get_states_based_on_role(roles):
    logged_in_user = frappe.session.user

    ulb_permissions = frappe.get_all(
        "User Permission",
        filters={
            "user": logged_in_user,
            "allow": "ULB"
        },
        pluck="for_value"
    )

    states = []

    if "Tree Cutting Clerk" in roles:
        states = ["Pending","Payment Success","Approved by Clerk", "Returned by Clerk","Rejected by Clerk","Payment Received", "Completed", "Total"]

    elif "Tree Cutting HOD" in roles:
        states = ["Pending","Payment Success", "Approved by Clerk", "Returned by HOD","Rejected by HOD", "Payment Received", "Site Inspected","Payment Pending","Reinspected","Completed", "Total"]

    elif "Tree Cutting ER" in roles:
        states = ["Pending","Payment Success", "Approved by Clerk", "Returned by ER","Rejected by ER", "Site Inspected","Payment Pending","Reinspected", "Total"]

    elif "Tree Cutting Inspector" in roles:
        states = ["Approved by Clerk", "Site Inspected"]

    # Remove Pending if ULB is 0152
    if "0152" in ulb_permissions and "Pending" in states:
        states.remove("Pending")

    return states 

def tc_fetch_combined_counts(states, user):
    extra_states = ["Payment Success"]
    all_states = list(set(states + extra_states))

    property_counts = frappe.db.get_list(
        "Tree Cutting Application",
        filters={"workflow_state": ["in", all_states]},
        fields=["workflow_state", "count(name) as state_count"],
        group_by="workflow_state",
        as_list=False
    )

    # Initialize counts for each desired state
    counts = {state: 0 for state in states}

    # # Mapping for alias → actual workflow state
    # STATE_MAPPING = {
    #     "Payment Success": "Pending",  # Treat “Payment Success” as “Pending”
        
    #     # "Payment Done": "Payment Received",
    #     # "Payment Successful": "Payment Received"
    # }


    user_action_counts = frappe.db.get_all(
        "Approval Attachment",
        filters={
            "action_by": user,
            "parenttype": "Tree Cutting Application"
        },
        fields=["parent as pr_name", "count(name) as user_action_count"],
        group_by="parent",
        as_list=False
    )

    # counts = {}
    user_actions = {}

    for row in property_counts:
        state = row["workflow_state"]
        counts[state] = counts.get(state, 0) + cint(row["state_count"])
        # mapped_state = STATE_MAPPING.get(row.workflow_state, row.workflow_state)
        # if mapped_state in counts:
        #     counts[mapped_state] += row.state_count
        # else:
        #     counts[mapped_state] = row.state_count

    for row in user_action_counts:
        property_name = row["pr_name"]
        state = frappe.db.get_value("Tree Cutting Application", property_name, "workflow_state")
        if state:
            user_actions[state] = user_actions.get(state, 0) + cint(row["user_action_count"])

    counts["user_actions"] = user_actions
    return counts

@frappe.whitelist()
def tc_download_pdf_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    frappe.log_error("PDF Report Debug", f"Received filters: {filters}")

    applications = frappe.get_all(
        "Tree Cutting Application",
        filters=filters,
        fields=[
            "name", "select_ulbcity","first_name","middle_name","last_name", "requesting_authority",
            "workflow_state", "creation","mobile_number","email_address","address",
            "type_of_service",
        ],
        order_by="creation desc"
    )

    for app in applications:
        app["ulb_name"] = frappe.get_value("ULB", app["select_ulbcity"], "ulb_name")

    context = {
        "applications": applications,
        "ulb_name": frappe.defaults.get_user_default("company") or "ULB",
        "user_email": frappe.session.user 
    }

    html = render_template("citizen_services/templates/tree_cutting_template.html", context)
    pdf = get_pdf(html)

    file_name = f"Tree_Cutting_Report_{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.pdf"
    file_path = os.path.join(get_files_path(), file_name)

    with open(file_path, "wb") as f:
        f.write(pdf)

    return f"/files/{file_name}"

@frappe.whitelist()
def tc_download_excel_report(filters=None):
    import pandas as pd
    import os
    from frappe.utils import get_files_path, getdate, now_datetime
    if isinstance(filters, str):
        filters = json.loads(filters)

    # Fetch filtered records
    data = frappe.get_all(
        "Tree Cutting Application",
        filters=filters,
        fields=[
            "name",  # Application No
            "creation",  # Application Date
            "requesting_authority",
            "select_ulbcity",
            "first_name",
            "middle_name",
            "last_name",
            "mobile_number",
            "address",
            "type_of_service",
            "workflow_state"
        ]
    )

    def safe_join(parts):
        return " ".join([str(p).strip() for p in parts if p]).strip()

    def safe_date(val):
        if not val:
            return ""
        if hasattr(val, "strftime"):
            return val.strftime("%d-%m-%Y")
        try:
            return getdate(val).strftime("%d-%m-%Y")
        except Exception:
            return str(val)

    formatted_data = []
    for row in data:
        applicant_name = " ".join(filter(None, [
            row.get("first_name", ""),
            row.get("middle_name", ""),
            row.get("last_name", "")
        ])).strip()

        ulb_code = row.get("select_ulbcity", "")

        formatted_data.append({
            "Application No": row.get("name", ""),
            "Applicant Name": applicant_name,
            "Type of Service": row.get("type_of_service", ""),
            "Application Date": row["creation"].strftime("%d-%m-%Y") if row.get("creation") else "",
            "Requesting Authority": row.get("requesting_authority"),
            "Status": row.get("workflow_state", ""),
            "Mobile No.": row.get("mobile_number", ""),
            "Address": row.get("address", "")
        })

    df = pd.DataFrame(formatted_data)    
    file_name = f"_Applications_Filtered{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.xlsx"
    file_path = os.path.join(get_files_path(), file_name)
    df.to_excel(file_path, index=False)

    return {
        "file_url": f"/files/{file_name}"
    }


@frappe.whitelist()
def tc_get_pending_action():
    try:
        mt_doctype_name = "Tree Cutting Application"
        logged_in_user = frappe.session.user
        user_roles = frappe.get_roles(logged_in_user)
        limit = 5
        result = []

        # Get ULB assigned to user (User Permission)
        ulb_permissions = frappe.get_all(
            "User Permission",
            filters={
                "user": logged_in_user,
                "allow": "ULB"
            },
            pluck="for_value"
        )

        # Apply ULB filter only if assigned
        ulb_filter = {}
        if ulb_permissions:
            ulb_filter["select_ulbcity"] = ["in", ulb_permissions]

        applications = [] 

        # If HOD role
        if "Tree Cutting HOD" in user_roles:
            filters = {"workflow_state": ("in", ["Payment Received", "Site Inspected", "Reinspected"]), **ulb_filter}
            applications = frappe.get_all(
                mt_doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name", 
                    "creation", "requesting_authority", "workflow_state","total_amount"
                ],
                order_by="modified desc",
                limit=limit
            )

            if len(applications) < limit:
                remaining = limit - len(applications)
                pending_apps = frappe.get_all(
                    mt_doctype_name,
                    filters={"workflow_state": "Payment Success",**ulb_filter},
                    fields=[
                        "name", "first_name", "middle_name", "last_name", 
                        "creation", "requesting_authority", "workflow_state","total_amount"
                    ],
                    order_by="modified desc",
                    limit=remaining
                )
                applications.extend(pending_apps)

        elif "Tree Cutting Clerk" in user_roles:
            applications = frappe.get_all(
                mt_doctype_name,
                filters={"workflow_state": ["in", ["Payment Success"]],**ulb_filter},
                fields=[
                    "name", "first_name", "middle_name", "last_name", 
                    "creation", "requesting_authority", "workflow_state","total_amount"
                ],
                order_by="modified desc",
                limit=limit
            )
        elif "Tree Cutting ER" in user_roles:
            applications = frappe.get_all(
                mt_doctype_name,
                filters={"workflow_state": ["in", ["Site Inspected"]],**ulb_filter},
                fields=[
                    "name", "first_name", "middle_name", "last_name", 
                    "creation", "requesting_authority", "workflow_state","total_amount"
                ],
                order_by="modified desc",
                limit=limit
            )
            if len(applications) < limit:
                remaining = limit - len(applications)
                pending_apps = frappe.get_all(
                    mt_doctype_name,
                    filters={"workflow_state": "Payment Success",**ulb_filter},
                    fields=[
                        "name", "first_name", "middle_name", "last_name", 
                        "creation", "requesting_authority", "workflow_state","total_amount"
                    ],
                    order_by="modified desc",
                    limit=remaining
                )
                applications.extend(pending_apps)
        else:
            applications = []

        # Format result
        for app in applications:
            full_name = " ".join(filter(None, [app.get("first_name"), app.get("middle_name"), app.get("last_name")]))
            result.append({
                "name": app.name,
                "applicant_name": full_name.strip(),
                "application_date": app.creation,
                "requesting_authority": app.requesting_authority,
                "workflow_state": app.workflow_state,
                "total_amount": app.get("total_amount") or 0
            })

        return {"success": True, "data": result}

    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Error in get_pending_action")
        frappe.throw(f"Error fetching data: {str(e)}")


#  ------------------------------------------Fire Extinguisher ------------------------------------------------------------
@frappe.whitelist()
def fe_get_combined_action_counts():
    result = {}
    roles = frappe.get_roles(frappe.session.user)
    logged_in_user = frappe.session.user

    register_states = fe_get_states_based_on_role(roles)

    if register_states:
        counts = fe_fetch_combined_counts(register_states, logged_in_user)

        result = {
            state: counts.get(state, 0) for state in register_states if state != "Total"
        }

        total_count = sum(counts.get(state, 0) for state in register_states if state != "Total")
        result["Total"] = total_count

        result.update(counts.get("user_actions", {}))

    return result


@frappe.whitelist()
def fe_get_filterable_states():
    roles = frappe.get_roles(frappe.session.user)
    return [s for s in fe_get_states_based_on_role(roles) if s != "Total"]


def fe_get_states_based_on_role(roles):
    if "Fire Extinguisher Clerk" in roles:
        return ["Pending", "Approved","In Progress","Completed","Rejected", "Total"]
    if "Fire Extinguisher HOD" in roles:
        return ["Pending", "Approved","In Progress","Completed","Rejected", "Total"]
    return []


def fe_fetch_combined_counts(states, user):
    property_counts = frappe.db.get_list(
        "Request for Fire Extinguisher",
        filters={"workflow_state": ["in", states]},
        fields=["workflow_state", "count(name) as state_count"],
        group_by="workflow_state",
        as_list=False
    )

    user_action_counts = frappe.db.get_all(
        "Approval Attachment",
        filters={
            "action_by": user,
            "parenttype": "Request for Fire Extinguisher"
        },
        fields=["parent as pr_name", "count(name) as user_action_count"],
        group_by="parent",
        as_list=False
    )

    counts = {}
    user_actions = {}

    for row in property_counts:
        state = row["workflow_state"]
        counts[state] = counts.get(state, 0) + cint(row["state_count"])

    for row in user_action_counts:
        property_name = row["pr_name"]
        state = frappe.db.get_value("Request for Fire Extinguisher", property_name, "workflow_state")
        if state:
            user_actions[state] = user_actions.get(state, 0) + cint(row["user_action_count"])

    counts["user_actions"] = user_actions
    return counts


@frappe.whitelist()
def fe_download_pdf_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    frappe.log_error("PDF Report Debug", f"Received filters: {filters}")

    applications = frappe.get_all(
        "Request for Fire Extinguisher",
        filters=filters,
        fields=[
            "name", "ulb_city_code","type_of_service","first_name","middle_name","last_name", "service_required_date",
            "workflow_state", "creation","mobile_number","address"
        ],
        order_by="creation desc"
    )

    for app in applications:
        app["ulb_name"] = frappe.get_value("ULB", app["ulb_city_code"], "ulb_name")

    context = {
        "applications": applications,
        "ulb_name": frappe.defaults.get_user_default("company") or "ULB",
        "user_email": frappe.session.user  # remove space
    }

    html = render_template("citizen_services/templates/fire_extinguisher_template.html", context)
    pdf = get_pdf(html)

    file_name = f"FireExtinguisher_Report_{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.pdf"
    file_path = os.path.join(get_files_path(), file_name)

    with open(file_path, "wb") as f:
        f.write(pdf)

    return f"/files/{file_name}"



@frappe.whitelist()
def fe_download_excel_report(filters=None):
    if isinstance(filters, str):
        filters = json.loads(filters)

    data = frappe.get_all(
        "Request for Fire Extinguisher",
        filters=filters,
        fields=[
            "name",  # Application No
            "creation",  # Application Date
            "service_required_date",
            "ulb_city_code",
            "first_name",
            "middle_name",
            "last_name",
            "workflow_state",
            "mobile_number",
            "address",
        ]
    )

    formatted_data = []
    for row in data:
        applicant_name = " ".join(filter(None, [
            row.get("first_name", ""),
            row.get("middle_name", ""),
            row.get("last_name", "")
        ])).strip()

        ulb_code = row.get("ulb_city_code", "")
        ulb_name = ""
        if ulb_code:
            ulb_title = frappe.get_value("ULB Master", ulb_code, "ulb_name") or ""
            ulb_name = f"{ulb_code} : {ulb_title}" if ulb_title else ulb_code

        formatted_data.append({
            "Select ULB/City": ulb_name,
            "Application No": row.get("name", ""),
            "Applicant Name": applicant_name,
            "Application Date": row["creation"].strftime("%d-%m-%Y") if row.get("creation") else "",
            "Service Required Date": row["service_required_date"].strftime("%d-%m-%Y") if row.get("service_required_date") else "",
            "Status": row.get("workflow_state", ""),
            "Mobile No.": row.get("mobile_number", ""),
            "Address": row.get("address", "")
        })

    df = pd.DataFrame(formatted_data)    
    file_name = f"FireExtinguisher_Applications_Filtered{frappe.utils.now_datetime().strftime('%Y%m%d_%H%M%S')}.xlsx"
    file_path = os.path.join(get_files_path(), file_name)
    df.to_excel(file_path, index=False)

    return f"/files/{file_name}"


@frappe.whitelist()
def fe_get_pending_action():
    try:
        doctype_name = "Request for Fire Extinguisher"
        user = frappe.session.user
        user_roles = frappe.get_roles(user)
        limit = 5
        result = []

        # Get ULB assigned to user (User Permission)
        ulb_permissions = frappe.get_all(
            "User Permission",
            filters={
                "user": user,
                "allow": "ULB"
            },
            pluck="for_value"
        )

        # Apply ULB filter only if assigned
        ulb_filter = {}
        if ulb_permissions:
            ulb_filter["ulb_city_code"] = ["in", ulb_permissions]

        applications = []

        # HOD Role
        if "Fire Extinguisher HOD" in user_roles:
            filters = {"workflow_state": "In Progress", **ulb_filter}

            applications = frappe.get_all(
                doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name",
                    "creation", "service_required_date", "workflow_state"
                ],
                order_by="modified desc",
                limit=limit
            )

            if len(applications) < limit:
                remaining = limit - len(applications)
                pending_filters = {"workflow_state": "Pending", **ulb_filter}

                pending_apps = frappe.get_all(
                    doctype_name,
                    filters=pending_filters,
                    fields=[
                        "name", "first_name", "middle_name", "last_name",
                        "creation", "service_required_date", "workflow_state"
                    ],
                    order_by="modified desc",
                    limit=remaining
                )
                applications.extend(pending_apps)

        # Clerk Role
        elif "Fire Extinguisher Clerk" in user_roles:
            filters = {"workflow_state": "Pending", **ulb_filter}

            applications = frappe.get_all(
                doctype_name,
                filters=filters,
                fields=[
                    "name", "first_name", "middle_name", "last_name",
                    "creation", "service_required_date", "workflow_state"
                ],
                order_by="modified desc",
                limit=limit
            )

        # Format result
        for app in applications:
            full_name = " ".join(filter(None, [
                app.get("first_name"),
                app.get("middle_name"),
                app.get("last_name")
            ]))

            result.append({
                "name": app.name,
                "applicant_name": full_name.strip(),
                "application_date": app.creation,
                "service_required_date": app.service_required_date,
                "workflow_state": app.workflow_state
            })

        return {"success": True, "data": result}

    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Error in fe_get_pending_action")
        frappe.throw(f"Error fetching data: {str(e)}")
