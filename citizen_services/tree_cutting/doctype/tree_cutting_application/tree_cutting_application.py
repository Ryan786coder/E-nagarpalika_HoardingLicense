# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

from datetime import datetime
import json
from pathlib import Path
import re
from enp_integration.modules.payment import create_payment_request
from enp_integration.sms import send_sms
import frappe
from frappe.model.document import Document
from frappe.model.mapper import get_mapped_doc
from frappe import _
from frappe.model.workflow import apply_workflow
from frappe.utils import flt, getdate, now_datetime,nowdate
from frappe.utils.file_manager import save_file
from enp_integration.emudra import emudra_verification
from frappe.utils.pdf import get_pdf
import qrcode
import base64
from io import BytesIO
from frappe.utils import cint


MESSAGE_TEMPLATES = {
	"Pending": "Tree Cutting/Tree Transit Application",
	"Payment Success":"Tree Cutting/Tree Transit fees Received",
	"Payment Pending" : "Tree Cutting/Tree Transit Payment Intimation",
	"Payment Received" : "Tree Cutting/Tree Transit fees Received",
	"Rejected by Clerk" : "Tree Cutting/Tree Transit Rejection",
	"Rejected by HOD" : "Tree Cutting/Tree Transit Rejection",
	"Completed" : "Tree Cutting/Tree Transit Collection done"
}

MESSAGE_RENDER = {
	"Pending": {"name","posting_date"},
	"Payment Success" : {"name","collection_amount","payment_date","receipt_number"},
	"Payment Pending":{"name","total_amount"},
	"Payment Received" : {"name","collection_amount","payment_date","receipt_number"},
	"Rejected by Clerk" : {"name","remarks"},
	"Rejected by HOD" : {"name","remarks"},
	"Completed" : {"name","payment_date"}
}

