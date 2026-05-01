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
        frappe.log_error(f"{e}")
        return {
            "status": "error",
            "message": "An error occurred while fetching pending applications.",
            "error_details": str(e)
        }


def pending_docs(page=1, page_size=20, export_to_excel=False, **filters):
    """
    Get pending movie applications.
    Filters by creation date range and excludes 'Generate Certificate' workflow states.
    """
    try:
        page = int(page)
        page_size = int(page_size)

        fields = [
            "name",
            "workflow_state",
            "ulb_city_code",
            "applicant_name",
            "applicant_last_name",
            "applicant_first_name",
            "project_name",
            "production_house_name",
            "sub_service",
            "creation"
        ]

        filter_conditions = {
            'docstatus': 0
        }

        for field in fields:
            if filters.get(field):
                filter_conditions[field] = filters.get(field)

        all_results = frappe.get_list(
            "Movie Shooting Permission",
            fields=fields,
            filters=filter_conditions,
            order_by="modified desc"
        )

        start = (page - 1) * page_size
        results = all_results[start:start + page_size]

        return {
            "results": results,
            "total_results": len(all_results)
        }

    except Exception as e:
        frappe.log_error(title="movie action items", message=f"{e}")
