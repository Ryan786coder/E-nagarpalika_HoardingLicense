# Copyright (c) 2025, Sadikur Rahman and contributors
# For license information, please see license.txt

import frappe
from frappe import _
import json
from frappe.model.document import Document
from frappe import cint
from frappe.utils import cint, now, getdate, today, cstr,flt
from frappe import _
from erpnext.accounts.utils import get_fiscal_year
from enp_integration.sms import send_sms
from rental.utils.demand import _get_current_fiscal_year
from rental.utils import _get_last_fiscal_year, mask_string



@frappe.whitelist()
def get_charges_data(ulb, typology, hoarding_type, sub_type):
    rate = frappe.db.get_value("OMD Rate Config", {
        "ulb": ulb,
        "typology": typology,
        "type": hoarding_type,
        "sub_type": sub_type
    }, "amount")

    return {"amount": rate or 0}

@frappe.whitelist()
def get_license_fee_percentage(ulb, typology, hoarding_type, sub_type):
    fee_percentage = frappe.db.get_value("OMD Rate Config", {
        "ulb": ulb,
        "typology": typology,
        "type": hoarding_type,
        "sub_type": sub_type
    }, "license_fee_percentage")

    return {"license_fee_percentage": fee_percentage or 0}


def create_demand_hoarding(doc_id,doc_type,remarks,demand_type):
	doc = frappe.get_doc(doc_type,doc_id)
	demand_date = getdate(now())
	demand_month = demand_date.strftime('%-m')

	fiscal_year = get_fiscal_year(demand_date)[0] if demand_date else None


	# Check if the demand already exists
	existing_demand = frappe.get_all('Hoarding Demand', filters={
		'demand_generation_reference_document': doc.name,
		'month': demand_month,
		'assessment_year': fiscal_year,
		'amount': doc.application_processing_fee
	})

	if existing_demand:
		return

	hoard_demand = frappe.get_doc({
		"doctype":"Hoarding Demand",
		"application_number": doc_id,
		"ulb": doc.ulb,
		"demand_generation_method": demand_type,
        "demand_generation_reference_document": doc_id,
		"amount": doc.application_processing_fee,
		"posting_date": demand_date,
		"month": demand_month,
		"assessment_year": fiscal_year
	})
	hoard_demand.ignore_links = True
	hoard_demand.insert(ignore_permissions=True)

@frappe.whitelist()
def create_comapny_registration_demand(doc_id,doc_type,remarks,demand_type):
	doc = frappe.get_doc(doc_type,doc_id)
	demand_date = getdate(now())
	demand_month = demand_date.strftime('%-m')

	fiscal_year = get_fiscal_year(demand_date)[0] if demand_date else None


	# Check if the demand already exists
	existing_demand = frappe.get_all('Hoarding Demand', filters={
		'demand_generation_reference_document': doc.name,
		'month': demand_month,
		'assessment_year': fiscal_year,
		'amount': doc.total
	})

	if existing_demand:
		return

	hoard_demand = frappe.get_doc({
		"doctype":"Hoarding Demand",
		"application_number": doc_id,
		"ulb": doc.select_ulb,
		"demand_generation_method": demand_type,
        "demand_generation_reference_document": doc_id,
		"amount": doc.total,
		"posting_date": demand_date,
		"month": demand_month,
		"assessment_year": fiscal_year
	})
	hoard_demand.ignore_links = True
	hoard_demand.insert(ignore_permissions=True)

@frappe.whitelist()
def company_registration_demand(ulb, company_application_number):

	# Get all active demands for this company application
	demands = frappe.get_all(
		"Hoarding Demand",
		filters={
			"application_number": company_application_number,
			"ulb": ulb,
			"cleared": 0,
		},
		fields=["name", "amount"]
	)
	
	# Calculate total amount from all demands
	total_amount = sum(flt(demand.amount) for demand in demands)
	
	return total_amount


@frappe.whitelist()
def get_first_owner_details(doc_name):
    doc = frappe.get_doc("Hoarding Company Registration", doc_name)
    if hasattr(doc, 'owners_details') and len(doc.owners_details) > 0:
        first_owner = doc.owners_details[0]
        return {
            'name': first_owner.name1,
            'mobile_number': first_owner.mobile_number,
            'email': first_owner.email,
            'samagra_number': first_owner.samagra_number,
        }
    return None