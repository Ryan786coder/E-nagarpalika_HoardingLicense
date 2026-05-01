import os
import frappe
from pathlib import Path

@frappe.whitelist()
def download_certificate(reg_id):
    file_path = frappe.db.get_value(
        "Movie Shooting Permission",
        reg_id,
        "file"
    )

    site_path = frappe.get_site_path()

    path_obj = None

    if file_path:
        path_obj = Path(site_path) / file_path.lstrip("/")
        if path_obj.exists():
            return _send_file(path_obj)

    frappe.throw("File not found on server.")


def _send_file(path_obj):
    with open(path_obj, "rb") as f:
        file_data = f.read()

    frappe.local.response.filename = path_obj.name
    frappe.local.response.filecontent = file_data
    frappe.local.response.type = "download"
    return