class TreeCuttingApplication(Document):
	def validate(self):
		# Call your calculation before save/submit
		self.calculate_total_no_of_trees()
		self.create_application_concatenation_name()
		# self.generate_demand()
		self.validate_attachment()
		self.validate_pincode()
		# self.resubmit_application()
		errors = []

		# Dimension errors
		errors += self.validate_dimensions()

		# Mobile number errors
		errors += self.validate_mobile_numbers()

		# pincode_error = self.set_pincode()
		# if pincode_error:
		# 	errors.append(pincode_error)

		if errors:
			frappe.throw("<br>".join(errors))

		fee = frappe.db.get_value("Tree Cutting Application Charges",{'ulb_code':self.select_ulbcity},['application_fees'],as_dict=1)
		self.application_fee = fee.application_fees

		if self.workflow_state == "Pending" and self.upi and self.mode_of_collection == "ULB":

			email = (
				self.email_address
				if self.email_address and is_valid_email(self.email_address)
				else "abc@gmail.com"
			)
			payment_request = create_payment_request(self.concatenation_name, self.epay_mobile_number,
				self.application_fee, email, "Tree Cutting Application", self.name, ulb_code = self.select_ulbcity,
					enp_payment_gateway = self.enp_payment_gateway 
			)
			if payment_request.get('status') == "Failed":
				self.set('upi', 0)
				frappe.throw(_(payment_request.get('message')))

		

	def calculate_total_no_of_trees(self):
		total = 0
		if self.items:
			for row in self.items:
				total += flt(row.noof_tree)
		self.total_no_of_trees = total
		

	def create_application_concatenation_name(self):
		middle_name = "" if self.middle_name and self.middle_name.lower() == "na" else self.middle_name
		last_name = "" if self.last_name and self.last_name.lower() == "na" else self.last_name
		self.concatenation_name = f"{self.first_name or ''} {middle_name or ''} {last_name or ''}".strip()

	def generate_demand(self):
		if not self.get("__islocal"):
			# frappe.log_error(frappe.get_traceback(), "new doc")
			doc_before_save = self.get_doc_before_save()
			# frappe.log_error(frappe.get_traceback(), "applicaton Failed")
			if doc_before_save.workflow_state == "Pending" and self.workflow_state == "Payment Success":
				# frappe.log_error(frappe.get_traceback(), "collection done")
				result = self.complete_collection()
				return frappe.msgprint(result)
	
	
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
		attachment_fields = ["attachments_documents", "document_attachment", "public_private_attachment"] 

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
	def fetch_and_set_attachment_data(self, config_list, requesting_authority,afforestation_proposed_by_self):
		"""
		Fetch attachment configuration records from
		'Tree Cutting Attachment Table'
		and set them into corresponding child tables.
		Optimized: single DB query + proper mandatory logic.
		"""

		# 🔹 If coming from client, convert string to list
		if isinstance(config_list, str):
			import json
			config_list = json.loads(config_list)

		type_arrs = [
			"attachments_documents",
			"document_attachment",
			"public_private_attachment"
		]

		# 🔹 Fetch all attachments in one query
		all_attachments = frappe.get_all(
			"Tree Cutting Attachment Table",
			filters={
				"parent": ["in", config_list],
				"active": 1
			},
			fields=["parent", "attachment", "mandatory", "idx", "upload"],
			order_by="parent, idx asc"
		)

		# 🔹 Group by parent
		attachment_map = {}
		for row in all_attachments:
			attachment_map.setdefault(row.parent, []).append(row)

		# 🔹 Loop and set child tables
		for typ, parent in zip(type_arrs, config_list):

			self.set(typ, [])

			for record in attachment_map.get(parent, []):

				mandatory_value = record.mandatory

				# Proper Business Logic
				if record.attachment == "Document for ownership of property":

					if requesting_authority == "Citizen":
					
						mandatory_value = 1

					else:
						mandatory_value = 0

				if record.attachment == "Property Tax Updated Receipt":

					if cint(afforestation_proposed_by_self):

						mandatory_value = 1

					else:
						mandatory_value = 0 

				self.append(typ, {
					"attachment_type": record.attachment,
					"mandatory": mandatory_value,
					"attachment_to_download": record.upload
				})

		frappe.logger().info("Attachment configuration set successfully.")

	@frappe.whitelist()
	def complete_collection(self, is_cheque=False):
		# -----> remove unnessary logging
		# if self.is_new():
		#     self.save()
		# try:
			# Check if collection already exists
		existing_collection = frappe.db.exists(
			"Tree Cutting Collection", {"application_id": self.name}
		)
		frappe.log_error("Error in try collection",frappe.get_traceback())

		if existing_collection:
			frappe.log_error("Error in existing_collection",frappe.get_traceback())
			# Collection already created → don’t create a new one
			frappe.msgprint(_("Payment is already received for this application."))
			self.workflow_state = "Pending"
			self.payment_status = "Completed"
			self.save(ignore_permissions=True)
			return _("Payment already completed")

		# No collection exists → proceed to create a new one
		if int(self.cash):
			frappe.log_error("Error in complete collection payment mode",frappe.get_traceback())
			self._complete_collection()
			self.payment_status = "Completed"

			if is_cheque:
				self.is_cheque_approved = 1

			self.workflow_state = "Payment Success"
			frappe.log_error("Error in complete collection payment success",frappe.get_traceback())
			return _("Payment successfully completed.")
		
		# if payment_mode == "cheque":
		#     if not cheque_details:
		#         frappe.throw(_("Cheque details required"))

		#     self.cash = 0
		#     self.cheque = 1
		#     self.is_cheque_approved = 1

		#     self.cheque_number = cheque_details.get("cheque_number")
		#     self.cheque_bank_name = cheque_details.get("cheque_bank_name")
		#     self.cheque_drawer_name = cheque_details.get("cheque_drawer_name")
		#     self.cheque_date = cheque_details.get("cheque_date")

			

		#     self.save(ignore_permissions=True)
		#     frappe.db.commit()

		#     return _("Cheque payment submitted")
			
		else:
			frappe.log_error("Error before else collection",frappe.get_traceback())
			return _("No valid payment mode selected.")
		

		# except Exception as e:
		#     frappe.log_error("Error in complete_collection",frappe.get_traceback())
		#     return _("Error while processing payment: {0}").format(str(e))


	@frappe.whitelist()
	def payment_already_done(self):
		"""Check if payment collection exists for this application"""
		collection_exists = frappe.db.exists(
			"Tree Cutting Collection", {"application_id": self.name}
		)
		apply_workflow(self,"Resubmit")
		# if collection_exists:
		#     self.workflow_state = "Payment Success"  
		#     self.flags.ignore_validate = True
		#     self.save(ignore_permissions=True)
		#     return True  # Collection exists
		# return False  # No collection found
		return True if collection_exists else False


	def _complete_collection(self):
		"""Private method to create a new Tree Cutting Collection"""
		# Determine payment mode
		payment_mode = None
		if int(self.cash or 0):
			payment_mode = "Cash"
		elif int(self.cheque or 0):
			payment_mode = "Cheque"
		elif int(self.pos or 0):
			payment_mode = "POS"
		elif int(self.upi or 0):
			payment_mode = "UPI"
		# self.user_id = frappe.session.user

		# Map and insert collection document
		collection_doc = get_mapped_doc(
			self.doctype,
			self.name,
			{self.doctype: {"doctype": "Tree Cutting Collection"}},
			ignore_permissions=True
		)
		collection_doc.ulb_city_code = self.select_ulbcity
		collection_doc.applicant_name = self.concatenation_name
		collection_doc.type_of_service = self.type_of_service
		collection_doc.service_name = "Tree Cutting"
		collection_doc.payment_status = "Completed"
		collection_doc.application_id = self.name
		collection_doc.address = ", ".join(
							filter(None, [self.address, self.landmark, self.pin_code])
						)
		collection_doc.payment_mode = payment_mode
		collection_doc.total_amount = self.application_fee or 0
		collection_doc.user_id = frappe.session.user
		collection_doc.doctype_name = self.doctype
		collection_doc.insert(ignore_permissions=True)

		# Update application workflow state after successful collection
		# if self.workflow_state == "Pending":
		# 	frappe.flags.ignore_permissions = True
		# 	try:
		# 		apply_workflow(self,"Pay")
		# 	finally:
		# 		frappe.flags.ignore_permissions = False
			
		frappe.db.set_value(
			"Tree Cutting Application",
			self.name,
			"workflow_state",
			"Payment Success"
		)
		frappe.db.commit()


	# -----> remove commented code
	def on_update(self):
		# self.set_total_amount()
		receipt_number = None
		posting_date = getdate(self.creation)
		formatted_date = posting_date.strftime("%d/%m/%Y")

		frappe.db.set_value(
			"Tree Cutting Application",
			self.name,
			"posting_date",
			posting_date,
			update_modified=False
		)
		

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
				"Tree Cutting Demand",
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



	# def set_total_amount(self):    
	# 	cash_desk_security = frappe.db.get_value("Tree Cutting Demand", {"application_id":self.name},
	# 												["total_amount", 
	# 												"tree_cutting_charges",
	# 												"tree_trimming_charges",
	# 												"tree_transplant_charges",
	# 												"compensatory_afforestation_charges",
	# 												"other_charges"
	# 												],as_dict=1)
		
	# 	if self.workflow_state == "Site Inspected":
	# 		frappe.db.set_value(
	# 			"Tree Cutting Application",
	# 			self.name,
	# 			{
	# 				"total_amount": cash_desk_security.total_amount or 0,
	# 				"tree_cutting_charges": cash_desk_security.tree_cutting_charges or 0,
	# 				"tree_trimming_charges": cash_desk_security.tree_trimming_charges or 0,
	# 				"tree_transplant_charges": cash_desk_security.tree_transplant_charges or 0,
	# 				"compensatory_afforestation_charges": cash_desk_security.compensatory_afforestation_charges or 0,
	# 				"other_charges": cash_desk_security.other_charges or 0,
	# 			})
	# 		self.reload()

	# 	if self.workflow_state == "Reinspected":
	# 		frappe.db.set_value(
	# 			"Tree Cutting Application",
	# 			self.name,
	# 			{
	# 				"total_amount": cash_desk_security.total_amount or 0,
	# 				"tree_cutting_charges": cash_desk_security.tree_cutting_charges or 0,
	# 				"tree_trimming_charges": cash_desk_security.tree_trimming_charges or 0,
	# 				"tree_transplant_charges": cash_desk_security.tree_transplant_charges or 0,
	# 				"compensatory_afforestation_charges": cash_desk_security.compensatory_afforestation_charges or 0,
	# 				"other_charges": cash_desk_security.other_charges or 0,
	# 			})
	# 		self.reload()

	##########################################################################################


	def render_fields(self):
		fields = MESSAGE_RENDER.get(self.workflow_state, [])
		formatted_date = getdate(self.posting_date).strftime("%d/%m/%Y")
		collection = frappe.db.get_value("Tree Cutting Collection",{"application_id":self.name},["total_amount",
																									"name",
																									"creation"],as_dict=True)
		clerk_remarks = self.get("clerk_remarks")
		hod_remarks = self.get("hod_remarks")

		remarks = ""

		if clerk_remarks:
			remarks += clerk_remarks

		if hod_remarks:
			# if remarks:
			# 	remarks += "<br>"
			remarks += hod_remarks
	
		demand = frappe.db.get_value(
			"Tree Cutting Demand",
			{"application_id": self.name},
			[
				"tree_cutting_charges",
				"tree_trimming_charges",
				"tree_transplant_charges",
				"compensatory_afforestation_charges",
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
				"collection_amount" : collection.total_amount
			})
		else:
			data.update({
				"payment_date" : getdate(nowdate()).strftime("%d/%m/%Y"),
				"receipt_number":"N/A",
				"collection_amount" : 0
			})


		# Safely inject demand values
		if demand:
			data.update({
				"tree_cutting_charges": demand.tree_cutting_charges or 0,
				"tree_trimming_charges": demand.tree_trimming_charges or 0,
				"tree_transplant_charges": demand.tree_transplant_charges or 0,
				"compensatory_afforestation_charges": demand.compensatory_afforestation_charges or 0,
				"other_charges": demand.other_charges or 0,
				"total_amount": demand.total_amount or 0
			})
		else:
			# Ensure template variables never break
			data.update({
				"tree_cutting_charges": 0,
				"tree_trimming_charges": 0,
				"tree_transplant_charges": 0,
				"compensatory_afforestation_charges": 0,
				"other_charges": 0,
				"total_amount": 0
			})
		data.update({
			"posting_date":formatted_date,
			"remarks":remarks
		})

		return data


  ##############################################################################

