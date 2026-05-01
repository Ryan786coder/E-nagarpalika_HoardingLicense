# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import frappe
from frappe import _, bold
from frappe.query_builder import Order
from frappe.model.document import Document
from frappe.utils import nowdate, getdate, today, flt, now, cstr, cint
from erpnext.accounts.utils import get_fiscal_year
from frappe import render_template
from frappe.utils.pdf import get_pdf
import re
from datetime import datetime, timedelta, date
from frappe.model.mapper import get_mapped_doc
from citizen_services.hoarding_license.api.common_utils import company_registration_demand, get_first_owner_details
from enp_integration.modules.payment import create_payment_request


class HoardingCashDesk(Document):
	def validate(self):
		if self.is_new() and self.upi and self.mode_of_collection == "ULB":
			if self.is_non_company:
				email_id = self.email_id
				ulb = self.ulb
				consumer_name = self.applicant_name
				docname = "Application For Hoarding Registration"
			else:
				email_id = self.owners_details[0].email
				ulb = self.select_ulb
				consumer_name = self.owners_details[0].name1
				docname = "Hoarding Company Registration"
			payment_request = create_payment_request(
                customer_name=consumer_name,
                mobile_no=self.epay_mobile_number,
                amount=self.total_payable,
                email=email_id,
                ref_document=docname,
                ref_name=self.application_id,
                document_type=self.doctype,
                document_name=self.name,
                ulb_code=ulb,
                enp_payment_gateway=self.enp_payment_gateway
            )
			if payment_request.get('status') == "Failed":
				self.set('upi', 0)
				frappe.throw(payment_request.get('message'))
	
 
	@frappe.whitelist()
	def upsert_cash_desk_details(self):
		try:
			if self.application_id:
				if self.is_non_company:
					details = frappe.get_all(
					'Application For Hoarding Registration',
					filters={'name': self.application_id},
					fields=["*"]
					)

					processing_fees = frappe.get_all(
						'Processing Fee Section Details',
						filters={'parent': self.application_id},
						fields=["*"],
						order_by='typology asc'
					)

					deter_license = frappe.get_all(
						'Determination of License Fee',
						filters={'parent': self.application_id},
						fields=["*"],
						order_by='typology asc'
					)

					if not details:
						frappe.throw(f"No details found for Hoarding Application: {self.application_id}")

					row = details[0]

					def safe_set(field, value):
						if value is not None:
							self.set(field, value)

					
					safe_set("ulb", row.get("ulb"))
					safe_set("company_registration_number", row.get("registration_number"))
					safe_set("applicant_name", row.get("applicant_name"))
					safe_set("email_id", row.get("email_id"))
					safe_set("mobile_number", row.get("mobile_number"))
					safe_set("is_the_sign_single_or_double_sided", row.get("is_the_sign_single_or_double_sided"))
					safe_set("type_of_illumination", row.get("type_of_illumination"))
					safe_set("illumination_applied_for", row.get("illumination_applied_for"))
					safe_set("position__location_omd", row.get("position__location_omd"))
					safe_set("street_address", row.get("street_address"))
					safe_set("describe_position_on_the_site__property", row.get("describe_position_on_the_site__property"))
					safe_set("application_processing_fee", row.get("application_processing_fee"))
					safe_set("total_payable", company_registration_demand(self.ulb, self.application_id))
					safe_set("total_amount", company_registration_demand(self.ulb, self.application_id))
					safe_set("is_legacy",row.get("from_legacy"))
			
					safe_set("demand_draft", row.get("demand_draft"))
					safe_set("cheque_from_applicaton", row.get("cheque"))
					safe_set("upload_document", row.get("upload_document"))
			
					safe_set("attach_one", row.get("attach_one"))
					safe_set("attach_two", row.get("attach_two"))
					safe_set("attach_three", row.get("attach_three"))
					safe_set("attach_four", row.get("attach_four"))
					safe_set("attach_five", row.get("attach_five"))
					safe_set("attach_six", row.get("attach_six"))

					
					if processing_fees:
						self.set("table_ukni", [])
						for user in sorted(processing_fees, key=lambda x: (x.get("typology") or "")):
							child = self.append("table_ukni", {})
							child.typology = user.get("typology")
							child.typology_name = user.get("typology_name")
							child.hoarding_type = user.get("hoarding_type")
							child.type_name = user.get("type_name")
							child.sub_type = user.get("sub_type")
							child.sub_type_name = user.get("sub_type_name")
							child.height = user.get("height")
							child.width = user.get("width")
							child.area = user.get("area")
							child.number_of_omds = user.get("number_of_omds")
							child.amount_per_omd = user.get("amount_per_omd")
							child.processing_fees = user.get("processing_fees")
							child.license_fee = user.get("license_fee")
							child.total_amount = user.get("total_amount")

					
					if deter_license:
						self.set("table_lfmt", [])
						for user2 in sorted(deter_license, key=lambda x: (x.get("typology") or "")):
							child2 = self.append("table_lfmt", {})
							child2.typology = user2.get("typology")
							child2.typology_name = user2.get("typology_name")
							child2.type_of_omd = user2.get("type_of_omd")
							child2.type_name = user2.get("type_name")
							child2.location = user2.get("location")
							child2.size = user2.get("size")
							child2.license_fee = user2.get("license_fee")
			
				else:
					try:
						details = frappe.get_doc('Hoarding Company Registration', self.application_id)
						if not details:
							frappe.throw("No details found for Hoarding Company Application: {}".format(self.application_id))

						self.select_ulb = details.select_ulb
						self.ulb = details.select_ulb
						self.company_application_number = details.name
						self.application_id = details.name
						self.type_of_registration = details.type_of_registration
						self.company_name = details.company_name
						self.property_agency_owner_name = details.property_agency_owner_name
						self.gst_number = details.gst_number
						self.is_legacy = details.from_legacy

						first_owner_details = get_first_owner_details(self.application_id)
						if first_owner_details:
							self.applicant_name = first_owner_details.get('name')
							self.mobile_number = first_owner_details.get('mobile_number')

						self.total_payable = company_registration_demand(self.select_ulb, self.application_id)
      
						self.total_amount = company_registration_demand(self.select_ulb, self.application_id)

						self.set('owners_details', [])

						if details.get('owners_details'):
							for owner in details.owners_details:
								self.append('owners_details', {
									'name1': owner.name1,
									'mobile_number': owner.mobile_number,
									'email': owner.email,
									'samagra_number': owner.samagra_number
								})
					except Exception as e:
						frappe.log_error(f"Error loading company registration details: {str(e)}")
						frappe.throw(f"Failed to load company registration details: {str(e)}")
		except Exception as e:
			frappe.log_error(frappe.get_traceback(), "Set Cash Desk Failed")
			return False

	
    
    
	@frappe.whitelist()
	def complete_collection(self):
		self.db_set("payment_status", "Completed")
		self._complete_collection()
		

    
	def _complete_collection(self):
		date = nowdate()
		fiscal_year_name = get_fiscal_year(date=date,as_dict=1).get('name')
		if not date:
				date = today()
		frappe.flags.ignore_permissions = True
		if self.is_non_company == 1:
			is_non_company = 1
			application_number = self.application_id
			serv_name = "Application For Hoarding Registration"
			self.clear_demand(fiscal_year_name=fiscal_year_name,date=date)
			self.application_update()
			if self.is_legacy == 0:
				self.create_hoarding_non_company_master()
		else:
			is_non_company = 0
			application_number = self.application_id
			serv_name = "Hoarding Company Registration"
			self.clear_company_demand()
			self.company_application_update()
			if self.is_legacy == 0:
				self.create_hoarding_company_master()
			

		if self.cash:
			payment_mode = "Cash"
		elif self.cheque:
			payment_mode = "Cheque"
		elif self.pos:
			payment_mode = "POS"
		else:
			payment_mode = "NetBanking"
		
		credit_doc = frappe.get_doc({
			"doctype": "Hoarding Collection",
			"ulb": self.ulb,
			"application_number": application_number,
			"posting_date": date,
			"assessment_year": fiscal_year_name,
			"month": getdate(nowdate()).month,
			"is_non_company": is_non_company,
			"amount": self.total_payable,
			"remark": self.remarks,
			"applicant_name": self.applicant_name,
			"mobile_number": self.mobile_number,
			"reference_doctype": "Hoarding Cash Desk",
			"reference_id": self.name,
			"mode_of_collection": self.mode_of_collection,
			"payment_mode": payment_mode,
			"collection_status": "Completed",
			"service_name" : serv_name
		})
		credit_doc.flags.ignore_links = True
		credit_doc.save(ignore_permissions=True)
		self.db_set("collection_id", credit_doc.name)
		self.db_set("service_name", serv_name)
  
  
	def clear_demand(self, fiscal_year_name, date=None):
		demands = frappe.get_all(
			'Hoarding Demand',
			filters={
				'ulb': self.ulb,
				'application_number': self.application_id,
				'demand_generation_method': 'Hoarding Application Number',
				'demand_generation_reference_document': self.application_id
			},
			pluck='name' 
		)

		for demand_name in demands:
			demand_doc = frappe.get_doc('Hoarding Demand', demand_name)
			demand_doc.cleared = 1
			demand_doc.flags.ignore_links = True
			demand_doc.save(ignore_permissions=True)
			frappe.db.commit()  

	@frappe.whitelist()
	def clear_company_demand(self):
		try:
			demands = frappe.get_all(
				"Hoarding Demand",
				filters={
					"application_number": self.application_id,
					'demand_generation_method': 'Company Application Number',
					"ulb": self.select_ulb,
					"cleared": 0
				},
				fields=["name", "amount"]
			)
			if not demands:
				frappe.msgprint("No uncleared demands found for this application.", alert=True)
				return

			for demand in demands:
				demand_doc = frappe.get_doc("Hoarding Demand", demand.name)
				demand_doc.cleared = 1
				demand_doc.cleared_date = now()
				demand_doc.flags.ignore_links = True
				demand_doc.save(ignore_permissions=True)
				frappe.db.commit()

		except Exception as e:
			frappe.log_error(
				title="Error in hoarding_company_amount_collection",
				message=f"Failed to update demand status: {str(e)}\n\n{frappe.get_traceback()}"
			)
			frappe.throw("Failed to update demand status. Please try again or contact support.")


	def application_update(self):
		doc = frappe.get_doc("Application For Hoarding Registration", self.application_id)
		doc.flags.ignore_validate = True
		doc.db_set("workflow_state", "Payment Collected")
		doc.payment_collected_date = now()
		user_email = frappe.session.user
		user_full_name = frappe.db.get_value(
			"User", frappe.session.user, "full_name"
		)
		doc.approved_by = f"{user_email} / {user_full_name}"
		doc.payment_collected_date = now()
		frappe.flags.ignore_permissions = True
		doc.save()

	def create_hoarding_non_company_master(self):
		master_doc = get_mapped_doc(
			"Application For Hoarding Registration",
			self.application_id,
			{
				"Application For Hoarding Registration": {
					"doctype": "Hoarding Non Company License Master",
				},
			},
			None,
		)

		master_doc.application_number = self.application_id
		#master_doc.connection_date = now()
		master_doc.insert(ignore_permissions=True)
		self.db_set("registration_number", master_doc.name)
  
  
	
	
	def company_application_update(self):
		company_doc = frappe.get_doc("Hoarding Company Registration", self.application_id)
		company_doc.flags.ignore_validate = True
		if company_doc.workflow_state == "Approved by Clerk":
			company_doc.workflow_state="Payment Received"
		frappe.flags.ignore_permissions = True
		company_doc.save()

	def create_hoarding_company_master(self):
		master_doc = get_mapped_doc(
			"Hoarding Company Registration",
			self.application_id,
			{
				"Hoarding Company Registration": {
					"doctype": "Hoarding License Master",
				},
			},
			None,
		)

		master_doc.hoarding_license_application_number = self.application_id
		master_doc.insert(ignore_permissions=True)
		company_doc = frappe.get_doc("Hoarding Company Registration", self.application_id)
		company_doc.hoarding_license_master=master_doc.name
		company_doc.save()


@frappe.whitelist()
def duplicate_receipt_pdf(doc, language, receipt_name=None, office_copy=False):
	lang=language
	if lang:
		frappe.local.lang = lang
	if receipt_name: 
		doc_recipt=receipt_name
	html = render_template("citizen_services/hoarding_license/doctype/hoarding_cash_desk/hoarding_non_company_payment_receipt.html", {"doc": doc,'office_copy':office_copy }, lang)

	# Generate PDF
	pdf = get_pdf(html)

	if pdf:
		# Return PDF as response
		frappe.local.response.filename = "hoarding_payment_receipt.pdf"
		frappe.local.response.filecontent = pdf
		frappe.local.response.type = "download"
	else:
		frappe.throw(_("Pdf Not Generated"))	
