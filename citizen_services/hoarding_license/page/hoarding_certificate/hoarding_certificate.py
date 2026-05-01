import frappe
from frappe import _
from frappe.utils.pdf import get_pdf
from frappe import render_template
import io
import zipfile
from trade_license.utils.common import get_logo
import base64
from frappe.utils.file_manager import save_file
import qrcode
import base64
from io import BytesIO
from datetime import datetime, date
import os
from pathlib import Path
from frappe.utils import today, now_datetime, nowdate, add_years



@frappe.whitelist()
def search_applications(**kwargs):
	if isinstance(kwargs, dict):
		kwargs = frappe._dict(kwargs)

	if not kwargs.get("ulb"):
		frappe.throw(_("ULB is required for search application"))

	doctype_mapping = {
		"Hoarding License Registration": get_non_company_data
	}

	func = doctype_mapping.get(kwargs.get("category"))
	if func:
		return func(**kwargs)
	else:
		frappe.throw(_("Please select <b>Category</b> before search"))
  
  
def get_non_company_data(**filters):
    hoarding_fields = ["ulb"]
    search_filters = []

    for field in hoarding_fields:
        if filters.get(field):
            search_filters.append([field, "=", filters[field]])
    if filters.get("registration_id"):
        search_filters.append(["name", "=", filters["registration_id"]])

    if filters.get("application_no"):
        search_filters.append(["application_number", "=", filters["application_no"]])
        
    if filters.get("mobile_number"):
        search_filters.append(["mobile_number", "=", filters["mobile_number"]])


    search_filters.append(["is_approved", "=", 1])
    
    results = frappe.get_list(
        "Hoarding Non Company License Master",
        filters=search_filters,
        fields=[
            "name as registration_id",
            "application_number as application_number",
            "applicant_name",
            "mobile_number",
            "email_id",
            "connection_date"
        ],
        order_by="creation DESC",
        as_list=False
    )


    return results

@frappe.whitelist()
def download_custom_pdf(document_ids, certificate_type, office_copy=False):
    if isinstance(document_ids, str):
        document_ids = frappe.parse_json(document_ids)
        
    
    certificate_mapping = {
        "Hoarding License Registration": {
            "doctype": "Hoarding Non Company License Master",
            "template": "citizen_services/hoarding_license/page/hoarding_certificate/non_company_certificate.html",
        },
    }

    if certificate_type not in certificate_mapping:
        frappe.throw(_("Invalid Certificate Type: {0}".format(certificate_type)))

    doctype = certificate_mapping[certificate_type]["doctype"]
    template_path = certificate_mapping[certificate_type]["template"]
    

    if len(document_ids) == 1:
        doc_id = document_ids[0]
        doc = frappe.get_doc(doctype, doc_id)
        
        pgea_map = {}
        for row in doc.get("table_pgea"):
            key = (row.typology, row.type_of_omd)
            pgea_map[key] = row.license_fee

        # Update table_vnyc rows
        for row in doc.get("table_vnyc"):
            key = (row.typology, row.hoarding_type)

            # Update license fee if match found
            if key in pgea_map:
                row.license_fee = pgea_map[key]

            # Calculate total_amount = license_fee + processing_fee
            row.total_amount = (row.license_fee or 0) + (row.processing_fees or 0)
                
        child_table_data = doc.table_vnyc or []
        logo_url = get_logo(doc.ulb)
        citizen_url = frappe.db.get_value("Website Settings", "Website Settings","custom_enp_citizen_url")
        qr_code_image = generate_qr_code(doc.name, citizen_url)
        ulb = frappe.get_doc("ULB", doc.ulb)
        year = get_active_license_year(doc.name) or get_fiscal_year_format()
        html = render_template(template_path, {"doc": doc,"transactions": child_table_data, "year": year ,"ulb_name": ulb.ulb_name,"office_copy": office_copy, "logo_photo":logo_url, "qr_code": qr_code_image})
        pdf_options = {
            "page-size": "A4",
            "margin-top": "10mm",
            "margin-bottom": "10mm",
            "margin-left": "10mm",
            "margin-right": "10mm",
            "encoding": "UTF-8",
            "no-outline": None,
        }

        pdf_content = get_pdf(html, options=pdf_options)


        if not pdf_content:
            frappe.throw(_("PDF Not Generated for document ID: {0}".format(doc_id)))

        filename = f"{certificate_type.lower().replace(' ', '_')}_receipt_{doc_id}.pdf"
        frappe.local.response.filename = filename
        frappe.local.response.filecontent = pdf_content
        frappe.local.response.type = "download"
        frappe.local.response.content_type = 'application/pdf'
        return

    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zf:
        for document_id in document_ids:
            try:
                doc = frappe.get_doc(doctype, document_id)
                
                pgea_map = {}
                for row in doc.get("table_pgea"):
                    key = (row.typology, row.type_of_omd)
                    pgea_map[key] = row.license_fee

                # Update table_vnyc rows
                for row in doc.get("table_vnyc"):
                    key = (row.typology, row.hoarding_type)

                    # Update license fee if match found
                    if key in pgea_map:
                        row.license_fee = pgea_map[key]

                    # Calculate total_amount = license_fee + processing_fee
                    row.total_amount = (row.license_fee or 0) + (row.processing_fees or 0)
            
                child_table_data = doc.table_vnyc or []
                logo_url = get_logo(doc.ulb)
                citizen_url = frappe.db.get_value("Website Settings", "Website Settings","custom_enp_citizen_url")
                qr_code_image = generate_qr_code(document_id, citizen_url)
                ulb = frappe.get_doc("ULB", doc.ulb)
                doc = frappe.get_doc("Hoarding Non Company License Master", doc_id)
                year = get_active_license_year(doc.name) or get_fiscal_year_format()
                html = render_template(template_path, {"doc": doc,"transactions": child_table_data,"year": year,"ulb_name": ulb.ulb_name, "office_copy": office_copy, "logo_photo":logo_url, "qr_code": qr_code_image})
                pdf_options = {
                    "page-size": "A4",
                    "margin-top": "10mm",
                    "margin-bottom": "10mm",
                    "margin-left": "10mm",
                    "margin-right": "10mm",
                    "encoding": "UTF-8",
                    "no-outline": None,
                }

                pdf_content = get_pdf(html, options=pdf_options)

                if pdf_content:
                    zf.writestr(f"{certificate_type.lower().replace(' ', '_')}_receipt_{document_id}.pdf", pdf_content)
                else:
                    frappe.log_error(f"Failed to generate PDF for document ID: {document_id}")

            except frappe.DoesNotExistError:
                frappe.log_error(f"Document with ID {document_id} not found")

    zip_buffer.seek(0)

    frappe.local.response.filename = f"{certificate_type.lower().replace(' ', '_')}_certificates.zip"
    frappe.local.response.filecontent = zip_buffer.getvalue()
    frappe.local.response.type = "download"
    frappe.local.response.content_type = 'application/zip'