# @frappe.whitelist()
# def confirm_returned_application(docname):
#     """Called when user clicks the Confirm button on a Returned application."""
#     doc = frappe.get_doc("Tree Cutting Application", docname)
#     frappe.logger().info(f"Confirm called for Tree Cutting Application: {docname}")

#     # Check workflow_state is "Returned" and collection exists
#     collection_exists = frappe.db.exists("Tree Cutting Collection", {"application_id": doc.name})
	

#     if doc.workflow_state == "Returned" and collection_exists:
#         #  Update workflow state without creating a new collection
#         doc.workflow_state = "Pending"  # or "Pending Review" depending on your workflow
#         doc.flags.ignore_validate = True
#         doc.save(ignore_permissions=True)
#         return {"message": "Application confirmed and resubmitted successfully."}

#     else:
#         frappe.throw("You can only confirm a 'Returned' application that already has a Tree Cutting Collection.")

def is_valid_email(email: str) -> bool:
	pattern = r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
	return re.match(pattern, email) is not None


def generate_qr_code(app_no, base_url):
	citizen_url = f"{base_url}/treecuttingqr?application_id={app_no}" 
	qr = qrcode.QRCode(version=1, box_size=10, border=4)
	qr.add_data(citizen_url)
	qr.make(fit=True)
	img = qr.make_image(fill='black', back_color='white')
	buffer = BytesIO()
	img.save(buffer, format="PNG")
	img_str = base64.b64encode(buffer.getvalue()).decode("utf-8")
	return f"data:image/png;base64,{img_str}"


