import frappe

@frappe.whitelist()
def get_action_item(page=1, for_excel=False, filters=None):
    import frappe

    page = int(page)
    start = (page - 1) 

    filters = frappe.parse_json(filters) if filters else {}

    # Convert UI filters into Frappe filters (custom function)
    filter_conditions = get_filters(filters)

    # 🔹 Get current user roles
    user_roles = frappe.get_roles(frappe.session.user)

    # 🟩 CASE 1: Tree Cutting HOD → show only Payment Received applications
    # if "Tree Cutting HOD" in user_roles:
    #     filter_conditions["workflow_state"] = "Payment Received"

    # Default frappe query with pagination
    records = frappe.get_list(
        "Tree Cutting Application",
        filters=filter_conditions,
        fields=["*"],
        limit_start=start,
        order_by="modified desc"
    )

    total_results = frappe.db.count("Tree Cutting Application", filters=filter_conditions)

    return {
        "results": records or [],
        "total_results": total_results or [],
    }



def get_filters(filters):
    filter_conditions = {}

    # if filters is a list of dicts, convert to key:value
    if isinstance(filters, list):
        filters = {f.get("fieldname"): f.get("value") for f in filters if f.get("fieldname")}

    if isinstance(filters, dict):
        if filters.get("select_ulbcity"):
            filter_conditions["select_ulbcity"] = filters["select_ulbcity"]
        if filters.get("name"):
            filter_conditions["name"] = filters["name"]
        if filters.get("concatenation_name"):
            filter_conditions["concatenation_name"] = filters["concatenation_name"]
        if filters.get("mobile_number"):
            filter_conditions["mobile_number"] = filters["mobile_number"]

    return filter_conditions


@frappe.whitelist()
def fetch_and_set_attachment_data(config_list,application_id):
    demand = frappe.db.get_value("Tree Cutting Demand",{'application_id':application_id},['name'])
    if isinstance(config_list, str):
        config_list = frappe.parse_json(config_list)

    attachments = frappe.get_all(
        "Tree Cutting Document Template",
        filters={
            "parent": ["in", demand],
        },
        fields=[
            "attachment_type",
            "mandatory",
            "idx",
            "attachment_action"
        ],
        order_by="idx asc"
    )

    
    return attachments