def get_active_license_year(doc_name):
    today = date.today()
    
    license_details = frappe.get_all(
        "License Certificate Details", 
        filters={
            "parent": doc_name,       
            "certificate_status": "Active",
            "issue_date": ["<=", today],
            "end_date": [">=", today]
        },
        fields=["certificate_year"]
    )

    # If multiple records match, return the latest or first
    if license_details:
        return license_details[0].get("certificate_year")
    
    return None


@frappe.whitelist()
def get_esigned_certificate_url(name):
    license_details = frappe.get_all(
        "License Certificate Details",
        filters={
            "parent": name,
            "certificate_status": "Active"
        },
        fields=["name"]
    )

    if not license_details:
        frappe.throw(f"No active License Certificate Details found for {name}")

    # Loop through active child records and update
    for detail in license_details:
        child_doc = frappe.get_doc("License Certificate Details", detail.name)
        if child_doc.digital_signature == 1:
            return {"url": child_doc.certificate_with_signature}
        else:
            frappe.msgprint("Digital signature not available for this document.")
            return {"url": None}

            
@frappe.whitelist()
def test_get_esigned_certificate_url(name):
    doc = frappe.get_doc("Hoarding Non Company License Master", name)
    if doc.digital_signature == 1:
        return {"url": doc.esigned_certificate_url}
    else:
        frappe.msgprint("Digital signature not available for this document.")
        return {"url": None}

@frappe.whitelist()
def get_certificate_url(name):
    doc = frappe.get_doc("Hoarding Non Company License Master", name)
    if doc.esigned_certificate_url:
        return {"url": doc.esigned_certificate_url}
    else:
        #frappe.msgprint("Certificate not generated for this document.")
        return {"url": None}

