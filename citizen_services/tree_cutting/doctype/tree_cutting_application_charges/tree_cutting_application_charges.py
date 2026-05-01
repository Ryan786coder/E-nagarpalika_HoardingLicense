# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

# import frappe
from frappe.model.document import Document


class TreeCuttingApplicationCharges(Document):
	def validate(self):
		self.create_concatenation_name()

	def create_concatenation_name(self):
		self.concatenation_name = f"{self.ulb_code or ''}:{self.ulb_name or ''}"
