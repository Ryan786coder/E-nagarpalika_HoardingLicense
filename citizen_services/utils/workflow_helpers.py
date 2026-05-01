import frappe

def add_workflow_action(reference_doctype, reference_name, workflow_state,
                        completed_by, completed_by_role, ts=None):
    """
    Insert a Workflow Action row for a document.
    - reference_doctype: e.g. "Application for Citizen Grievance"
    - reference_name: the docname (e.g. "CG-25-0000000018")
    - workflow_state: the state name (e.g. "Closed")
    - completed_by: user id/email who performed the action
    - completed_by_role: role name string (e.g. "Grievance CMO")
    - ts: optional datetime to set modified time
    """
    wa = frappe.get_doc({
        "doctype": "Workflow Action",
        "reference_doctype": reference_doctype,
        "reference_name": reference_name,
        "workflow_state": workflow_state,
        "status": "Completed",
        "completed_by": completed_by,
        "completed_by_role": completed_by_role,
        "owner": completed_by
    })
    wa.insert(ignore_permissions=True)

    if ts:
        frappe.db.set_value("Workflow Action", wa.name, "modified", ts)
        frappe.db.set_value("Workflow Action", wa.name, "modified_by", completed_by)

    frappe.db.commit()
    return wa.name
