import frappe


def auto_reject_unpaid_applications(
    doctype: str,
    date_field: str = "service_required_date",
    approved_state: str = "Approved",
    rejected_state: str = "Rejected",

):
    today = frappe.utils.nowdate()

    frappe.db.sql(
        f"""
        UPDATE `tab{doctype}`
        SET workflow_state = %(rejected_state)s
        WHERE workflow_state = %(approved_state)s
          AND `{date_field}` < %(today)s
        """,
        {
            "today": today,
            "approved_state": approved_state,
            "rejected_state": rejected_state,
        },
    )

    frappe.db.commit()

    # Count how many were rejected (version-safe)
    rejected_count = frappe.db.sql(
        f"""
        SELECT COUNT(*)
        FROM `tab{doctype}`
        WHERE workflow_state = %s
          AND `{date_field}` < %s
        """,
        (rejected_state, today),
    )[0][0]

    frappe.logger().info(
        f"[AUTO-REJECT] {doctype}: {rejected_count} records rejected"
    )

    return rejected_count