@frappe.whitelist()
def get_or_generate_certificate_preview(document_name):
	try:
		existing_file = frappe.db.get_value("Tree Cutting Application", document_name, "file")
		if existing_file and '/' in existing_file:
			absolute_path = Path(frappe.get_site_path(), existing_file.lstrip('/'))
			if absolute_path.exists():
				return {"file_url": existing_file}

		_generate_marriage_certificate(
			template_path="citizen_services/templates/includes/tree_cutting_pdf_templates/tree_cutting_certificate.html",
			file_prefix="tree_cutting",
		)

		new_file = frappe.db.get_value("Tree Cutting Application", document_name, "file")

		if new_file:
			return {"file_url": new_file}

		return {"file_url": None}

	except Exception as e:
		frappe.log_error(frappe.get_traceback(), "Certificate Preview Error")
		frappe.throw(f"Error generating certificate preview: {str(e)}")


@frappe.whitelist()
def generate_marriage_certificate(is_preview=False):

	print(is_preview, "sdgsgsagsagsag")

	return _generate_marriage_certificate(
		template_path="citizen_services/templates/includes/tree_cutting_pdf_templates/tree_cutting_certificate.html",
		file_prefix="tree_cutting",
		is_preview=is_preview
	)    


# ----> remove unnessary code
def delete_existing_file(file_url: str):
	if not file_url:
		return
	
	files = frappe.get_all(
		"File",
		filters={
			"attached_to_doctype": "Tree Cutting Application",
			"file_url": file_url
		},
		pluck="name"
	)

	for file_name in files:
		frappe.delete_doc("File", file_name, ignore_permissions=True)

	# ----> remove commented code
	# if '://' in file_url:
	#     file_url = '/' + file_url.split('/', 3)[-1]

	# absolute_path = Path(frappe.get_site_path(), file_url.lstrip('/'))

	# if absolute_path.exists():
	#     absolute_path.unlink()
