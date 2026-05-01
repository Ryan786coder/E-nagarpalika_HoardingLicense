from datetime import datetime
import json
import frappe
from frappe.model.document import _
from frappe.utils.pdf import get_pdf
from frappe.utils.jinja import render_template



@frappe.whitelist()
def application_count(page=1, page_size=20, for_excel=False,filters=None):

    page = int(page)
    page_size = int(page_size)
    start = (page - 1) * page_size

    filters = frappe.parse_json(filters) if filters else {}

    conditions = []
    values = {}

    # ================== ULB Filter ==================
    if filters.get("select_ulbcity"):
        conditions.append("rca.select_ulbcity = %(ulb)s")
        values["ulb"] = filters.get("select_ulbcity")

    # ================== ULB TYPE Filter ==================
    if filters.get("ulb_type"):
        conditions.append("u.ulb_type = %(ulb_type)s")
        values["ulb_type"] = filters.get("ulb_type")

    if filters.get("division"):
        conditions.append("u.division = %(division)s")
        values["division"] = filters.get("division")

    # ================== Fiscal Year Filter ==================
    if filters.get("fiscal_year"):
        fy = frappe.db.get_value(
            "Fiscal Year",
            filters.get("fiscal_year"),
            ["year_start_date", "year_end_date"],
            as_dict=True
        )

        if fy:
            conditions.append(
                f"rca.posting_date BETWEEN '{fy.year_start_date}' AND '{fy.year_end_date}'"
            )
            # values["start_date"] = fy.year_start_date
            # values["end_date"] = fy.year_end_date

    # ================== WHERE Clause ==================
    where_clause = ""
    if conditions:
        where_clause = "WHERE " + " AND ".join(conditions)

    # ================== MAIN QUERY ==================
    workflow_counts = frappe.db.sql(f"""
        SELECT
            u.name AS ulb,
            u.ulb_name,
            u.ulb_type,
            u.district,
            u.division,

            SUM(CASE WHEN rca.workflow_state = 'Pending' THEN 1 ELSE 0 END) AS pending,
            SUM(CASE WHEN rca.workflow_state = 'Payment Success' THEN 1 ELSE 0 END) AS payment_success,
            SUM(CASE WHEN rca.workflow_state = 'Approved by Clerk' THEN 1 ELSE 0 END) AS approved_by_clerk,
            SUM(CASE WHEN rca.workflow_state = 'Returned by Clerk' THEN 1 ELSE 0 END) AS returned_by_clerk,
            SUM(CASE WHEN rca.workflow_state = 'Site Inspected' THEN 1 ELSE 0 END) AS site_inspected,
            SUM(CASE WHEN rca.workflow_state = 'Reinspected' THEN 1 ELSE 0 END) AS reinspected,
            SUM(CASE WHEN rca.workflow_state = 'Resubmitted' THEN 1 ELSE 0 END) AS resubmitted,
            SUM(CASE WHEN rca.workflow_state = 'Approved by HOD' THEN 1 ELSE 0 END) AS approved_by_hod,
            SUM(CASE WHEN rca.workflow_state = 'Rejected by HOD' THEN 1 ELSE 0 END) AS rejected_by_hod,
            SUM(CASE WHEN rca.workflow_state = 'Payment Pending' THEN 1 ELSE 0 END) AS payment_pending,
            SUM(CASE WHEN rca.workflow_state = 'Payment Received' THEN 1 ELSE 0 END) AS payment_received,
            SUM(CASE WHEN rca.workflow_state = 'Final Inspected' THEN 1 ELSE 0 END) AS final_inspected,
            SUM(CASE WHEN rca.workflow_state = 'Completed' THEN 1 ELSE 0 END) AS completed,

            COUNT(rca.name) AS total

        FROM `tabULB` u
        LEFT JOIN `tabRoad Cutting Application` rca
            ON u.name = rca.select_ulbcity

        {where_clause}

        GROUP BY u.name
        ORDER BY u.name
        
    """, values, as_dict=True)
    
    return {
        "results": workflow_counts or [],
        "total_results": len(workflow_counts or [])
    }


def get_filters(filters):
    filter_conditions = {}

    if isinstance(filters, list):
        filters = {
            f.get("fieldname"): f.get("value")
            for f in filters if f.get("fieldname")
        }

    if isinstance(filters, dict):

        if filters.get("select_ulbcity"):
            filter_conditions["select_ulbcity"] = filters["select_ulbcity"]

        if filters.get("division"):
            filter_conditions["division"] = filters["division"]


    return filter_conditions


@frappe.whitelist()
def download_pdf_files(results=None, report_type=None, ulb_type=None, ulb=None, fiscal_year=None, division=None):

	# Convert results if coming as JSON string
	if isinstance(results, str):
		results = json.loads(results)

	if not results:
		frappe.throw(_("No data available to generate PDF."))

	pdf_content = generate_pdf(
		results=results,
		report_type=report_type,
		ulb_type=ulb_type,
		ulb=ulb,
		fiscal_year=fiscal_year,
        division=division
	)

	if not pdf_content:
		frappe.throw(_("Could not generate PDF."))

	filename = f"Road Application_Count_Report_{report_type or 'Report'}.pdf"

	frappe.local.response.filename = filename
	frappe.local.response.filecontent = pdf_content
	frappe.local.response.type = "download"
      

def generate_pdf(results, report_type=None, ulb_type=None, ulb=None, fiscal_year=None, division=None):

	html = render_template(
		"citizen_services/templates/includes/road_cutting_pdf_templates/rc_application_count_report.html",
		{
			"ulb_type": ulb_type,
			"ulb": ulb,
			"fiscal_year": fiscal_year,
            "division": division,
			"results": results,
			"report_type": report_type
		}
	)

	if not html:
		return None

	pdf = get_pdf(
		html,
		{
			"orientation": "Landscape"
		}
	)

	return pdf