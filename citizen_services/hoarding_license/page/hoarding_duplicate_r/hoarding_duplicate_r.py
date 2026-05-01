import frappe
from frappe import _
from frappe.utils.pdf import get_pdf
from datetime import datetime
from frappe import render_template
import io
import zipfile

@frappe.whitelist()
def search_applications_non_company(page=1, page_size=20,**kwargs):
    page = int(page)
    page_size = int(page_size)
    start = (page - 1) * page_size
    limit_page_length = page_size
    if isinstance(kwargs, dict):
        filters = frappe._dict(kwargs)

    if not filters.get("ulb"):
        frappe.throw(_("Please select a ULB before searching."))
    if not filters.get("category"):
        frappe.throw(_("Please select a Category before searching."))
    if not filters.get("year"):
        frappe.throw(_("Please select a Assessment Year before searching."))
    if not filters.get('month'):
        frappe.throw(_("Please select a Month before searching."))

    search_filters = []

    if filters.get("ulb"):
        search_filters.append(["ulb", "=", filters["ulb"]])
    if filters.get("registration"):
        search_filters.append(["registration_number", "=", filters["registration"]])
    if filters.get("receipt_number"):
        search_filters.append(["name", "=", filters["receipt_number"]])
    if filters.get("mobile_number"):
        search_filters.append(["mobile_number", "=", filters["mobile_number"]])
        

    if filters.get('category') == 'Hoarding License Registration':
        if filters.get("application_number"):
            search_filters.append(["application_no", "=", filters["application_number"]])
        search_filters.append(["is_non_company", "=", 1])
    else:
        if filters.get("application_number"):
            search_filters.append(["company_application_number", "=", filters["application_number"]])
        search_filters.append(["is_non_company", "=", 0])
    if filters.get("year"):
        fiscal_year_doc = frappe.get_doc("Fiscal Year", filters["year"])
        search_filters.append(["creation", "between", [fiscal_year_doc.year_start_date, fiscal_year_doc.year_end_date]])

    search_filters.append(["payment_status", "=", "Completed"])
    # search_filters.append(["is_non_company", "=", 1])
    if filters.get('category') == 'Hoarding License Registration':
        
        results = frappe.get_list(
            "Hoarding Cash Desk",
            filters=search_filters,
            fields=[
                "name as receipt_number",
                "application_no as application_number",
                "registration_number as registration_number",
                "applicant_name as applicant_name",
                "mobile_number",
                "total_payable",
                "creation",
            ],
            order_by="creation DESC",
            as_list=False,
            limit_start=start,
            limit_page_length=limit_page_length
        )
    else:
        results = frappe.get_list(
            "Hoarding Cash Desk",
            filters=search_filters,
            fields=[
                "name as receipt_number",
                "company_application_number as application_number",
                "registration_number as registration_number",
                "applicant_name as applicant_name",
                "mobile_number",
                "total_payable",
                "creation",
            ],
            order_by="creation DESC",
            as_list=False,
            limit_start=start,
            limit_page_length=limit_page_length
        )

    if not results:
        return {"results": [], "total_results": 0}

    if filters.get("month"):
        month_filter = int(filters["month"])
        results = [r for r in results if r.get("creation") and r["creation"].month == month_filter]
        
    for r in results:
        if isinstance(r["creation"], datetime):
            r["creation"] = r["creation"].strftime("%d-%m-%Y")

    total_results = frappe.db.count("Hoarding Cash Desk", filters=search_filters)

    return {
        "results": results,
        "total_results": min(total_results, 500)
    }
    
    

@frappe.whitelist()
def duplicate_receipt_pdf(document_ids, receipt_type, office_copy=False):
	
	if len(document_ids) == 1:
		doc_id = document_ids[0]
		doc = frappe.get_doc(receipt_type, doc_id)
		html = render_template("citizen_services/hoarding_license/doctype/hoarding_cash_desk/hoarding_non_company_payment_receipt.html", {"doc": doc, "office_copy": office_copy})
		pdf_content = get_pdf(html)

		if not pdf_content:
			frappe.throw(_("PDF Not Generated for document ID: {0}".format(doc_id)))

		filename = f"{receipt_type.lower().replace(' ', '_')}_receipt_{doc_id}.pdf"
		frappe.local.response.filename = filename
		frappe.local.response.filecontent = pdf_content
		frappe.local.response.type = "download"
		frappe.local.response.content_type = 'application/pdf'
		return

	zip_buffer = io.BytesIO()
	with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zf:
		for document_id in document_ids:
			try:
				doc = frappe.get_doc(receipt_type, document_id)
				html = render_template("citizen_services/hoarding_license/doctype/hoarding_cash_desk/hoarding_non_company_payment_receipt.html", {"doc": doc, "office_copy": office_copy})
				pdf_content = get_pdf(html)

				if pdf_content:
					zf.writestr(f"{receipt_type.lower().replace(' ', '_')}_receipt_{document_id}.pdf", pdf_content)
				else:
					frappe.log_error(f"Failed to generate PDF for document ID: {document_id}")

			except frappe.DoesNotExistError:
				frappe.log_error(f"Document with ID {document_id} not found")

	zip_buffer.seek(0)

	frappe.local.response.filename = f"{receipt_type.lower().replace(' ', '_')}_receipts.zip"
	frappe.local.response.filecontent = zip_buffer.getvalue()
	frappe.local.response.type = "download"
	frappe.local.response.content_type = 'application/zip'
