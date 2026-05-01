import frappe
from frappe import _
from frappe.utils.pdf import get_pdf
from datetime import datetime
from collections import defaultdict
import openpyxl
from io import BytesIO
from trade_license.utils.common import get_logo
from frappe.utils.jinja import render_template
from decimal import Decimal, ROUND_HALF_UP
from frappe.utils import (
    now_datetime,
    format_datetime
)

@frappe.whitelist()
def get_transactions(page=1, page_size=20, for_pdf=False, for_excel=False, **filters):
    if not filters.get('ulb'):
        frappe.throw(_("Please select ULB before proceeding"))

    if not (filters.get('from_date') and filters.get('to_date')):
        frappe.throw(_("Please fill the required fields before proceeding"))
    if not (filters.get('category')):
        frappe.throw(_("Please select Category before proceeding"))

    credit_filter = {
    "deleted": 0,
    "reverse": 0,
    "ulb": filters["ulb"]}
    is_non_company=1
    if filters.get('category') == 'Hoarding License Registration':
        credit_filter['is_non_company'] = 1
    else:
        credit_filter['is_non_company'] = 0
        is_non_company=0
    page, page_size = int(page), int(page_size)

    start = 0 if (for_pdf or for_excel) else (page - 1) * page_size
    limit_page_length = None if (for_pdf or for_excel) else page_size

    if filters.get("from_date") and filters.get("to_date"):
        credit_filter["posting_date"] = ["between", [filters["from_date"], filters["to_date"] + " 23:59:59.999999"]]
    if filters.get("user_id"):
        credit_filter["owner"] = filters['user_id']
    


    ulb_names_map = {ulb.name: ulb.ulb_name for ulb in frappe.get_all("ULB", fields=["name", "ulb_name"])}
    user_full_name_map = {user.email: user.full_name for user in frappe.get_all("User", fields=["email", "full_name"])}
   
    
    records=[]
   
    total_amt=0
    
    total_by_mode = {
        "Cash": {
            "amount": 0
        },
        "Cheque": {
            "amount": 0
        },
        "POS": {
            "amount": 0
        },
        "NetBanking": {
            "amount": 0
        },
        "Katta": {
            "amount": 0
        }
    }
    credit_records = frappe.get_list('Hoarding Collection', filters=credit_filter,
                                     fields=[
				'ulb','name','application_number as application_no','registration_number','posting_date as creation','amount',
                'remark as remarks','owner as created_by','reference_doctype','reference_id', 'payment_mode','collection_status',
                'applicant_name','mobile_number'
				],
                order_by="posting_date desc",
                limit_start=start if not (for_pdf or for_excel) else 0,
                limit_page_length=limit_page_length if not (for_pdf or for_excel) else None)
    
    for credit_data in credit_records:
        
                payment_mode = credit_data.get('payment_mode')
                
                mode_key_map = {
                    "Cash": "Cash",
                    "Cheque": "Cheque",
                    "POS": "POS",
                    "NetBanking": "NetBanking"
                }
                mode_key = mode_key_map.get(payment_mode)
                if mode_key:
                    total_by_mode[mode_key]["amount"] += credit_data.get('amount')
                total_amt+=credit_data['amount']
                credit_data['tax_amount'] = credit_data.get('amount')
                credit_data['ulb_name'] = ulb_names_map.get(credit_data['ulb'], credit_data['ulb'])
                credit_data['owner'] = user_full_name_map.get(credit_data['created_by'], credit_data['created_by'])  # Assign User Full Name
                credit_data['consumer_name']=credit_data['applicant_name']
                credit_data['mobile_number']=credit_data['mobile_number']
                creation_date = credit_data.get('creation')
                if creation_date:
                    if isinstance(creation_date, str):
                        try:
                            creation_date = datetime.strptime(creation_date, "%Y-%m-%d")  
                        except ValueError:
                            pass  
                    credit_data['creation'] = creation_date.strftime("%d-%m-%Y")
                credit_data['collection_type']=credit_data['payment_mode']
                credit_data['payment_status']=credit_data['collection_status']
                records.append(credit_data)
     

    total_results = min(
            len(credit_records),
            500
        )    
    
    return {
        "results": records,
        "total_by_mode": total_by_mode,
        "total_results": total_results
    }
    
    
@frappe.whitelist()
def download_pdf_files(user_id,transactions,type,from_date,to_date, total_sum, ulb, amount_total_by_mode,is_non_company):
    report_pdf = generate_pdf(transactions,type,user_id,from_date,to_date, total_sum,ulb, amount_total_by_mode,is_non_company)
    if report_pdf:
        filename = f"Collection_Report_{ulb}_{type}.pdf"
        frappe.local.response.filename = filename
        frappe.local.response.filecontent = report_pdf
        frappe.local.response.type = "download"
    else:
        frappe.throw(frappe._("Could not generate PDF for the selected report type."))


def generate_pdf(transactions,type,user_id,from_date,to_date,total_sum,ulb, amount_total_by_mode,is_non_company):
    # rounded_total_sum = Decimal(total_sum).quantize(Decimal('1'), rounding=ROUND_HALF_UP)
    collection_for="Hoarding Charges"
    if is_non_company == 0:
        collection_for="Hoarding Company Charges"
    timestamp = format_datetime(now_datetime(), "dd-MM-yyyy HH:mm:ss")  
    from_date = datetime.strptime(from_date, "%Y-%m-%d").strftime("%d-%m-%Y")
    to_date = datetime.strptime(to_date, "%Y-%m-%d").strftime("%d-%m-%Y")
    ulb_name = frappe.db.get_value("ULB",ulb,'ulb_name')

    logo_url = get_logo(ulb)
    collection_report_html = render_template("citizen_services/hoarding_license/templates/hoarding_non_company_collection_mis.html", {
        "user_id": frappe.db.get_value("User", user_id, "username") if user_id else "None",
        "user_name": frappe.db.get_value("User", user_id, "full_name") if user_id else "None",
        "from_date": from_date,
        "to_date": to_date,
        "transactions": transactions,
        # "total_sum":rounded_total_sum,
        "type": type,
        "ulb" : f'{ulb}:{ulb_name}',
        "Current_time":timestamp,
        "total_amt":amount_total_by_mode[type],
        "logo_url":logo_url or "",
        "collection_for":collection_for
    })

    if not collection_report_html:
        return False
    pdf = get_pdf(collection_report_html, {"orientation": "Landscape"})
    return pdf


    
