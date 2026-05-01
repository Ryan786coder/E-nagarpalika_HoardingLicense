import frappe
from frappe.utils import now
from frappe import _
import datetime
import json
from frappe.utils.file_manager import save_file

@frappe.whitelist()
def get_workflow_state(roles=None):
    allowed_state = frappe.get_all(
        "Workflow Document State",
        filters={
            "parent": "Application For Hoarding Registration",
            "allow_edit": ["in", roles]
        },
        pluck="state",
        order_by="idx asc"
    )
    return allowed_state

@frappe.whitelist()
def get_company_workflow_state(roles=None):
    allowed_state = frappe.get_all(
        "Workflow Document State",
        filters={
            "parent": "Hoarding-License",   # Workflow Name 
            "allow_edit": ["in", roles]
        },
        pluck="state",
        order_by="idx asc"
    )
    return allowed_state


@frappe.whitelist()
def get_action(doctype=None,docname=None):
    from frappe.model.workflow import get_transitions

    doc = frappe.get_doc(doctype, docname)
    transitions = get_transitions(doc)
    seen = set()
    actions = []
    for row in transitions:
        # actions.append(row.get("action"))
        action = row.get("action")
        if action and action not in seen:
            seen.add(action)
            actions.append(action)
    return actions

@frappe.whitelist()
def update_document_status(
    doctype=None,
    doc_name=None,
    action=None,
    attachments=None,
    remarks=None,
):
    from frappe.model.workflow import apply_workflow

    if not remarks:
        frappe.throw(_("Remarks required for updation"))

    doc = frappe.get_doc(doctype, doc_name)
    apply_workflow(doc, action)
    
        

    if attachments:
        doc.append(
            "table_kkmy",
            {
                "attachment": attachments,
                "remark": remarks,
                "user_id": frappe.session.user,
                "action_by" : frappe.db.get_value("User",frappe.session.user,"username") or "",
                "submittedcomment_datetime": now(),
                "status": doc.workflow_state,
                "updated_date": datetime.datetime.now()
            },
        )
    if not attachments:
        doc.append(
            "table_kkmy",
            {
                "attachment": None,
                "remark": remarks,
                "user_id": frappe.session.user,
                "action_by" : frappe.db.get_value("User",frappe.session.user,"username") or "",
                "submittedcomment_datetime": now(),
                "status": doc.workflow_state,
                "updated_date": datetime.datetime.now()
            },
        )

    doc.save()
    
    
    
