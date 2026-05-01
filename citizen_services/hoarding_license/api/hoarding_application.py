import frappe
import json
from frappe.utils import cint
from datetime import datetime
from citizen_services.hoarding_license.utils.workflow import get_workflow_state,get_company_workflow_state
from citizen_services.hoarding_license.api.common_utils import get_first_owner_details
from frappe.query_builder import DocType, functions as fn


@frappe.whitelist()
def get_non_conpany_application_data(page=1, page_size=20, **filters):

    page = int(page)
    page_size = int(page_size)

    Hoarding = DocType("Application For Hoarding Registration")

    searchable_fields = {
        "ulb": "exact",
        "name": "exact",
        "mobile_number": "exact",
        "applicant_name": "like"
    }

    start = (page - 1) * page_size

    apply_pagination = not any(
        filters.get(f) for f in ["mobile_number", "name", "email_id", "applicant_name"]
    )

    query = (
        frappe.qb.from_(Hoarding)
        .select(
            Hoarding.name,
            Hoarding.ulb,
            Hoarding.applicant_name,
            Hoarding.mobile_number,
            Hoarding.workflow_state,
            Hoarding.creation
        )
        .where(
            Hoarding.workflow_state.isin(
                ["Inspection Done", "Approved by HOD"]
            )
        )
    )

    for field, mode in searchable_fields.items():
        value = filters.get(field)
        if value:
            column = getattr(Hoarding, field)
            if mode == "like":
                query = query.where(column.like(f"%{value}%"))
            else:
                query = query.where(column == value)

    if apply_pagination:
        query = query.offset(start).limit(page_size)

    results = query.run(as_dict=True)

    if not results:
        return {"results": [], "total_results": 0}

    for row in results:
        if row.get("creation"):
            row["creation"] = row["creation"].strftime("%d-%m-%Y")

    if apply_pagination:
        count_query = (
            frappe.qb.from_(Hoarding)
            .select(fn.Count(Hoarding.name))
            .where(
                Hoarding.workflow_state.isin(
                    ["Inspection Done", "Approved by HOD"]
                )
            )
        )

        for field, mode in searchable_fields.items():
            value = filters.get(field)
            if value:
                column = getattr(Hoarding, field)
                if mode == "like":
                    count_query = count_query.where(column.like(f"%{value}%"))
                else:
                    count_query = count_query.where(column == value)

        total_results = count_query.run()[0][0]
    else:
        total_results = len(results)

    return {
        "results": results,
        "total_results": min(total_results, 500)
    }




@frappe.whitelist()
def get_conpany_application_data(page=1, page_size=20, **filters):
    
    page = int(page)
    page_size = int(page_size)

    Company = DocType("Hoarding Company Registration")

    searchable_fields = {
        "select_ulb": "exact",
        "name": "exact",
        "property_agency_owner_name": "like"
    }

    start = (page - 1) * page_size

    apply_pagination = not any(
        filters.get(f) for f in ["mobile_number", "application_no", "email_id", "applicant_name"]
    )

    query = (
        frappe.qb.from_(Company)
        .select(
            Company.name,
            Company.select_ulb,
            Company.property_agency_owner_name,
            Company.workflow_state,
            Company.creation
        )
    )

    for field, mode in searchable_fields.items():
        value = None
        if field == "property_agency_owner_name" and filters.get("applicant_name"):
            value = filters.get("applicant_name")
        elif filters.get(field):
            value = filters.get(field)

        if value:
            column = getattr(Company, field)
            if mode == "like":
                query = query.where(column.like(f"%{value}%"))
            else:
                query = query.where(column == value)

    if apply_pagination:
        query = query.offset(start).limit(page_size)

    results = query.run(as_dict=True)

    if not results:
        return {"results": [], "total_results": 0}

    for row in results:
        if row.get("creation"):
            row["creation"] = row["creation"].strftime("%d-%m-%Y")

    if apply_pagination:
        count_query = frappe.qb.from_(Company).select(fn.Count(Company.name))

        for field, mode in searchable_fields.items():
            value = None
            if field == "property_agency_owner_name" and filters.get("applicant_name"):
                value = filters.get("applicant_name")
            elif filters.get(field):
                value = filters.get(field)

            if value:
                column = getattr(Company, field)
                if mode == "like":
                    count_query = count_query.where(column.like(f"%{value}%"))
                else:
                    count_query = count_query.where(column == value)

        total_results = count_query.run()[0][0]
    else:
        total_results = len(results)

    return {
        "results": results,
        "total_results": min(total_results, 500)
    }

    
    
@frappe.whitelist()
def get_combined_action_counts():
    result = {}
    roles = frappe.get_roles(frappe.session.user)
    merged_states = get_workflow_state(roles)
    if merged_states:
        counts = fetch_admin_combined_counts(merged_states)
        result = {state: counts.get(state, 0) for state in merged_states}
        # result["Rejected Applications"] = counts.get("Rejected Applications", 0)  
        # result["Total Application"] = counts.get("Total Application", 0)   
    return result 

