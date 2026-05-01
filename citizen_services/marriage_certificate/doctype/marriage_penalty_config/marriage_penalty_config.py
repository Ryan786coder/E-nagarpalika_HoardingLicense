# Copyright (c) 2026, SRIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class MarriagePenaltyConfig(Document):


	def after_insert(self):
		self.db_set("ulb_name", frappe.db.get_value("ULB", self.name, "ulb_name"))