def str_to_bool(value):
    if isinstance(value, bool):
        return value
    return str(value).strip().lower() == "true"


def _generate_marriage_certificate(template_path, file_prefix, is_preview=False):
	try:

		base_url = frappe.utils.get_url()
		docname = frappe.form_dict.get("document_name")

		borderimage = f"{base_url}/assets/trade_license/ss.svg"
		logo_url = frappe.db.get_value("Website Settings", "Website Settings", "app_logo")
		logo_photo = f"{base_url}/{logo_url}"
		citizen_url = frappe.db.get_value("Website Settings", "Website Settings","custom_enp_citizen_url")
		qr_code_image = generate_qr_code(docname, citizen_url)
		language = frappe.form_dict.get("language")

		marriage_data = frappe.form_dict.get("marriage_data")

		if not marriage_data or not docname:
			frappe.throw(_("No data provided"))

		marriage_data = json.loads(marriage_data)

		doc_data = frappe.get_doc("Tree Cutting Application", docname)
		ulb_city = doc_data.select_ulbcity

		# ------> pass data from client side
		ulb_name = frappe.db.get_value("ULB", ulb_city, "ulb_name")
		if ulb_name:
			ulb_name = ulb_name.split()[0]

		# marriage_year = doc_data.date_of_marriage.year

		reg_no = f"{ulb_city}/{ulb_name}/{docname}"

		context = {
			"reg_no": reg_no,
			"borderimage": borderimage,
			"logo_photo": logo_photo,
			"qr_code": qr_code_image,
			**marriage_data
		}

		html_content = frappe.render_template(
			template_path,
			context
		)

		
		current_language = frappe.local.lang

		if language:
			frappe.local.lang = current_language

		pdf_data = get_pdf(html_content)

		
		# if (isinstance(is_preview, str) and "true" in is_preview.lower()) or (isinstance(is_preview, bool) and is_preview):
		
		# if str_to_bool(is_preview):

		if is_preview:
			frappe.local.response.filename = f"Tree Cutting{docname}.pdf"
			frappe.local.response.filecontent = pdf_data
			frappe.local.response.type = "pdf"
			frappe.local.response.headers = {
				"Content-Disposition": f"inline; filename=Tree Cutting{docname}.pdf"
			}
			return
		

		file_name = f"{file_prefix}_{docname}.pdf"


		saved_file = save_file(file_name, pdf_data, "Tree Cutting Application", docname, is_private=1)

		# -----> use docdata instead of db call
		frappe.db.set_value("Tree Cutting Application", docname, "file", saved_file.file_url)


		return {
			"success": True,
			"file_url": saved_file.file_url
		}

	except Exception as ex:
		frappe.log_error("certificate generation",frappe.get_traceback())
		frappe.throw(f"Cannot create certificate due to: {str(ex)}")


@frappe.whitelist()
def view_certificate_url(file_url):
	return frappe.utils.get_url(file_url)


@frappe.whitelist()
def e_sign(doc):
	try:
		doc = frappe.parse_json(doc)
		emudra_details = emudra_verification(
			doc.get("select_ulbcity"),
			doc.get("doctype"),
			doc.get("name"),
			"file",
			# doc.get("file")
		)
		return emudra_details, doc.get("name")

	except Exception as ex:
		frappe.throw(f"failed due to: {str(ex)}")


@frappe.whitelist()
def e_signed_file(docname, e_signed_file_url):
	try:
		doc = frappe.get_doc("Tree Cutting Application", docname)
		doc.e_signed = 1
		doc.file = e_signed_file_url
		doc.flags.ignore_permissions = True
		doc.workflow_state = "Completed"
		doc.save()

	except Exception:
		frappe.throw(_("An error occurred during e-signing. Please contact support."))



