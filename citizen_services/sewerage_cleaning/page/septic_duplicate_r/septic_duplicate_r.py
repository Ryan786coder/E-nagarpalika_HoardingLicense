import frappe
from frappe.utils.pdf import get_pdf
from frappe.utils.jinja import render_template

@frappe.whitelist()
def download_duplicate_receipt(name):
    doc = frappe.get_doc("Services On Request Collection", name)
    user_fullname = frappe.get_value("User", frappe.session.user, "full_name") or frappe.session.user
    
    html = frappe.render_template(
        "citizen_services/templates/duplicate_receipt/duplicate_receipt.html",
        {
            "doc": doc,
            "user_fullname": user_fullname
        }
    )
    pdf_data = get_pdf(html)

    frappe.local.response.filename = f"Receipt-{name}.pdf"
    frappe.local.response.filecontent = pdf_data
    frappe.local.response.type = "download"


@frappe.whitelist()
def download_Hindi_duplicate_receipt(name):
    doc = frappe.get_doc("Services On Request Collection", name)
    user_fullname = frappe.get_value("User", frappe.session.user, "full_name") or frappe.session.user
    
    html = frappe.render_template(
        "citizen_services/templates/duplicate_receipt/duplicate_receipt_hindi.html",
        {
            "doc": doc,
            "user_fullname": user_fullname
        }
    )
    pdf_data = get_pdf(html)

    frappe.local.response.filename = f"Receipt-{name}.pdf"
    frappe.local.response.filecontent = pdf_data
    frappe.local.response.type = "download"
