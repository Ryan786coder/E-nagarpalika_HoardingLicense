import frappe

@frappe.whitelist()
def fv_get_all_action():
    try:
        user = frappe.session.user
        doctype_name = "Funeral Van"
        ulb_list = frappe.get_all("User Permission",filters={"user": user,"allow": "ULB"},pluck="for_value")

        if not ulb_list:
            return {"success": True, "data": []}

        applications = frappe.get_all(doctype_name,filters={"ulb_city_code": ["in", ulb_list]},
            fields=["*"],
            order_by="modified desc",
            limit=10
        )

        result = []
        for app in applications:
            full_name = " ".join(
                filter(None, [app.first_name, app.middle_name, app.last_name])
            )

            result.append({
                "name": app.name,
                "full_name": full_name.strip(),
                "mobile_number": app.mobile_number,
                "city": app.ulb_city_code,
                "address": app.address,
                "service_date": app.service_required_date,
                "application_date": app.creation,
                "workflow_state": app.workflow_state
            })

        return {"success": True, "data": result}

    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Error in fv_get_all_action")
        frappe.throw(f"Error fetching data: {str(e)}")
