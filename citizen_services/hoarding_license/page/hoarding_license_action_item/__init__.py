import frappe

@frappe.whitelist()
def get_action_item(page=1, page_size=20, for_excel=False, filters=None):
    page = int(page)
    page_size = int(page_size)
    start = (page - 1) * page_size
    limit_page_length = page_size

    filters = frappe.parse_json(filters) if filters else {}

    # Convert UI filters into Frappe filters
    filter_conditions = get_filters(filters)

    # Default frappe query with pagination
    records = frappe.get_list(
        "Hoarding Company Registration",
        filters=filter_conditions,
        fields=['*'],
        limit_start=start,
        limit_page_length=limit_page_length,
    )
    total_results = frappe.db.count("Hoarding Company Registration", filters=filter_conditions)

    return {
        "results": records or [],  # ensure list
        "total_results": total_results,
    }


def get_filters(filters):
    filter_conditions = {}

    # if filters is a list of dicts, convert to key:value
    if isinstance(filters, list):
        filters = {f.get("fieldname"): f.get("value") for f in filters if f.get("fieldname")}

    if isinstance(filters, dict):
        if filters.get("select_ulb"):
            filter_conditions["select_ulb"] = filters["select_ulb"]
        if filters.get("name"):
            filter_conditions["name"] = filters["name"]
        if filters.get("workflow_state"):
            filter_conditions["workflow_state"] = filters["workflow_state"]
        if filters.get("property_agency_owner_name"):
            # Partial match for user-friendly search
            filter_conditions["property_agency_owner_name"] = ["like", f"%{filters['property_agency_owner_name']}%"]

    return filter_conditions

@frappe.whitelist()
def get_action_item_non_company(page=1, page_size=20, for_excel=False, filters=None):
    page = int(page)
    page_size = int(page_size)
    start = (page - 1) * page_size
    limit_page_length = page_size

    filters = frappe.parse_json(filters) if filters else {}

    # Convert UI filters into Frappe filters
    filter_conditions = get_filters_non_company(filters)

    # Default frappe query with pagination
    records = frappe.get_list(
        "Application For Hoarding Registration",
        filters=filter_conditions,
        fields=['*'],
        limit_start=start,
        limit_page_length=limit_page_length,
    )
    total_results = frappe.db.count("Application For Hoarding Registration", filters=filter_conditions)

    return {
        "results": records or [],  # ensure list
        "total_results": total_results,
    }


def get_filters_non_company(filters):
    filter_conditions = {}

    # if filters is a list of dicts, convert to key:value
    if isinstance(filters, list):
        filters = {f.get("fieldname"): f.get("value") for f in filters if f.get("fieldname")}

    if isinstance(filters, dict):
        if filters.get("select_ulb"):
            filter_conditions["ulb"] = filters["select_ulb"]
        if filters.get("name"):
            filter_conditions["name"] = filters["name"]    
        if filters.get("workflow_state"):
            filter_conditions["workflow_state"] = filters["workflow_state"]
        if filters.get("property_agency_owner_name"):
            # Partial match for user-friendly search
            filter_conditions["applicant_name"] = ["like", f"%{filters['property_agency_owner_name']}%"]

    return filter_conditions