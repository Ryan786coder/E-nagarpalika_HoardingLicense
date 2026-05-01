import io
import frappe
from openpyxl import Workbook
from frappe.utils import formatdate
from frappe.utils.pdf import get_pdf
from frappe.utils.jinja import render_template

@frappe.whitelist()
def get_payment_details(user_id, from_date, to_date, service_name=None):
    try:
        records = frappe.get_all(
            "Services On Request Collection",
            filters={
                "owner": user_id,
                "creation": ["between", [from_date, to_date]],
                "service_name": service_name
            },
            fields=[
                "name",
                "application_id",
                "total_amount",
                "payment_mode",
                "mobile_number",
                "applicant_name",
                "creation",
                # fields for Cheque
                "cheque_number",
                "cheque_drawer_name",
                "cheque_bank_name",
                # fields for POS
                "pos_reference_number",
                "edc_bank_name",
                "bank_card_name",
                "card_last_four_digits",
                # fields for UPI
                "epay_transaction_number",
                "epay_bank_name",
                "enp_payment_gateway",
                "epay_mobile_number"
            ],
            order_by="creation desc"
        )

        result = []
        for r in records:
            result.append({
                # Common fields
                "transaction_id": r.name,
                "application_no": r.application_id,
                "amount": r.total_amount,
                "transaction_type": r.payment_mode,
                "mobile": r.mobile_number,
                "applicant_name": r.applicant_name,
                "transaction_date": formatdate(r.creation, "dd/MM/yy"),

                # Cheque-specific
                "cheque_number": getattr(r, "cheque_number", ""),
                "cheque_drawer_name": getattr(r, "cheque_drawer_name", ""),
                "cheque_bank_name": getattr(r, "cheque_bank_name", ""),

                # POS-specific
                "pos_reference_number": getattr(r, "pos_reference_number", ""),
                "edc_bank_name": getattr(r, "edc_bank_name", ""),
                "bank_card_name": getattr(r, "bank_card_name", ""),
                "card_last_four_digits": getattr(r, "card_last_four_digits", ""),

                # UPI-specific
                "epay_transaction_number": getattr(r, "epay_transaction_number", ""),
                "epay_bank_name": getattr(r, "epay_bank_name", ""),
                "enp_payment_gateway": getattr(r, "enp_payment_gateway", ""),
                "epay_mobile_number": getattr(r, "epay_mobile_number", "")
            })

        return result

    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "get_payment_details error")
        return []


@frappe.whitelist()
def download_payment_pdf(user_id, from_date, to_date, service_name, transaction_type):
    """
    Generate PDF for given payment mode (Cash, Cheque, POS, UPI)
    """
    data = frappe.get_all(
        "Services On Request Collection",
        filters={
            "owner": user_id,
            "creation": ["between", [from_date, to_date]],
            "service_name": service_name,
            "payment_mode": transaction_type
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
        frappe.throw("No records found for {0}".format(transaction_type))

    # Grouping for template
    transactions_by_mode = {transaction_type: data}

    html = render_template(
        "citizen_services/templates/includes/payment_collection_report.html",
        {
            "transactions_by_mode": transactions_by_mode,
            "transactions": data,  
            "from_date": from_date,
            "to_date": to_date,
            "user_id": user_id,
            "service_name": service_name
        }
    )
    
    # Generate PDF
    pdf = get_pdf(html)

    frappe.local.response.filename = f"{transaction_type}_Collection_Report.pdf"
    frappe.local.response.filecontent = pdf
    frappe.local.response.type = "download"




@frappe.whitelist()
def download_payment_excel(user_id, from_date, to_date, service_name, transaction_type):
    data = frappe.get_all(
        "Services On Request Collection",
        filters={
            "owner": user_id,
            "creation": ["between", [from_date, to_date]],
            "service_name": service_name,
            "payment_mode": transaction_type
        },
        fields="*",
        order_by="creation desc"
    )

    if not data:
        frappe.throw(f"No records found for {transaction_type}")

    # Define workbook
    wb = Workbook()
    ws = wb.active
    ws.title = f"{transaction_type} Transactions"

    # Columns based on payment mode
    column_config = {
        "Cash": ["S.No", "Applicant Name", "Transaction ID", "Transaction Date", "Application No.", "Mobile No.", "Amount"],
        "Cheque": ["S.No", "Application No.", "Transaction Date", "Cheque Number", "Cheque Drawer Name", "Cheque Bank Name", "Mobile No.", "Amount"],
        "POS": ["S.No", "Application No.", "Transaction Date", "POS Reference Number", "EDC Bank Name", "Card Last Four Digits", "Applicant Name", "Mobile No.", "Amount"],
        "UPI": ["S.No", "Application No.", "Transaction Date", "Epay Transaction Number", "Epay Bank Name", "ENP Payment Gateway", "Epay Mobile Number", "Amount"]
    }

    headers = column_config.get(transaction_type, [])
    ws.append(headers)

    # Fill rows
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

    # Save workbook to memory buffer
    output = io.BytesIO()
    wb.save(output)

    # Return as Frappe response
    filename = f"{transaction_type}_Collection_Report.xlsx"
    frappe.response['filename'] = filename
    frappe.response['filecontent'] = output.getvalue()
    frappe.response['type'] = 'binary'