@frappe.whitelist()
def save_esigned_certificate(docname, pdf_base64, filename, cashdesk_id, receipt_no):
    """
    Save the generated PDF in the Hoarding Non Company License Master doc.
    """
    if not docname or not pdf_base64:
        frappe.throw("Missing required arguments")

    pdf_bytes = base64.b64decode(pdf_base64)
    
    file_doc = save_file(
        filename,
        pdf_bytes,
        "Hoarding Non Company License Master",
        docname,
        is_private=1,
    )
    #certificate year range 3 years
    current_year = now_datetime().year
    future_year = current_year + 3

    doc = frappe.get_doc("Hoarding Non Company License Master", docname)
    doc.esigned_certificate_url = file_doc.file_url
    row = doc.append("table_wsxu", {})
    row.certificate_with_signature = file_doc.file_url
    row.dispatch_no = generate_dispatch_no(doc.ulb)
    row.certificate_year = f"{current_year}-{str(future_year)[-2:]}"
    row.signed_by = frappe.session.user
    row.ulb = doc.ulb
    row.certificate_status = "Active"
    row.issue_date = nowdate()
    row.end_date = add_years(nowdate(), 3)
    row.cashdesk_id = cashdesk_id
    row.receipt_no = receipt_no
    doc.save(ignore_permissions=True)
    frappe.db.commit()

    return {"success": True, "file_url": file_doc.file_url}





def generate_dispatch_no(ulb):
    date_str = today()
    date_obj = datetime.strptime(date_str, "%Y-%m-%d").date()  # convert to date

    year = date_obj.year
    month = date_obj.month

    latest_dispatch = frappe.get_all(
        "License Certificate Details",
        filters={
            "dispatch_no": ["like", f"{ulb}-{month}-{year}-%"]
        },
        fields=["dispatch_no"],
        order_by="creation DESC",
        limit_page_length=1
    )

    if latest_dispatch:
        last_dispatch_no = latest_dispatch[0]["dispatch_no"]
        last_sequence = int(last_dispatch_no.split("-")[-1])
        new_sequence = last_sequence + 1
    else:
        new_sequence = 1

    formatted_seq = f"{new_sequence:08d}"
    dispatch_no = f"{ulb}-{month}-{year}-{formatted_seq}"

    # ensure uniqueness
    while frappe.db.exists("License Certificate Details", {"dispatch_no": dispatch_no}):
        new_sequence += 1
        formatted_seq = f"{new_sequence:08d}"
        dispatch_no = f"{ulb}-{month}-{year}-{formatted_seq}"

    return dispatch_no



def generate_qr_code(app_no, base_url):
    citizen_url = f"{base_url}/hoardingqr?application_no={app_no}" 
    qr = qrcode.QRCode(version=1, box_size=10, border=4)
    qr.add_data(citizen_url)
    qr.make(fit=True)
    img = qr.make_image(fill='black', back_color='white')
    buffer = BytesIO()
    img.save(buffer, format="PNG")
    img_str = base64.b64encode(buffer.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{img_str}"




def get_fiscal_year_format():
    today = frappe.utils.nowdate()
    current_date = datetime.strptime(today, "%Y-%m-%d")
    
    year = current_date.year
    month = current_date.month

    # Fiscal year starts in April
    if month < 4:
        start_year = year - 1
    else:
        start_year = year

    end_year = start_year + 1

    # Format like 2024-25
    fiscal_year = f"{start_year}-{end_year}"
    return fiscal_year



@frappe.whitelist()
def search_download_certificate(reg_id):
    try:
        file_path = frappe.db.get_value(
            "Hoarding Non Company License Master",
            reg_id,
            "esigned_certificate_url"
        )

        site_path = frappe.get_site_path()

        path_obj = None

        
        if file_path:
            path_obj = Path(site_path) / file_path.lstrip("/")
            if path_obj.exists():
                return _send_file(path_obj)

        search_folder = Path(site_path) / "private/files/citizen_services/hoarding_certificate"

        if not search_folder.exists():
            frappe.throw("Search folder missing on server.")

        for file in os.listdir(search_folder):
            if reg_id in file:
                path_obj = search_folder / file
                return _send_file(path_obj)
            else:
                frappe.throw("File not found: {}".format(file))
            
    except frappe.ValidationError as e:
        frappe.msgprint(str(e))

    
   

def _send_file(path_obj):
    with open(path_obj, "rb") as f:
        file_data = f.read()

    frappe.local.response.filename = path_obj.name
    frappe.local.response.filecontent = file_data
    frappe.local.response.type = "download"
    return


#auto update expiration status for certificates
def update_expired_certificates():
    frappe.db.sql("""
        UPDATE `tabLicense Certificate Details`
        SET certificate_status = 'Expired',deleted = 1,
            modified = NOW()
        WHERE end_date = %s
    """, today())

    frappe.db.commit()