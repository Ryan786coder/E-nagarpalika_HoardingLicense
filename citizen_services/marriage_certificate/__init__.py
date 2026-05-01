import os
from pathlib import Path
import frappe

@frappe.whitelist()
def search_download_certificate(reg_id):

    if not reg_id:
        frappe.throw("reg_id is required")

    site_path = Path(frappe.get_site_path())

    workflow_state = frappe.db.get_value(
        "Marriage Certificate Registration",
        reg_id,
        "workflow_state"
    )

    field_name = "updated_file" if workflow_state == "Updated" else "file"

    db_path = frappe.db.get_value(
        "Marriage Certificate Registration",
        reg_id,
        field_name
    )

    if db_path:
        full_path = site_path / db_path.lstrip("/")

        if full_path.exists():
            return _send_file(full_path)

        frappe.throw(f"File path in DB is invalid: {db_path}")
    
    site_path = Path(frappe.get_site_path())

    search_folder = site_path / "private/files/citizen_services/marriage_certificate"

    if not search_folder.exists():
        frappe.throw("Certificate folder missing on server.")

    for fname in os.listdir(search_folder):
        if reg_id in fname:
            path_obj = search_folder / fname

            if path_obj.exists():
                return _send_file(path_obj)

    frappe.throw(f"No certificate found for {reg_id}")


def _send_file(path_obj: Path):
    with open(path_obj, "rb") as f:
        file_data = f.read()

    frappe.local.response.filename = path_obj.name
    frappe.local.response.filecontent = file_data
    frappe.local.response.type = "download"