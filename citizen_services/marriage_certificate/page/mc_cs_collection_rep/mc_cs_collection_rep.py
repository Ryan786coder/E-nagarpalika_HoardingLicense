from __future__ import unicode_literals
import frappe
from frappe import _
from frappe.utils.pdf import get_pdf
from frappe.utils.jinja import render_template
from datetime import datetime, timedelta


@frappe.whitelist()
def get_collection_transactions(from_date, to_date, user=None, limit=20, offset=0):
    if not (from_date and to_date):
        frappe.throw(_("From Date and To Date are required"))

    from_date = datetime.strptime(from_date, "%Y-%m-%d")
    to_date = datetime.strptime(to_date, "%Y-%m-%d") + timedelta(days=1) - timedelta(seconds=1)

    filters = {
        'creation': ['between', [from_date, to_date]],
    }

    if user:
        filters['owner'] = user

    ulbs = frappe.get_all(
        "User Permission",
        filters={
            "user": frappe.session.user,
            "allow": "ULB"
        },
        pluck="for_value"
    )

    if ulbs:
        filters["ulb_city_code"] = ["in", ulbs]


    total_count = frappe.db.count("Marriage Certificate Collection", filters=filters)

    records = frappe.get_list(
        'Marriage Certificate Collection',
        filters=filters,
        fields=[
            'name', 'time(creation) as transaction_time', 'creation', 'owner', 'application_id',
            'payment_mode', 'total_amount', 'bride_first_name', 'bride_last_name', 'total_amount',
            'bride_mobile_no', 'groom_first_name', 'groom_last_name', 'groom_mobile_no', 'cheque_date',
            'cheque_number', 'cheque_drawer_name', 'cheque_bank_name', 'pos_reference_number', 'edc_bank_name',
            'bank_card_name', 'card_last_four_digits', 'epay_transaction_number', 'epay_bank_name', 'epay_bank_date',
            'organization_name', 'enp_payment_gateway', 'epay_mobile_number', 'remarks'
        ],
        order_by="creation ASC",
        limit=limit,
        start=offset
    )

    return {
        "total_count": total_count,
        "records": records
    }


@frappe.whitelist()
def download_pdf_files(user_id,transactions,type,from_date,to_date):
    report_pdf = generate_pdf(transactions,type,user_id,from_date,to_date)
    if report_pdf:
        filename = f"Collection_Report_{type}.pdf"
        frappe.local.response.filename = filename
        frappe.local.response.filecontent = report_pdf
        frappe.local.response.type = "download"
    else:
        frappe.throw(_("Could not generate PDF for the selected report type."))


def generate_pdf(transactions,type,user_id,from_date,to_date):
    from_date = datetime.strptime(from_date, "%Y-%m-%d").strftime("%d-%m-%Y")
    to_date = datetime.strptime(to_date, "%Y-%m-%d").strftime("%d-%m-%Y")
    ulbs = frappe.get_all(
        "User Permission",
        filters={
            "user": frappe.session.user,
            "allow": "ULB"
        },
        pluck="for_value"
    )

    ulb_city = ulbs[0] if ulbs and ulbs[0] else ""
    ulb_full_name = ""
    if ulb_city:
        ulb_full_name = frappe.db.get_value("ULB", ulb_city, "ulb_name")

    collection_report_html = render_template("citizen_services/templates/includes/marriage_pdf_templates/marriage_collection_report.html", {
        "user_id": user_id,
        "from_date": from_date,
        "to_date": to_date,
        "transactions": transactions,
        "type": type,
        "ulb_name": ulb_full_name,
    })

    if not collection_report_html:
        return False

    pdf = get_pdf(collection_report_html, {"orientation": "Landscape"})
    return pdf