@frappe.whitelist()
def get_combined_company_action_counts():
    result = {}
    roles = frappe.get_roles(frappe.session.user)
    # print("roles :",roles)
    merged_states = get_company_workflow_state(roles)
    if merged_states:
        counts = fetch_admin_company_combined_counts(merged_states)
        result = {state: counts.get(state, 0) for state in merged_states}
        # result["Rejected Applications"] = counts.get("Rejected Applications", 0)  
        # result["Total Application"] = counts.get("Total Application", 0)   
    return result 


def get_allowed_action_state(roles):
    allowed_state = frappe.get_all(
        "Workflow Transition",
        filters={
            "parent": "Application For Hoarding Registration",
            "allowed": ["in", roles]
        },
        fields=["state"]
    )
    
    return list({d["state"] for d in allowed_state}) 

def fetch_admin_combined_counts(states):
    """Fetch counts based on workflow state and total count of applications."""
    doc_types = [
        "Application For Hoarding Registration"
    ]
 
    admin_counts = {}
    total_count = 0  
    for doctype in doc_types:
        # Fetch counts grouped by workflow_state
        counts = frappe.get_list(
            doctype,
            filters={"workflow_state": ["in", states]},
            fields=["workflow_state", "count(name) as state_count"],
            group_by="workflow_state",
        )
        total_count += frappe.db.count(doctype)
        
        for row in counts:
            state = row["workflow_state"]
            admin_counts[state] = admin_counts.get(state, 0) + cint(row["state_count"])

    admin_counts["Rejected Applications"] = admin_counts.get("Rejected by HOD", 0)
    admin_counts["Total Application"] = total_count 
    return admin_counts


def fetch_admin_company_combined_counts(states):
    """Fetch counts based on workflow state and total count of applications."""
    doc_types = [
        "Hoarding Company Registration"
    ]
 
    admin_counts = {}
    total_count = 0  
    for doctype in doc_types:
        # Fetch counts grouped by workflow_state
        counts = frappe.get_list(
            doctype,
            filters={"workflow_state": ["in", states]},
            fields=["workflow_state", "count(name) as state_count"],
            group_by="workflow_state",
        )
        total_count += frappe.db.count(doctype)
        
        for row in counts:
            state = row["workflow_state"]
            admin_counts[state] = admin_counts.get(state, 0) + cint(row["state_count"])

    admin_counts["Rejected Applications"] = admin_counts.get("Rejected by HOD", 0)
    admin_counts["Total Application"] = total_count 
    return admin_counts

@frappe.whitelist()
def get_hoarding_license_action_items():
    roles = set(frappe.get_roles(frappe.session.user))
    role_state_map = {
        "Hoarding License Clerk": ["Pending", "Inspection Done"],
        "Hoarding License Inspector": ["Approved by Clerk"],
        "Hoarding License HOD": ["Payment Collected", "Payment Received"],
        "Citizen": ["Inspection Done"],
    }
    
    hoarding_license_condition = []

    if roles & {"Hoarding License Clerk", "Hoarding License Inspector", "Hoarding License HOD", "Citizen"}:
        # Build role-specific condition
        states = [
            state for role, role_states in role_state_map.items() 
            if role in roles for state in role_states
        ]
        hoarding_license_condition = [["workflow_state", "in", states]]
    else:
        # Admin or other roles see all states
        hoarding_license_condition = [["workflow_state", "in", sum(role_state_map.values(), [])]]

    def fetch_docs(doctype, conditions, fields):
        return frappe.get_list(
            doctype=doctype,
            filters=conditions,
            fields=fields,
            order_by="creation desc",
            limit=5
        )
    # Fetch both types of records
    hoarding_license_records = fetch_docs(
        "Application For Hoarding Registration",
        hoarding_license_condition,
        ["applicant_name", "name", "creation", "workflow_state"]
    )

    hoarding_company_license_records = fetch_docs(
        "Hoarding Company Registration",
        hoarding_license_condition,
        ["company_name", "name", "creation", "workflow_state"]
    )
    all_records = []
    
    for record in hoarding_license_records:
        all_records.append({
            **record,
            "applicant_type": "Hoarding Registration",
            "full_name": record['applicant_name'].strip() if record and record.get('applicant_name') else None,
            "url": f"/app/application-for-hoarding-registration/{record['name']}",
            "doctype": "Application For Hoarding Registration"
        })
    
    for record in hoarding_company_license_records:
        full_name_of_applicant = get_first_owner_details(record['name'])
        all_records.append({
            **record,
            "applicant_type": "Company Registration",
            "full_name": full_name_of_applicant.get("name") if full_name_of_applicant else None,
            "url": f"/app/hoarding-company-registration/{record['name']}",
            "doctype": "Hoarding Company Registration"
        })
    
    # Sort all records by creation date in descending order
    all_records.sort(key=lambda x: x.get('creation', ''), reverse=True)
    return all_records[:5]