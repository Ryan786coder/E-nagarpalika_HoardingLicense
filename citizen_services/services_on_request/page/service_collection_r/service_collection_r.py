import io
import frappe
from openpyxl import Workbook
from frappe.utils import formatdate
from frappe.utils.pdf import get_pdf
from frappe.utils.jinja import render_template


def get_permitted_ulb(user):
    """
    Returns a list of ULBs the current user has permission to access.
    """
    permitted = frappe.get_all(
        "User Permission",
        filters={"user": user, "allow": "ULB"},
        fields=["for_value"]
    )
    return [p["for_value"] for p in permitted]

@frappe.whitelist()
def get_payment_details(user_id, from_date, to_date, service_name):
    try:
        permitted_ulbs = get_permitted_ulb(user_id)

        if not permitted_ulbs:
            return []  # user has no ULB access

        records = frappe.get_all(
            "Services On Request Collection",
            filters={
                "creation": ["between", [from_date, to_date]],
                "service_name": service_name,
                "ulb_city_code": ["in", permitted_ulbs]
            },
            fields=[
                "name",
                "application_id",
                "total_amount",
                "payment_mode",
                "mobile_number",
                "applicant_name",
                "creation",
                "cheque_number",
                "cheque_drawer_name",
                "cheque_bank_name",
                "pos_reference_number",
                "edc_bank_name",
                "bank_card_name",
                "card_last_four_digits",
                "epay_transaction_number",
                "epay_bank_name",
                "enp_payment_gateway",
                "epay_mobile_number",
                "ulb_city_code"
            ],
            order_by="creation desc"
        )

        result = []
        for r in records:
            result.append({
                "transaction_id": r.get("name"),
                "application_no": r.application_id,
                "amount": r.total_amount,
                "transaction_type": r.payment_mode,
                "mobile": r.mobile_number,
                "applicant_name": r.applicant_name,
                "transaction_date": formatdate(r.creation, "dd/MM/yy"),

                # Cheque
                "cheque_number": r.get("cheque_number", ""),
                "cheque_drawer_name": r.get("cheque_drawer_name", ""),
                "cheque_bank_name": r.get("cheque_bank_name", ""),

                # POS
                "pos_reference_number": r.get("pos_reference_number", ""),
                "edc_bank_name": r.get("edc_bank_name", ""),
                "bank_card_name": r.get("bank_card_name", ""),
                "card_last_four_digits": r.get("card_last_four_digits", ""),

                # UPI
                "epay_transaction_number": r.get("epay_transaction_number", ""),
                "epay_bank_name": r.get("epay_bank_name", ""),
                "enp_payment_gateway": r.get("enp_payment_gateway", ""),
                "epay_mobile_number": r.get("epay_mobile_number", "")
            })

        return result

    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "get_payment_details error")
        return []


@frappe.whitelist()
def download_payment_pdf(user_id, from_date, to_date, service_name, transaction_type):
    permitted_ulbs = get_permitted_ulb(user_id)

    if not permitted_ulbs:
        frappe.respond_as_web_page(
            title="No Records Found",
            html="<div style='text-align:center; margin-top:50px;'><h3>No ULB permissions assigned.</h3></div>"
        )
        return

    data = frappe.get_all(
        "Services On Request Collection",
        filters={
            "creation": ["between", [from_date, to_date]],
            "service_name": service_name,
            "payment_mode": transaction_type,
            "ulb_city_code": ["in", permitted_ulbs]
        },
        fields=[
            "name as transaction_id",
            "application_id as application_no",
            "applicant_name",
            "mobile_number as mobile",
            "creation as transaction_date",
            "total_amount as amount",
            "cheque_number",
            "cheque_drawer_name",
            "cheque_bank_name",
            "pos_reference_number",
            "edc_bank_name",
            "bank_card_name",
            "card_last_four_digits",
            "epay_transaction_number",
            "epay_bank_name",
            "enp_payment_gateway",
            "epay_mobile_number",
            "ulb_city_code"
        ],
        order_by="creation desc"
    )

    if not data:
        frappe.respond_as_web_page(
            title="No Records Found",
            html=f"<div style='text-align:center; margin-top:50px;'><h3>No records found for {transaction_type}</h3></div>"
        )
        return

    html = render_template(
        "citizen_services/templates/includes/payment_collection_report.html",
        {
            "transactions_by_mode": {transaction_type: data},
            "transactions": data,
            "from_date": from_date,
            "to_date": to_date,
            "user_id": user_id,
            "service_name": service_name
        }
    )

    pdf = get_pdf(html, options={"enable-local-file-access": None, "quiet": ""})

    frappe.local.response.filename = f"{transaction_type}_Collection_Report.pdf"
    frappe.local.response.filecontent = pdf
    frappe.local.response.type = "download"


