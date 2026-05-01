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

	# total count (for frontend pagination controls)
	total_count = frappe.db.count("Movie Shooting Collection", filters=filters)

	# paginated records
	records = frappe.get_list(
		'Movie Shooting Collection',
		filters=filters,
		fields=[
			'name', 'time(creation) as transaction_time', 'creation', 'owner', 'application_id',
			'payment_mode', 'total_amount', 'sub_service', 'production_house_name', 'total_amount',
			'production_registration_no',"poc_mobile_no", 'cheque_date',
			'cheque_number', 'project_type', 'cheque_bank_name', 'pos_reference_number', 'edc_bank_name',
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
	collection_report_html = render_template("citizen_services/templates/includes/movie_pdf_templates/movie_shooting_collection_report.html", {
		"user_id": user_id,
		"from_date": from_date,
		"to_date": to_date,
		"transactions": transactions,
		"type": type
	})

	if not collection_report_html:
		return False

	pdf = get_pdf(collection_report_html, {"orientation": "Landscape"})
	return pdf