@frappe.whitelist()
def download_certificate(application_id):
	"""Fetch Tree Cutting Application only if workflow_state is Completed"""
	if not application_id:
		frappe.throw("Application ID is required")

	data = frappe.db.get_value(
		"Tree Cutting Application",
		{"name": application_id, "workflow_state": "Completed"},
		"*", 
		as_dict=True
	)
	if not data:
		frappe.throw("No completed application found for the given ID")

	return data




@frappe.whitelist()
def download_pass(application_id):
	"""Fetch Tree Cutting Application only if workflow_state is Completed"""
	if not application_id:
		frappe.throw("Application ID is required")

	data = frappe.db.get_value(
		"Tree Cutting Application",
		{"name": application_id, "workflow_state": "Completed"},
		"*", 
		as_dict=True
	)
	if not data:
		frappe.throw("No completed application found for the given ID")

	return data

@frappe.whitelist()
def view_pass_url(file_url):
	return frappe.utils.get_url(file_url)


def _generate_tree_transit_pass(template_path, file_prefix, is_preview=False):
	try:

		base_url = frappe.utils.get_url()
		docname = frappe.form_dict.get("document_name")

		borderimage = f"{base_url}/assets/trade_license/ss.svg"
		logo_url = frappe.db.get_value("Website Settings", "Website Settings", "app_logo")
		logo_photo = f"{base_url}/{logo_url}"
		citizen_url = frappe.db.get_value("Website Settings", "Website Settings","custom_enp_citizen_url")
		# qr_code_image = generate_qr_code(docname, citizen_url)
		language = frappe.form_dict.get("language")

		marriage_data = frappe.form_dict.get("marriage_data")

		if not marriage_data or not docname:
			frappe.throw(_("No data provided"))

		marriage_data = json.loads(marriage_data)

		doc_data = frappe.get_doc("Tree Cutting Application", docname)
		ulb_city = doc_data.select_ulbcity

		ulb_name = frappe.db.get_value("ULB", ulb_city, "ulb_name")
		if ulb_name:
			ulb_name = ulb_name.split()[0]

		# marriage_year = doc_data.date_of_marriage.year

		reg_no = f"{ulb_city}/{ulb_name}/{docname}"

		context = {
			"reg_no": reg_no,
			"borderimage": borderimage,
			"logo_photo": logo_photo,
			# "qr_code": qr_code_image,
			**marriage_data
		}

		html_content = frappe.render_template(
			template_path,
			context
		)

		current_language = frappe.local.lang

		if language:
			frappe.local.lang = current_language



		pdf_data = get_pdf(html_content)

		# if (isinstance(is_preview, str) and "true" in is_preview.lower()) or (isinstance(is_preview, bool) and is_preview):
		#     return base64.b64encode(pdf_data).decode("utf-8")
		if is_preview:
			frappe.local.response.filename = f"Tree Cutting{docname}.pdf"
			frappe.local.response.filecontent = pdf_data
			frappe.local.response.type = "pdf"
			frappe.local.response.headers = {
				"Content-Disposition": f"inline; filename=Tree Cutting{docname}.pdf"
			}
			return

		# if (isinstance(is_preview, str) and "true" in is_preview.lower()) \
		# or (isinstance(is_preview, bool) and is_preview):

		#     return {
		#         "success": True,
		#         "preview_pdf": base64.b64encode(pdf_data).decode("utf-8")
		#     }

				

		file_name = f"{file_prefix}_{docname}.pdf"

		existing_file = frappe.db.get_value("Tree Cutting Application", docname, "file")
		if not existing_file:
			# delete_existing_file(existing_file)
			saved_file = save_file(file_name, pdf_data, "Tree Cutting Application", docname, is_private=1)
			frappe.db.set_value("Tree Cutting Application", docname, "file", saved_file.file_url)


			return {
				"success": True,
				"file_url": saved_file.file_url
			}
		else:
			return {
				"success": True,
				"file_url": existing_file
			}

	except Exception as ex:
		frappe.log_error(frappe.get_traceback(), "pass generation failed")
		frappe.throw(f"Cannot create pass due to: {str(ex)}")



