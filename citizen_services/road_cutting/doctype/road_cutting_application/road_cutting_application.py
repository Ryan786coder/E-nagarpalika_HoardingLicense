# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

from datetime import datetime
import re
from enp_integration.sms import send_sms
import frappe
from frappe.model.document import Document
from frappe.model.mapper import get_mapped_doc
from frappe import _
from frappe.utils import getdate, now_datetime,nowdate

MESSAGE_TEMPLATES = {
	"Pending": "Road Cutting Permission Application",
	"Payment Pending" : "Road Cutting Permission Payment Intimation",
	"Payment Received" : "Road Cutting Permission fees Received",
	"Rejected" : "Road Cutting Permission Rejection",
	"Completed" : "Road Cutting Permission Collection done"
}

MESSAGE_RENDER = {
	"Pending": {"name","posting_date"},
	"Payment Pending":{"name","total_amount"},
	"Payment Received" : {"name","total_amount","payment_date","receipt_number"},
	"Rejected" : {"name","clerk_remarks"},
	"Completed" : {"name","payment_date"}
}

class RoadCuttingApplication(Document):

	def validate(self):
		self.create_application_concatenation_name()
		self.validate_ward_for_citizen()
		self.validate_attachment()
		self.validate_pincode()
		errors = []

		# Dimension errors
		errors += self.validate_dimensions()

		# Mobile number errors
		errors += self.validate_mobile_numbers()

		if errors:
			frappe.throw("<br>".join(errors))


	def create_application_concatenation_name(self):
		self.concatenation_name = f"{self.first_name or ''} {self.middle_name or ''} {self.last_name or ''}".strip()



	def on_update(self):
		receipt_number = None

		# Dynamically create message and template_id based on workflow_state
		if self.workflow_state in MESSAGE_TEMPLATES:
			template_name = MESSAGE_TEMPLATES[self.workflow_state]
			sms_details = frappe.db.get_value(
				"ENP SMS Template",
				template_name,
				["message", "template_id"],
			as_dict=True
			)

			if not sms_details:
				frappe.log_error(f"SMS Template not found: {template_name}")
				return

			# Optional demand fetch
			demand = frappe.db.get_value(
				"Road Cutting Demand",
				{"application_id": self.name},
				["total_amount"],
				as_dict=True
			)

			total_amount = demand.total_amount if demand else 0
			context = self.render_fields()
			context.update({
				"total_amount": total_amount
			})
			rendered_message = frappe.render_template(
				sms_details.message,
				context
			)
			send_sms(
				self.mobile_number,
				rendered_message,
				sms_details.template_id
			)



	def render_fields(self):
		fields = MESSAGE_RENDER.get(self.workflow_state, [])
		formatted_date = getdate(self.posting_date).strftime("%d/%m/%Y")
		collection = frappe.db.get_value("Road Cutting Collection",{"application_id":self.name},["total_amount",
																								"name",
																								"creation"],as_dict=True)
		demand = frappe.db.get_value(
			"Road Cutting Demand",
			{"application_id": self.name},
			[
				"drillingcutting_charges",
				"labour_charges",
				"security_deposit",
				"restoration_charges",
				"other_charges",
				"total_amount"
			],
			as_dict=True
		)

		# Build base data from document fields
		data = {f: self.get(f) for f in fields}

		if collection:
			data.update({
				"payment_date":getdate(collection.creation).strftime("%d/%m/%Y"),
				"receipt_number":collection.name,
				"total_amount" : collection.total_amount
			})
		else:
			data.update({
				"payment_date" : getdate(nowdate()).strftime("%d/%m/%Y"),
				"receipt_number":"N/A",
				"total_amount" : 0
			})

		# Safely inject demand values
		if demand:
			data.update({
				"drillingcutting_charges": demand.drillingcutting_charges or 0,
				"labour_charges": demand.labour_charges or 0,
				"security_deposit": demand.security_deposit or 0,
				"restoration_charges": demand.restoration_charges or 0,
				"other_charges": demand.other_charges or 0,
				"total_amount": demand.total_amount or 0
			})
		else:
			# Ensure template variables never break
			data.update({
				"drillingcutting_charges": 0,
				"labour_charges": 0,
				"security_deposit": 0,
				"restoration_charges": 0,
				"other_charges": 0,
				"total_amount": 0
			})

		data.update({
			"posting_date":formatted_date
		})

		return data




	def validate_dimensions(self):
		errors = []
		pattern = re.compile(r"^(?:[0-9]+(?:\.[0-9]+)?)$")

		for field in ["lengthin_meter", "widthin_meter", "heightin_meter"]:
			value = getattr(self, field, None)
			if value:
				value_str = str(value)
				if not pattern.match(value_str) or float(value_str) <= 0:
					errors.append(
						f"- Invalid {field.replace('_', ' ').title()} (value: {value}). "
						"Please provide a valid value (e.g., 0.5, 1, 2.5, 3)."
					)
		return errors

	def validate_mobile_numbers(self):
		errors = []
		mobile_pattern = re.compile(r"^[6-9]\d{9}$")

		mobile_fields = {
			"Mobile Number": self.mobile_number,
			"Alternate Mobile Number": self.alternate_mobile_no,
			"Office Contact Number": self.office_conatct_no,
		}

		for label, value in mobile_fields.items():
			if value:
				if not mobile_pattern.match(str(value)):
					errors.append(
						f"- Invalid {label}: {value}. Please enter a 10-digit number starting with 6, 7, 8, or 9."
					)

		return errors

	def validate_pincode(self):
		"""
		Validate that pin_code is a 6-digit number.
		"""
		if self.pin_code:
			pincode_pattern = re.compile(r"^[0-9]{6}$")
			if not pincode_pattern.match(str(self.pin_code)):
				frappe.throw("Invalid Pincode number. Please provide a valid 6-digit Pincode.")
				self.pin_code = None


	def validate_attachment(self):
		attachment_fields = ["document_attachment", "final_inspection_attachments", "bank_guarantee"]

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
		type_arrs = ["document_attachment", "final_inspection_attachments", "bank_guarantee"]  

		for typ, parent in zip(type_arrs, config_list):
			# Fetch from master config table (not child instance)
			attachments = frappe.get_all(
				"Road Cutting Attachment Table",
				filters={"parent":parent ,"active": 1},
				fields=["attachment", "mandatory", "idx", "upload"],
				order_by="idx asc"
			)
			frappe.logger().info(f"Attachments fetched for {parent}: {attachments}")

			# Clear old child table
			self.set(typ, [])

			for record in attachments:

				self.append(typ, {
					"attachment_type": record.attachment,
					"mandatory": record.mandatory,
					"attachment_to_download": record.upload
				})

	def validate_ward_for_citizen(self):
		# Only apply rule if requesting_authority is Citizen
		if self.requesting_authority == "Citizen":
			if len(self.ward) > 1:
				frappe.throw(_("Only one ward is allowed for Citizen applications."))



@frappe.whitelist()
def send_sms_otp(mobile, message, template_id):
    response = send_sms(
        recipient=mobile,
        message=message,
        template_id=template_id
    )
    return response