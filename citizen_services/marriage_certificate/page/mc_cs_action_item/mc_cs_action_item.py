import json

import frappe
from frappe import _
from frappe.utils import today
import openpyxl
from io import BytesIO

@frappe.whitelist()
def search_pending_applications(page=1, page_size=20, export_to_excel=False, **kwargs):
    try:
        if isinstance(kwargs, dict):
            kwargs = frappe._dict(kwargs)

        if export_to_excel:
            pending_docs(page=page, page_size=page_size, export_to_excel=True, **kwargs)
            return 

        return pending_docs(page=page, page_size=page_size, **kwargs)

    except Exception as e:
        # fire_noc_log_error (
        #     message=frappe.get_traceback(),
        #     title="Error in search_pending_applications"
        # )
        return {
            "status": "error",
            "message": "An error occurred while fetching pending applications.",
            "error_details": str(e)
        }
 
 
def pending_docs(page=1, page_size=20, export_to_excel=False, **filters):
    """
    Get pending property register applications.
    Filters by creation date range and excludes 'Generate Certificate' workflow states.
    """
    try:
        page = int(page)
        page_size = int(page_size)

        fields = [
            "name",
            "workflow_state",
            "ulb_city_code",
            "date_of_marriage",
            "bride_mobile_no",
            "groom_mobile_no",
            "bride_first_name",
            "bride_last_name",
            "groom_first_name",
            "groom_last_name",
            "bride_samagra",
            "groom_samagra",
            "creation"
        ]

        ulbs = frappe.get_all(
            "User Permission",
            filters={
                "user": frappe.session.user,
                "allow": "ULB"
            },
            pluck="for_value"
        )

        filter_conditions = {
            "docstatus": 0
        }

        if ulbs:
            filter_conditions["ulb_city_code"] = ["in", ulbs]


        for field in fields:
            if filters.get(field):
                filter_conditions[field] = filters.get(field)

        for key, value in filters.items():
            if isinstance(value, str):
                try:
                    parsed = json.loads(value)
                    if isinstance(parsed, list):
                        value = parsed
                except Exception:
                    pass

            if key != "cmd":
                filter_conditions[key] = value


        start = (page - 1) * page_size

        results = frappe.get_list(
            "Marriage Certificate Registration",
            fields=fields,
            filters=filter_conditions,
            order_by="modified desc",
            limit_start=start,
            limit_page_length=page_size
        )

        for row in results:
            if row.get("creation"):
                row["creation"] = frappe.utils.formatdate(row["creation"], "dd-MM-yyyy")

        total_results = frappe.db.count(
            "Marriage Certificate Registration",
            filters=filter_conditions
        )

        return {
            "results": results,
            "total_results": total_results
        }

    except Exception as e:
        frappe.throw(f"Error due to: {str(e)}")

def generate_excel_report(report_type,report_data):
    """
    Generate an Excel report for applicants and trigger file download.
    """
   
    if not report_data:
        raise ValueError(frappe._("No data available for report generation"))
 
    workbook = openpyxl.Workbook()
    sheet = workbook.active
    sheet.title = f"{report_type.capitalize()} Report"
    headers = {
        "Pending Applicants": [
            "Application Number","Category","Type of Certificate", "Applicant's Full Name", "Applicant's Address",
            "Mobile Numnber","Application Status", "Application Date",
        ]
    }
    sheet.append(headers[report_type])
 
    for row in report_data:
        application_date = row.get("application_date")
        formatted_date = (
            application_date.strftime("%d-%m-%Y")
            if application_date else ""
        )

        sheet.append([
            row.get("noc_no"),
            row.get("act_of_noc"),
            row.get("noc_type"),
            row.get("applicant_fullname"),
            row.get("applicant_address"),
            row.get("mobile_no"),
            row.get("status"),
            formatted_date
        ])
 
    excel_file = BytesIO()
    workbook.save(excel_file)
    excel_file.seek(0)
 
    frappe.local.response.filename = f"{report_type}_report.xlsx"
    frappe.local.response.filecontent = excel_file.read()
    frappe.local.response.type = "binary"
    frappe.local.response["Content-Disposition"] = f"attachment; filename={frappe.local.response.filename}"
    frappe.local.response.mime_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    frappe.local.response.type = "download"
    return