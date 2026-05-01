# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import re
from enp_integration.modules.payment import create_payment_request
import frappe
from frappe.model.document import Document, _
from frappe.model.mapper import get_mapped_doc
from frappe.model.workflow import apply_workflow

class TreeCuttingCashDesk(Document):
	def validate(self):
		# self.create_application_concatenation_name()

		if self.is_new() and self.upi and self.mode_of_collection == "ULB":
			email = (
				self.email_address
				if self.email_address and is_valid_email(self.email_address)
				else "abc@gmail.com"
			)

			payment_request = create_payment_request(self.applicant_name, self.epay_mobile_number,
				self.total_amount, email, "Tree Cutting Application" ,self.application_id, self.doctype, self.name,ulb_code = self.select_ulbcity,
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
		# self.user_id = frappe.session.user

		collection_doc = get_mapped_doc(
			self.doctype,
			self.name,
			{ self.doctype: { "doctype": "Tree Cutting Collection" } },
			ignore_permissions=True
		)
		collection_doc.ulb_city_code = self.select_ulbcity
		collection_doc.type_of_service = self.type_of_service
		collection_doc.service_name = "Tree Cutting"
		collection_doc.payment_status = "Completed"
		collection_doc.application_id = self.application_id
		collection_doc.payment_mode = payment_mode
		collection_doc.total_amount = self.total_amount or 0
		collection_doc.user_id = frappe.session.user
		collection_doc.doctype_name = self.doctype
		collection_doc.cash_desk_id = self.name
		collection_doc.insert(ignore_permissions=True)

		# reg_doc = frappe.get_doc('Tree Cutting Application',self.application_id)
		# if reg_doc.workflow_state == "Payment Pending":
		# 	frappe.flags.ignore_permissions = True
		# 	try:
		# 		apply_workflow(reg_doc, "Pay")
		# 		reg_doc.reload()
		# 	finally:
		# 		frappe.flags.ignore_permissions = False

		frappe.db.set_value(
            "Tree Cutting Application",
            self.application_id,
            "workflow_state",
            "Payment Received"
        )
		frappe.db.commit()

		


	@frappe.whitelist()
	def upsert_cash_desk_details(self):
		try:
			if self.application_id:
				app = frappe.db.get_value("Tree Cutting Application", self.application_id,["select_ulbcity","concatenation_name","mobile_number",
										"email_address","address","alternate_mobile_no","pin_code","road_name","colony","colony_name","district","type_of_service","landmark","posting_date"],as_dict=1)
				frappe.log_error(frappe.get_traceback(), "applicaton Failed")
				demand_list = frappe.get_all(
					"Tree Cutting Demand",
					filters={"application_id": self.application_id},
					fields=[
						"tree_cutting_charges", "tree_trimming_charges","total_amount","other_charges",
						"tree_transplant_charges", "compensatory_afforestation_charges","tree_transplant"
					],
					limit=1
				)
				frappe.log_error(frappe.get_traceback(), "demand Failed")
				demand = demand_list[0] if demand_list else {}
				frappe.log_error(frappe.get_traceback(), "demand details Failed")
				self.select_ulbcity = app.select_ulbcity
				self.applicant_name = app.concatenation_name
				self.mobile_number = app.mobile_number
				self.alternate_mobile_no = app.alternate_mobile_no
				self.email_address = app.email_address
				self.posting_date = app.posting_date
				self.type_of_service = app.type_of_service
				self.address = ", ".join(
										filter(None, [app.address, app.landmark, app.pin_code])
									)
				self.tree_cutting_charges = 0
				self.tree_trimming_charges = 0
				self.compensatory_afforestation_charges = 0
				self.tree_transplant_charges = 0
				self.other_charges = 0
				self.tree_transplant = 0

				if app.type_of_service == "Tree Cutting/Tree Trimming/Tree Transplant":
					self.tree_cutting_charges = demand.get("tree_cutting_charges") or 0
					self.tree_trimming_charges = demand.get("tree_trimming_charges") or 0
					self.tree_transplant = demand.get("tree_transplant") or 0
					self.compensatory_afforestation_charges = demand.get("compensatory_afforestation_charges") or 0

				if app.type_of_service == "Tree Transit":
					self.tree_transplant_charges = demand.get("tree_transplant_charges") or 0
				
				self.other_charges = demand.get("other_charges") or 0
				self.total_amount = demand.get("total_amount") or 0
				frappe.log_error(frappe.get_traceback(), "cash desk Failed")

		except Exception as e:
			frappe.log_error(frappe.get_traceback(), "set_cash_desk_details Failed")
			return False
		
def is_valid_email(email: str) -> bool:
    pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
    return re.match(pattern, email) is not None


@frappe.whitelist()
def get_duplicate_receipt_data(application_id, ulb_city_code):
	cash_desk = frappe.db.get_value('Tree Cutting Cash Desk',{'application_id':application_id},['name'])
	filters = {}
	filters["payment_status"] = "Completed"
	if application_id:
		filters["application_id"] = application_id
	if ulb_city_code:
		filters["ulb_city_code"] = ulb_city_code

	collection_data = frappe.get_all(
        "Tree Cutting Collection",
        filters=filters,
        fields=[
            "name",
            "application_id",
            "payment_status",
            "user_id",
            "total_amount",
			"doctype_name",
			"cash_desk_id"
        ]
    )

    # Return both in a structured response
	return {
		"cash_desk": cash_desk,
		"collections": collection_data
	}

