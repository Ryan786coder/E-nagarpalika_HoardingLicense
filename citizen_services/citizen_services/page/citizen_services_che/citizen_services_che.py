import frappe

@frappe.whitelist()
def get_approval_data(filters, page, page_size):
    print(filters, page, page_size)
    page = int(page)
    page_size = int(page_size)
    start = (page - 1) * page_size

    applied_filters = frappe.parse_json(filters) if filters else {}
    applied_filters["status"] = "Pending"

    if not (applied_filters.get("ulb_city_code", False)):
        frappe.throw("Please Select ULB To continue")
    

    data = frappe.get_all(
        "Citizen services Cheque Log",
        filters=applied_filters,
        fields=["*"],
        start=start,
        page_length = page_size
    )
    return data

@frappe.whitelist()
def perform_approval_or_rejection(status, check_log_id, token_no, cheque_clear_date):
    print(status, check_log_id, cheque_clear_date, token_no)

    cheque_log = frappe.get_doc("Citizen services Cheque Log", check_log_id)
    cheque_log.status = status
    cheque_log.rejection_clearance_date = cheque_clear_date
    cheque_log.token_no_remark = token_no

    cheque_log.flags.ignore_permissions = True
    cheque_log.save()

    frappe.msgprint(f"Cheque {status} Sucessfully")

    return True