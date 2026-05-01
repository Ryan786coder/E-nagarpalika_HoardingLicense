import os
import frappe
from pathlib import Path
 
@frappe.whitelist()
def search_download_certificate(reg_id):
    file_path = frappe.db.get_value(
        "Tree Cutting Application",
        reg_id,
        "file"
    )
 
    site_path = frappe.get_site_path()
 
    path_obj = None
 
    if file_path:
        path_obj = Path(site_path) / file_path.lstrip("/")
        if path_obj.exists():
            return _send_file(path_obj)
 
    search_folder = Path(site_path) / "private/files/citizen_services/tree_cutting"
 
    if not search_folder.exists():
        frappe.throw("Search folder missing on server.")
 
    for file in os.listdir(search_folder):
        if reg_id in file:
            path_obj = search_folder / file
            return _send_file(path_obj)
 
    frappe.throw("File not found on server.")
 
 
def _send_file(path_obj):
    with open(path_obj, "rb") as f:
        file_data = f.read()
 
    frappe.local.response.filename = path_obj.name
    frappe.local.response.filecontent = file_data
    frappe.local.response.type = "download"
    return
 
 
    
    
 