@frappe.whitelist()
def get_or_generate_pass_preview(document_name):
	try:
		existing_file = frappe.db.get_value("Tree Cutting Application", document_name, "file")
		if existing_file and '/' in existing_file:
			absolute_path = Path(frappe.get_site_path(), existing_file.lstrip('/'))
			if absolute_path.exists():
				return {"file_url": existing_file}

		_generate_tree_transit_pass(
			template_path="citizen_services/templates/includes/tree_cutting_pdf_templates/tree_cutting_pass.html",
			file_prefix="tree_cutting",
		)

		new_file = frappe.db.get_value("Tree Cutting Application", document_name, "file")

		if new_file:
			return {"file_url": new_file}

		return {"file_url": None}

	except Exception as e:
		frappe.log_error(frappe.get_traceback(), "Pass Preview Error")
		frappe.throw(f"Error generating Pass preview: {str(e)}")


@frappe.whitelist()
def generate_tree_transit_pass(is_preview=False):

	return _generate_tree_transit_pass(
		template_path="citizen_services/templates/includes/tree_cutting_pdf_templates/tree_cutting_pass.html",
		file_prefix="tree_cutting",
		is_preview=is_preview
	)    


@frappe.whitelist()
def send_sms_otp(mobile, message, template_id):
	response = send_sms(
		recipient=mobile,
		message=message,
		template_id=template_id
	)
	return response


@frappe.whitelist()
def workflow_execute():
	# ----> please check if it required to enqueue job or not
	frappe.enqueue(
		"citizen_services.tree_cutting.doctype.tree_cutting_application.tree_cutting_application.process_tree_cutting_workflow",
		queue="default",
		job_name="Process Tree Cutting Workflow States",
		now=False
	)

	# -----> remove unnessary logging
	frappe.log_error(
		title="Tree Cutting Workflow Patch",
		message="Background job enqueued."
	)



# def process_tree_cutting_workflow():

#     frappe.log_error(
#         title="Tree Cutting Workflow Patch",
#         message="Started Processing..."
#     )

#     try:
#         applications = frappe.db.get_all(
#             "Tree Cutting Application",
#             fields=["name","ulb_name"]
#         )

#         for app in applications:
#             try:
#                 workflow = frappe.db.get_value(
#                     "Tree Cutting ENP 1",
#                     {"name": app.name},
#                     ["zclkapp", "zinspapp", "zgardapp", "zgardrej", "zinsprej", "zclkrej"],
#                     as_dict=True
#                 )

#                 if not workflow:
#                     frappe.log_error(
#                         title=f"Tree Cutting Patch Warning",
#                         message=f"No workflow found for application {app.name}"
#                     )
#                     continue

#                 # Decide workflow state
#                 if workflow.zclkapp and workflow.zinspapp and workflow.zgardapp:
#                     state = "Completed"

#                 elif workflow.zclkapp and workflow.zinspapp and workflow.zgardrej:
#                     state = "Rejected by HOD"

#                 elif workflow.zclkapp and workflow.zinspapp:
#                     state = "Payment Pending"

#                 elif workflow.zclkapp and workflow.zinsprej:
#                     state = "Rejected by Inspector"

#                 elif workflow.zclkapp:
#                     state = "Approved by Clerk"

#                 elif workflow.zclkrej:
#                     state = "Rejected by Clerk"

#                 else:
#                     state = "Pending"
#                 frappe.db.set_value(
#                     "Tree Cutting Application",
#                     app.name,
#                     "workflow_state",
#                     state
#                 )

#                 charges = frappe.db.get_value("Tree Cutting Application Charges",{"ulb_name":app.ulb_name},['application_fees'],as_dict=1)
#                 application_fee = charges.application_fees if charges else 0

#                 frappe.db.set_value(
#                     "Tree Cutting Application",
#                     app.name,
#                     "application_fee",
#                     application_fee
#                 )

#             except Exception:
#                 frappe.log_error(
#                     title=f"Tree Cutting Patch Error for {app.name}",
#                     message=frappe.get_traceback()
#                 )

#         frappe.db.commit()

#         frappe.log_error(
#             title="Tree Cutting Workflow Patch",
#             message="Completed Successfully"
#         )

#     except Exception:
#         frappe.log_error(
#             title="Tree Cutting Workflow Patch - Fatal Error",
#             message=frappe.get_traceback()
#         )
#         raise
