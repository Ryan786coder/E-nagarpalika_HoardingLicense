import frappe
from frappe.utils.pdf import get_pdf
from frappe.utils.jinja import render_template

@frappe.whitelist()
def download_duplicate_receipt(name, citizen=False):
    doc = frappe.get_doc("Services On Request Cash Desk", name)
    user_fullname = frappe.get_value("User", frappe.session.user, "full_name") or frappe.session.user

    base_url = frappe.utils.get_url()
    logo_url = frappe.db.get_value("Website Settings", "Website Settings", "app_logo")
    logo_photo = f"{base_url}/{logo_url}"

    service_name = doc.service_name

    receipt_template = "citizen_services/templates/duplicate_receipt/duplicate_receipt.html"

    date_of_creation = format_to_ddmmyyyy(doc.creation)
    date_of_application = format_to_ddmmyyyy(doc.application_datetime)

    # Handle service required dates safely
    service_required_date = ""
    from_date = doc.get("service_required_date")

    if from_date:
        service_required_date = format_to_ddmmyyyy(from_date)

    if citizen:
        receipt_template = "citizen_services/templates/duplicate_receipt/citizen_duplicate_receipt.html"

    html = frappe.render_template(
        receipt_template,
        {
            "doc": doc,
            "logo_photo": logo_photo,
            "date_of_creation": date_of_creation,
            "date_of_application": date_of_application,
            "user_fullname": user_fullname,
            "service_name": service_name,
            "service_date" : service_required_date
        }
    )
    pdf_data = get_pdf(html)

    frappe.local.response.filename = f"Receipt-{name}.pdf"
    frappe.local.response.filecontent = pdf_data
    frappe.local.response.type = "download"


@frappe.whitelist()
def download_Hindi_duplicate_receipt(name, citizen=False):
    # use same doctype as English version unless you really need another one
    doc = frappe.get_doc("Services On Request Cash Desk", name)
    user_fullname = frappe.get_value("User", frappe.session.user, "full_name") or frappe.session.user

    base_url = frappe.utils.get_url()
    logo_url = frappe.db.get_value("Website Settings", "Website Settings", "app_logo")
    logo_photo = f"{base_url}/{logo_url}"

    service_name = doc.service_name

    receipt_template = "citizen_services/templates/duplicate_receipt/duplicate_receipt_hindi.html"

    date_of_creation = format_to_ddmmyyyy(doc.creation)
    date_of_application = format_to_ddmmyyyy(doc.application_datetime)

    # Handle service required dates safely
    service_required_date = ""
    from_date = doc.get("service_required_date")

    if from_date:
        service_required_date = format_to_ddmmyyyy(from_date)

    if citizen:
        receipt_template = "citizen_services/templates/duplicate_receipt/citizen_duplicate_receipt.html"

    html = frappe.render_template(
        receipt_template,
        {
            "doc": doc,
            "logo_photo": logo_photo,
            "user_fullname": user_fullname,
            "service_name": service_name,
            "date_of_creation": date_of_creation,
            "date_of_application": date_of_application,
            "service_date" : service_required_date
        }
    )

    pdf_data = get_pdf(html)

    frappe.local.response.filename = f"Receipt-{name}-Hindi.pdf"
    frappe.local.response.filecontent = pdf_data
    frappe.local.response.type = "download"



from datetime import datetime

def format_to_ddmmyyyy(value):
    """
    Convert any datetime or date string into 'dd-mm-yyyy' format.
    Handles both datetime objects and string inputs gracefully.
    """
    if not value:
        return ""

    if isinstance(value, datetime):
        return value.strftime("%d-%m-%Y")

    if isinstance(value, str):
        possible_formats = [
            "%d / %m / %Y  %I:%M:%S %p",
            "%Y-%m-%d %H:%M:%S",
            "%Y-%m-%d",
            "%d-%m-%Y %H:%M:%S",
            "%d-%m-%Y",
            "%m/%d/%Y",
        ]
        for fmt in possible_formats:
            try:
                dt = datetime.strptime(value.strip(), fmt)
                return dt.strftime("%d-%m-%Y")
            except ValueError:
                continue

    return str(value)

