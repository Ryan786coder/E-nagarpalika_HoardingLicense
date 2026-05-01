import frappe

@frappe.whitelist()
def cheque_data( page_size,page=1, filters=None):
    page = int(page)
    page_size = int(page_size)
    start = (page - 1) * page_size

    filters = frappe.parse_json(filters) if filters else {}
    # Convert filters
    filter_conditions = get_filters(filters) or {}

    # Always fetch ALL applications in Payment Pending state
    applications = frappe.get_all(
        "Tree Cutting Application",
        filters={"workflow_state": "Payment Pending"},
        pluck="name"
    )

    if not applications:
        return []

    # Build base filters
    base_filters = {
        "cheque": 1,
        "application_id": ["in", applications]
    }

    # Merge user filters
    base_filters.update(filter_conditions)


    data = frappe.get_list(
        "Tree Cutting Cash Desk",
        filters=base_filters,
        fields=["*"],
        limit_start=start,
        limit_page_length=page_size,
        order_by="modified desc",
    )

    return data




def get_filters(filters):
    filter_conditions = {}

    # if filters is a list of dicts, convert to key:value
    if isinstance(filters, list):
        filters = {f.get("fieldname"): f.get("value") for f in filters if f.get("fieldname")}

    if isinstance(filters, dict):
        if filters.get("select_ulbcity"):
            filter_conditions["select_ulbcity"] = filters["select_ulbcity"]
        if filters.get("cheque_number"):
            filter_conditions["cheque_number"] = filters["cheque_number"]
        if filters.get("application_id"):
            filter_conditions["application_id"] = filters["application_id"]
        if filters.get("name"):
            filter_conditions["name"] = filters["name"]

    return filter_conditions