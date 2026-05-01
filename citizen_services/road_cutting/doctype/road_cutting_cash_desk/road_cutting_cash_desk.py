# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import re
from enp_integration.modules.payment import create_payment_request
import frappe
from frappe.model.document import Document, _
from frappe.model.mapper import get_mapped_doc
from frappe.model.workflow import apply_workflow
# from frappe.utils.pdf import get_pdf



class RoadCuttingCashDesk(Document):
	def validate(self):
		# self.create_application_concatenation_name()
		if self.is_new() and self.upi and self.mode_of_collection == "ULB":

			email = (
				self.email_address
				if self.email_address and is_valid_email(self.email_address)
				else "abc@gmail.com"
			)

			payment_request = create_payment_request(self.applicant_name, self.epay_mobile_number,
				self.total_amount, email, "Road Cutting Application",self.application_id, self.doctype, self.name,ulb_code = self.select_ulbcity,
				enp_payment_gateway = self.enp_payment_gateway
			)
			if payment_request.get('status') == "Failed":
				self.set('upi', 0)
				frappe.throw(_(payment_request.get('message')))

	# def create_application_concatenation_name(self):
	# 	self.concatenation_name = f"{self.first_name or ''} {self.middle_name or ''} {self.last_name or ''}".strip()
        

	@frappe.whitelist()
	def complete_collection(self, is_cheque=False):
		try:
			if int(self.pos) or int(self.cash) or is_cheque:
				self._complete_collection()
				self.payment_status = "Completed"
				if is_cheque:
					self.is_cheque_approved = 1

			self.save(ignore_permissions=True)
			return True
		except Exception:
			return False


	def _complete_collection(self):
		if int(self.cash):
			payment_mode = "Cash"
		if int(self.cheque):
			payment_mode = "Cheque"
		if int(self.pos):
			payment_mode = "POS"
		if int(self.upi):
			payment_mode = "UPI"
		self.user_id = frappe.session.user

		collection_doc = get_mapped_doc(
			self.doctype,
			self.name,
			{ self.doctype: { "doctype": "Road Cutting Collection" } }
		)
		collection_doc.ulb_city_code = self.select_ulbcity
		collection_doc.service_name = "Road Cutting"
		collection_doc.payment_status = "Completed"
		collection_doc.application_id = self.application_id
		collection_doc.payment_mode = payment_mode
		collection_doc.total_amount = self.total_amount or 0
		collection_doc.insert(ignore_permissions=True)

		reg_doc = frappe.get_doc('Road Cutting Application',self.application_id)
		if reg_doc.workflow_state == "Payment Pending":
			frappe.flags.ignore_permissions = True
			try:
				apply_workflow(reg_doc, "Pay")
				reg_doc.reload()
			finally:
				frappe.flags.ignore_permissions = False


	@frappe.whitelist()
	def upsert_cash_desk_details(self):
		try:
			if self.application_id:
				app = frappe.db.get_value("Road Cutting Application", self.application_id,["select_ulbcity","concatenation_name","mobile_number",
										"email_address","from_house_nolocation","to_house_nolocation","address","alternate_mobile_no"],as_dict=1)
				demand_list = frappe.get_all(
					"Road Cutting Demand",
					filters={"application_id": self.application_id},
					fields=[
						"drillingcutting_charges", "labour_charges",
						"security_deposit", "restoration_charges", "other_charges","total_amount"
					],
					limit=1
				)
				demand = demand_list[0] if demand_list else {}

				self.select_ulbcity = app.select_ulbcity
				self.applicant_name = app.concatenation_name
				self.mobile_number = app.mobile_number
				self.alternate_mobile_no = app.alternate_mobile_no
				self.email_address = app.email_address
				self.user_id = frappe.session.user
				self.address = f"{app.from_house_nolocation}, {app.to_house_nolocation}, {app.address}"
				self.drillingcutting_charges= demand.get("drillingcutting_charges") or 0
				self.labour_charges= demand.get("labour_charges") or 0
				self.security_deposit= demand.get("security_deposit") or 0
				self.restoration_charges= demand.get("restoration_charges") or 0
				self.other_charges= demand.get("other_charges") or 0
				self.total_amount = demand.get("total_amount")
		except Exception as e:
			frappe.log_error(frappe.get_traceback(), "set_cash_desk_details Failed")
			return False
		
def is_valid_email(email: str) -> bool:
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None



@frappe.whitelist()
def get_duplicate_receipt_data(application_id, select_ulbcity):
	# cash_desk = frappe.db.get_value('Road Cutting Cash Desk',{'application_id':application_id},['*'])
	filters = {}
	filters["payment_status"] = "Completed"
	if application_id:
		filters["application_id"] = application_id
	if select_ulbcity:
		filters["select_ulbcity"] = select_ulbcity

	collection_data = frappe.get_all(
        "Road Cutting Cash Desk",
        filters=filters,
        fields=[
            "name",
            "application_id",
            "payment_status",
            "user_id",
            "total_amount",
        ]
    )

    # Return both in a structured response
	return {
		# "cash_desk": cash_desk,
		"collections": collection_data
	}
