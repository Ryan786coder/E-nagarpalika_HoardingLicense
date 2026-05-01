# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from citizen_services.hoarding_license.utils.common import hoarding_log_error
from frappe.model.mapper import get_mapped_doc
from frappe.utils import flt, cint
import os
from pathlib import Path


class HoardingLegacyCertificateTool(Document):
	@frappe.whitelist()
	def create_certificate_path(self):
		try:
			if self.category == "Hoarding License Registration":
				frappe.enqueue(
					self.create_certificate_non_company_job,
					queue="long",      
					timeout=30000       
				)
				return True
			elif self.category == "Hoarding Company":
				frappe.enqueue(
					self.create_certificate_company_job,
					queue="long",      
					timeout=30000        
				)
				return True
		except Exception as e:
			hoarding_log_error("create_certificate_path", frappe.get_traceback())
			return False


	def create_certificate_non_company_job(self):
		try:
			license_masters = frappe.get_all(
				'Hoarding Non Company License Master',
				filters={'is_legacy': 1},
				fields=['name']
			)

			site_path = frappe.get_site_path()
			search_folder = Path(site_path) / "private/files/citizen_services/hoarding_certificate"

			if not search_folder.exists():
				frappe.throw("Search folder missing on server.")

			updated = 0

			for lic in license_masters:
				doc = frappe.get_doc(
					"Hoarding Non Company License Master",
					lic['name']
				)

				
				if doc.esigned_certificate_url:
					path_obj = Path(site_path) / doc.esigned_certificate_url.lstrip("/")
					if path_obj.exists():
						doc.is_approved = 1
						doc.save(ignore_permissions=True)
						updated += 1
						continue

				
				for file in os.listdir(search_folder):
					if lic['name'] in file:
						relative_path = f"/private/files/citizen_services/hoarding_certificate/{file}"
						doc.esigned_certificate_url = relative_path
						doc.is_approved = 1
						doc.save(ignore_permissions=True)
						updated += 1
						break  

			frappe.db.commit()
			frappe.logger().info(f"{updated} hoarding certificates updated.")

		except Exception:
			hoarding_log_error(
				"create_certificate_non_company_job",
				frappe.get_traceback()
			)

   
   
	def create_certificate_company_job(self):
		try:
			co_license_masters = frappe.get_all(
				'Hoarding License Master',
				filters={'is_legacy': 1},
				fields=['name']
			)

			site_path = frappe.get_site_path()
			search_folder = Path(site_path) / "private/files/citizen_services/hoarding_certificate"

			if not search_folder.exists():
				frappe.throw("Search folder missing on server.")

			updated = 0

			for lic in co_license_masters:
				doc = frappe.get_doc(
					"Hoarding License Master",
					lic['name']
				)

				
				if doc.certificate_url:
					path_obj = Path(site_path) / doc.certificate_url.lstrip("/")
					if path_obj.exists():
						doc.save(ignore_permissions=True)
						updated += 1
						continue

				
				for file in os.listdir(search_folder):
					if lic['name'] in file:
						relative_path = f"/private/files/citizen_services/hoarding_certificate/{file}"
						doc.certificate_url = relative_path
						doc.save(ignore_permissions=True)
						updated += 1
						break  

			frappe.db.commit()
			frappe.logger().info(f"{updated} hoarding certificates updated.")

		except Exception:
			hoarding_log_error(
				"create_certificate_company_job",
				frappe.get_traceback()
			)
   
	



def _send_file(path_obj):
	with open(path_obj, "rb") as f:
		file_data = f.read()

	frappe.local.response.filename = path_obj.name
	frappe.local.response.filecontent = file_data
	frappe.local.response.type = "download"
	return