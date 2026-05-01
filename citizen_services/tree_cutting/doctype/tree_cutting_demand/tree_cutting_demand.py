# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import json
import time
import frappe
from frappe.model.document import Document, _


class TreeCuttingDemand(Document):
	def validate(self):
		pass

	def validate_attachment(self):
		attachment_fields = ["demand_atachments"]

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
		Fetches attachment configuration records from 'Tree Cutting Attachment Table'
		and sets them into corresponding child tables on the form.
		"""
		# Define the corresponding child tables
		type_arrs = ["demand_atachments"]

		# Loop through each pair of (child_table_name, config_parent)
		for typ, parent in zip(type_arrs, config_list):
			print("parent = ", parent)
			print("typ = ", typ)
			# Fetch active attachment records from config table
			attachments = frappe.get_all(
				"Tree Cutting Attachment Table",
				filters={"parent": parent, "active": 1},
				fields=["attachment", "mandatory", "idx", "upload"],
				order_by="idx asc"
			)
			frappe.logger().info(f"Attachments fetched for {parent}: {attachments}")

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

		frappe.logger().info("All attachment configurations set successfully.")

	# def after_insert(self):
	# 	if self.get("application_id",False):
	# 		frappe.db.set_value("Tree Cutting Application",self.application_id,"total_amount",self.total_amount)
	# 		frappe.db.set_value("Tree Cutting Application",self.application_id,"tree_cutting_charges",self.tree_cutting_charges)
	# 		frappe.db.set_value("Tree Cutting Application",self.application_id,"tree_trimming_charges",self.tree_trimming_charges)
	# 		frappe.db.set_value("Tree Cutting Application",self.application_id,"tree_transplant_charges",self.tree_transplant_charges)
	# 		frappe.db.set_value("Tree Cutting Application",self.application_id,"compensatory_afforestation_charges",self.compensatory_afforestation_charges)
	# 		frappe.db.set_value("Tree Cutting Application",self.application_id,"other_charges",self.other_charges)
			
			

	def after_insert(self):
		update_file_attachments(self)


@frappe.whitelist()
def update_file_attachments(doc):
	try:
		if isinstance(doc, str):
			doc = json.loads(doc)
		if doc.get("demand_atachments"):
			result_url_list = []
			for document in doc.get("demand_atachments"):
				file_url = document.get("attachment_action")
				attached_to_doctype = document.get("parenttype")
				attached_to_name = document.get("parent")
				if file_url:
					result_url = update_file_attached_doc_name(file_url, attached_to_doctype, attached_to_name)
					if result_url:
						result_url_list.append(result_url)
			if result_url_list:
				result_url_string = "\n".join(result_url_list)
				result = "Attached Name of File doctype has been successfully changed for \n" + result_url_string
				return result
	except Exception as e:
		frappe.log_error("update_file_attachments", frappe.get_traceback())



def update_file_attached_doc_name(file_url, attached_to_doctype, attached_to_name):
	try:
		file_name = frappe.db.get_value(
			"File",
			{"file_url": file_url, "attached_to_doctype": attached_to_doctype},
			"name"
		)

		if not file_name:
			frappe.log_error(f"No File found for URL {file_url} and Doctype {attached_to_doctype}")
			return None

		for attempt in range(3):
			try:
				savepoint_name = f"update_file_attached_doc_name_attempt_{attempt}"
				frappe.db.savepoint(savepoint_name)

				# Use ORM method to update as it is Deadlock-safe 
				frappe.db.set_value("File", file_name, "attached_to_name", attached_to_name)
				return file_url  # success
			
			except (frappe.QueryTimeoutError, frappe.QueryDeadlockError):
				frappe.db.rollback(save_point=savepoint_name)
				time.sleep(1)  # back off before retry
				if attempt == 2:
					frappe.log_error(f"Deadlock retry limit reached for file: {file_url}")
					raise

			except Exception:
				frappe.db.rollback(save_point=savepoint_name)
				frappe.log_error("Error updating File attached_to_name", frappe.get_traceback())
				break

	except Exception:
		frappe.log_error("update_file_attached_doc_name", frappe.get_traceback())
		return None