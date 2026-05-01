# Copyright (c) 2026, SRIT and contributors
# For license information, please see license.txt

import json
import frappe
from frappe.model.document import Document
from frappe.model.workflow import apply_workflow


class TreeCuttingApplicationCorrectionTool(Document):
	def validate(self):
		try:
			if self.correction_id and self.get("old_data"):
				if frappe.db.exists("Tree Cutting Application", self.correction_id):
					master_data = frappe.get_doc("Tree Cutting Application", self.correction_id)
					changed_data_exception = {}
					old_data = self.normalize_json(self.get("old_data"))
					new_data = self.as_dict()
					for field in new_data:
						if (
							field not in self.get_frappe_default_meta_fields()
							and field not in self.get_application_child_table()
							and new_data.get(field, None) != old_data.get(field, None)
							and field in old_data.keys()
						):
							changed_data_exception[field] = {
								"old_value": old_data.get(field, None),
								"new_value": new_data.get(field, None)
							}
							master_data.set(field, new_data.get(field, None))
					
					for child_table in ["items", 
						 "document_attachment",
						 "attachments_documents",
						 "timber_details",
						 "wood_details",
						 "public_private_attachment"
						 ]:
						child_table_data = new_data.get(child_table)
						old_child_table_data = old_data.get(child_table)


						if len(child_table_data) == len(old_child_table_data):
							for idx, fields in enumerate(child_table_data):
								for field in fields:
									if field in self.get_frappe_default_meta_fields():
										continue
									if (
										field not in self.get_frappe_default_meta_fields()
										and fields.get(field, None) != old_child_table_data[idx].get(field, None)
										and field in old_child_table_data[idx].keys()
									):
										changed_data_exception[f"{child_table}-ROW-No:-{idx+1}-Field-Name:{field}"] = {
											"old_value": old_child_table_data[idx].get(field, None),
											"new_value": fields.get(field, None)
										}
										master_data.get(child_table)[idx].set(field, fields.get(field, None))
						else:
							master_data.set(child_table, [])
							for idx, fields in enumerate(child_table_data):
								real_data =  {
									k: v for k, v in fields.items()
									if k not in self.get_frappe_default_meta_fields()
    							}
								master_data.append(child_table, real_data)
							changed_data_exception[child_table] = {
								"old_value": old_child_table_data,
								"new_value": child_table_data
							}
			try: 
				master_data.flags.ignore_permissions = True
				master_data.save()
				# # master_data.flags.ignore_workflow = True   #FIXES YOUR ERROR
				# # master_data.flags.ignore_validate = True   # optional safety
				# master_data.save()
				

				self.set("changed_data_exception", frappe.as_json(changed_data_exception))
			except Exception as e:
				self.set("changed_data_exception", frappe.as_json(
					{
						"exception": str(e),
						"traceback": frappe.get_traceback(),
						"application_id": self.correction_id
					}
				))
				frappe.throw(f"Error While Saving Correction Data: {e}")
		except Exception as e:
			frappe.log_error("Error in Correction Tool Data Saving", frappe.get_traceback())
			frappe.msgprint(f"something While Saving Correction Data: {frappe.get_traceback()}")
			frappe.db.rollback()
			


	def normalize_json(self, data):
		try:
			if isinstance(data, str):
					data = json.loads(data)
			elif isinstance(data, frappe._dict):
					data = data.as_dict()
		except Exception as e:
			pass
		return data
	
	def get_frappe_default_meta_fields(self):
		return [
			"name",
			"owner",
			"creation",
			"modified",
			"modified_by",
			"docstatus",
			"idx",
			"__islocal",
			"__unsaved",
			"__onload",
			"doctype",
			"_assign",
			"_comments",
			"_liked_by",
			"_user_tags",
			"_seen",
			"_route",
			"_notify_on_update",
			"naming_series",
			"amended_from",
			"parent",
			"parenttype",
			"parentfield",
			"e_signed"
		]
	
	def get_application_child_table(self):
		return [
			"items",
			"attachments_documents",
			"document_attachment",
			"timber_details",
			"wood_details",
			"public_private_attachment"
		]
						
						
	@frappe.whitelist()
	def get_correction_tool_data(self):
		if self.correction_id:
			child_new_data = []
			new_data = {}
			try: 
				if frappe.db.exists("Tree Cutting Application", self.correction_id):
					data = frappe.get_doc("Tree Cutting Application", self.correction_id)

					# saving old data
					self.set("old_data", frappe.as_json(data.as_dict()))

					# managing main fields
					for field in data.as_dict():
						if (field not in self.get_frappe_default_meta_fields()
						and field not in self.get_application_child_table()):
							self.set(field, data.get(field, None))

					# managing child table fields
					for child_table in self.get_application_child_table():
						child_new_data = []
						child_table_data = data.get(child_table, [])
						if len(child_table_data):
							for fields in child_table_data:
								new_data = {}
								for field in fields.as_dict():
									if (field not in self.get_frappe_default_meta_fields()):
										new_data[field] = fields.get(field, None)
								if new_data:
									child_new_data.append(new_data)
						if len(child_new_data):
							self.set(child_table, child_new_data)
			except Exception as e:
				frappe.log_error("Error in Correction Tool Data Fetching", frappe.get_traceback())
				frappe.msgprint(f"something While Fetching Correction Data: {frappe.get_traceback()}")
				
		else:
			frappe.throw("Please select Correction ID to Continue")

			

