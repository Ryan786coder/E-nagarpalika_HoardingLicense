# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from citizen_services.hoarding_license.utils.common import hoarding_log_error
from frappe.model.mapper import get_mapped_doc
from frappe.utils import flt, cint



class HoardingLegacyAmountUpdateTool(Document):
	@frappe.whitelist()
	def create_amount_update(self):
		try:
			if self.category == "Hoarding License Registration":
				frappe.enqueue(
					self.create_amount_update_for_non_company_job,
					queue="long",      # optional
					timeout=30000        # optional
				)
				return True
			elif self.category == "Hoarding Company":
				frappe.enqueue(
					self.create_amount_update_for_company_job,
					queue="long",      # optional
					timeout=30000        # optional
				)
				return True
		except Exception as e:
			hoarding_log_error("create_amount_update", frappe.get_traceback())
			return False



	

	def create_amount_update_for_non_company_job(self):
		try:
			# Fetch all OMD Rate Config entries
			omd_configs = frappe.get_all(
				'OMD Rate Config',
				fields=['ulb', 'typology', 'type', 'sub_type', 'amount']
			)

			for config in omd_configs:

				# Fetch Non Company License Master docs with same ULB and is_legacy = 1
				license_masters = frappe.get_all(
					'Hoarding Non Company License Master',
					filters={
						'ulb': config['ulb'],
						'is_legacy': 1
					},
					fields=['name']
				)

				for lic in license_masters:
					doc = frappe.get_doc('Hoarding Non Company License Master', lic['name'])


					# Loop through child table rows
					for row in doc.table_vnyc:
						if (
							row.typology == config['typology']
							and row.hoarding_type == config['type']
							and row.sub_type == config['sub_type']
						):
							# Convert safely
							amount = flt(config['amount'])
							omds = cint(row.number_of_omds)

							row.amount_per_omd = amount
							row.processing_fees = amount * omds
							row.total_amount = row.processing_fees

							updated = True

					
					# Recalculate parent total
					total_processing_fee = sum(
						flt(row.processing_fees) for row in doc.table_vnyc
					)

					doc.application_processing_fee = total_processing_fee or doc.processing_fee 

					doc.save(ignore_permissions=True)

		except Exception:
			hoarding_log_error("create_amount_update_for_non_company_job", frappe.get_traceback())





	def create_amount_update_for_company_job(self):
		try:
			charges = frappe.get_all(
				'Hoarding Company Registration Charges',
				fields=['ulb', 'type_of_registration', 'fixed_amount']
			)

			for c in charges:
				# Find matching License Master records with is_legacy = 1
				license_records = frappe.get_all(
					'Hoarding License Master',
					filters={
						'select_ulb': c['ulb'],
						'type_of_registration': c['type_of_registration'],
						'is_legacy': 1
					},
					fields=['name']
				)

				# Update each matching record
				for lic in license_records:
					frappe.db.set_value(
						'Hoarding License Master',
						lic['name'],
						'amount',
						c['fixed_amount']
					)
	

		except Exception:
			hoarding_log_error("create_amount_update_for_company_job",frappe.get_traceback())
