# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from citizen_services.hoarding_license.utils.common import hoarding_log_error
from frappe.model.mapper import get_mapped_doc


class HoardingLegacyDataDeveloperTool(Document):
	@frappe.whitelist()
	def create_application(self):
		try:
			if self.category == "Hoarding License Registration":
				frappe.enqueue(
					self.create_application_for_non_company_job,
					queue="long",      # optional
					timeout=30000        # optional
				)
				return True
			elif self.category == "Hoarding Company":
				frappe.enqueue(
					self.create_application_for_company_job,
					queue="long",      # optional
					timeout=30000        # optional
				)
				return True
		except Exception as e:
			hoarding_log_error("create_application", frappe.get_traceback())
			return False



	def create_application_for_non_company_job(self):
		try:
			license_ids = frappe.get_all(
				'Hoarding Non Company License Master',
				filters={'is_legacy': 1},
				pluck='name'
			)

			if not license_ids:
				return

			for license_id in license_ids:

				existing = frappe.db.exists(
					'Application For Hoarding Registration',
					{
						'from_legacy': 1,
						'hoarding_license_id': license_id
					}
				)

				if existing:
					continue   

				doc = frappe.get_doc('Hoarding Non Company License Master', license_id)

				if doc.clerk_approve and not doc.inspection_approve and not doc.hod_approve and not doc.clerk_rejected:
					work_flow_state = "Approved by Clerk"
				elif doc.clerk_approve and doc.inspection_approve and not doc.hod_approve and not doc.inspection_rejected:
					work_flow_state = "Inspection Done"
				elif doc.clerk_approve and doc.inspection_approve and doc.hod_approve and not doc.hod_rejected:
					work_flow_state = "Approved by HOD"
				elif doc.clerk_rejected:
					work_flow_state = "Rejected"
				elif doc.inspection_rejected:
					work_flow_state = "Rejected"
				elif doc.hod_rejected:
					work_flow_state = "Rejected"
				else:
					work_flow_state = "Pending"

	
				master_doc = get_mapped_doc(
					"Hoarding Non Company License Master",
					doc.name,
					{
						"Hoarding Non Company License Master": {
							"doctype": "Application For Hoarding Registration",
						}
					}
				)

				master_doc.from_legacy = 1
				master_doc.hoarding_license_id = license_id
				master_doc.insert(ignore_permissions=True)
				master_doc.db_set("workflow_state", work_flow_state)

		except Exception:
			hoarding_log_error("create_application_for_non_company_job",frappe.get_traceback())



	def create_application_for_company_job(self):
		try:
			license_ids = frappe.get_all(
				'Hoarding License Master',
				filters={'is_legacy': 1},
				pluck='name'
			)

			if not license_ids:
				return

			for license_id in license_ids:

				existing = frappe.db.exists(
					'Hoarding Company Registration',
					{
						'from_legacy': 1,
						'hoarding_registration_id': license_id
					}
				)

				if existing:
					continue   

				doc = frappe.get_doc('Hoarding License Master', license_id)

				if doc.clerk_approve and not doc.hod_approve and not doc.clerk_rejected:
					work_flow_state = "Approved by Clerk"
				elif doc.clerk_approve and doc.hod_approve and not doc.hod_rejected:
					work_flow_state = "Complete"
				elif doc.clerk_rejected:
					work_flow_state = "Rejected"
				elif doc.hod_rejected:
					work_flow_state = "Rejected"
				else:
					work_flow_state = "Pending"

	
				master_doc = get_mapped_doc(
					"Hoarding License Master",
					doc.name,
					{
						"Hoarding License Master": {
							"doctype": "Hoarding Company Registration",
						}
					}
				)

				master_doc.from_legacy = 1
				master_doc.hoarding_registration_id = license_id
				master_doc.registration_charges = doc.amount
				master_doc.total = doc.amount
				master_doc.insert(ignore_permissions=True)
				master_doc.db_set("workflow_state", work_flow_state)

		except Exception:
			hoarding_log_error("create_application_for_company_job",frappe.get_traceback())