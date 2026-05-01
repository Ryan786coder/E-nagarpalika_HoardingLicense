# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document, _


class RoadCuttingDemand(Document):
	def validate(self):
		pass

	def validate_attachment(self):
		attachment_fields = ["attachments_demand"]

		for field in attachment_fields:
			invalid = next(
				(child for child in self.get(field, []) if child.mandatory and not child.attachment_action),
				None
			)
			if invalid:
				frappe.throw(
					_("Please attach the following document: <b>{}</b>".format(invalid.attachment_type))
				)

	@frappe.whitelist()
	def fetch_and_set_attachment_data(self, config_list):
		"""
		Fetches attachment configuration records from 'Road Cutting Attachment Table'
		and sets them into corresponding child tables on the form.
		"""
		# 🟦 Define the corresponding child tables
		type_arrs = ["attachments_demand"]

		# 🟩 Loop through each pair of (child_table_name, config_parent)
		for typ, parent in zip(type_arrs, config_list):
			print("parent = ", parent)
			print("typ = ", typ)
			# Fetch active attachment records from config table
			attachments = frappe.get_all(
				"Road Cutting Attachment Table",
				filters={"parent": parent, "active": 1},
				fields=["attachment", "mandatory", "idx", "upload"],
				order_by="idx asc"
			)
			frappe.logger().info(f"✅ Attachments fetched for {parent}: {attachments}")

			# Clear existing child records before adding new ones
			self.set(typ, [])
			print("type = ", typ)
			# Append fetched records to the respective child table
			for record in attachments:	
				self.append(typ, {
					"attachment_type": record.attachment,
					"mandatory": record.mandatory,
					"attachment_to_download": record.upload
				})

		frappe.logger().info("✅ All attachment configurations set successfully.")


	def after_insert(self):
		if self.get("application_id",False):
			frappe.db.set_value("Road Cutting Application",self.application_id,"total_amount",self.total_amount)
			frappe.db.set_value("Road Cutting Application", self.application_id,"security_deposit",self.security_deposit)
			