@frappe.whitelist()
def download_payment_excel(user_id, from_date, to_date, service_name, transaction_type):
    permitted_ulbs = get_permitted_ulb(user_id)

    if not permitted_ulbs:
        frappe.respond_as_web_page(
            title="No Records Found",
            html="<div style='text-align:center; margin-top:50px;'><h3>No ULB permissions assigned.</h3></div>"
        )
        return

    data = frappe.get_all(
        "Services On Request Collection",
        filters={
            "creation": ["between", [from_date, to_date]],
            "service_name": service_name,
            "payment_mode": transaction_type,
            "ulb_city_code": ["in", permitted_ulbs]
        },
        fields="*",
        order_by="creation desc"
    )

    if not data:
        frappe.respond_as_web_page(
            title="No Records Found",
            html=f"<div style='text-align:center; margin-top:50px;'><h3>No records found for {transaction_type}</h3></div>"
        )
        return

    wb = Workbook()
    ws = wb.active
    ws.title = f"{transaction_type} Transactions"

    column_config = {
        "Cash": ["S.No", "Applicant Name", "Transaction ID", "Transaction Date", "Application No.", "Mobile No.", "Amount"],
        "Cheque": ["S.No", "Application No.", "Transaction Date", "Cheque Number", "Cheque Drawer Name", "Cheque Bank Name", "Mobile No.", "Amount"],
        "POS": ["S.No", "Application No.", "Transaction Date", "POS Reference Number", "EDC Bank Name", "Card Last Four Digits", "Applicant Name", "Mobile No.", "Amount"],
        "UPI": ["S.No", "Application No.", "Transaction Date", "Epay Transaction Number", "Epay Bank Name", "ENP Payment Gateway", "Epay Mobile Number", "Amount"]
    }

    ws.append(column_config.get(transaction_type, []))

    for idx, row in enumerate(data, start=1):
        if transaction_type == "Cash":
            ws.append([idx, row.applicant_name, row.name, formatdate(row.creation, "dd-MM-yyyy"),
                       row.application_id, row.mobile_number, row.total_amount])
        elif transaction_type == "Cheque":
            ws.append([idx, row.application_id, formatdate(row.creation, "dd-MM-yyyy"),
                       row.cheque_number, row.cheque_drawer_name, row.cheque_bank_name,
                       row.mobile_number, row.total_amount])
        elif transaction_type == "POS":
            ws.append([idx, row.application_id, formatdate(row.creation, "dd-MM-yyyy"),
                       row.pos_reference_number, row.edc_bank_name, row.card_last_four_digits,
                       row.applicant_name, row.mobile_number, row.total_amount])
        elif transaction_type == "UPI":
            ws.append([idx, row.application_id, formatdate(row.creation, "dd-MM-yyyy"),
                       row.epay_transaction_number, row.epay_bank_name, row.enp_payment_gateway,
                       row.epay_mobile_number, row.total_amount])

    output = io.BytesIO()
    wb.save(output)

    frappe.response['filename'] = f"{transaction_type}_Collection_Report.xlsx"
    frappe.response['filecontent'] = output.getvalue()
    frappe.response['type'] = 'binary'
