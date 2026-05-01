# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe.utils import getdate


class RoadCuttingCollection(Document):
	def validate(self):
		posting_date = getdate(self.creation)
		frappe.db.set_value("Road Cutting Collection",self.name,"posting_date",posting_date)
