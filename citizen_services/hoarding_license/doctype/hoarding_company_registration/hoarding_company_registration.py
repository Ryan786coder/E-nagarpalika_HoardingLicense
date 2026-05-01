# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from citizen_services.hoarding_license.api.common_utils import create_comapny_registration_demand
from frappe.utils import cint, now, getdate, flt

class HoardingCompanyRegistration(Document):

    def on_update(self):
        self.update_on_demand_generation()
        self.final_approval()
        
    def update_on_demand_generation(self):
        if not self.get("__islocal"):
            doc_before_save = self.get_doc_before_save()
            if (
                doc_before_save
                and doc_before_save.workflow_state != "Approved by HOD"
                and self.workflow_state == "Approved by Clerk"
            ):
                if flt(self.total) > 0:
                    create_comapny_registration_demand(self.name,"Hoarding Company Registration","Demand Generated From Hoarding Company Application","Company Application Number")
                    self.demand_date = now()
    
    def final_approval(self):
        if not self.get("__islocal"):
            doc_before_save = self.get_doc_before_save()

            if (
                doc_before_save
                and self.workflow_state == "Complete"
            ):
                master_docs = frappe.get_all(
                    "Hoarding License Master",
                    filters={"hoarding_license_application_number": self.name},
                    fields=["name"]
                )

                for m in master_docs:
                    self.db_set("hoarding_registration_id", m.name)
        

    def validate(self):
        # mirror road_cutting validate_attachment behaviour for upload_documents
        if self.from_legacy == 0:
            self.validate_owners_details()
            self.validate_attachment()
        # ensure owners details are present and valid

    # def after_insert(self):
    #     """Create corresponding Hoarding License Master when a new registration is created."""
        # self.create_or_update_license_master()


    def validate_attachment(self):
        attachment_fields = ["upload_documents"]

        for field in attachment_fields:
            invalid = next(
                (child for child in self.get(field, []) if child.mandatory and not child.attachment_action),
                None
            )
            if invalid:
                frappe.throw(
                    frappe._("Please attach the following document: <b>{}</b>".format(getattr(invalid, "attachment_type", "Required Attachment")))
                )

    def validate_owners_details(self):
        """Ensure at least one owner row exists and mandatory fields are filled.
        Child doctype: Hoarding Owners Details with fields name1, mobile_number, email, samagra_number.
        """
        owners = self.get("owners_details") or []
        if not owners:
            frappe.throw(frappe._("Please add at least one row in Owners Details."))

        missing_rows = []
        for idx, row in enumerate(owners, start=1):
            missing = []
            if not getattr(row, "name1", None):
                missing.append("Name")
            if not getattr(row, "mobile_number", None):
                missing.append("Mobile Number")
            if not getattr(row, "samagra_number", None):
                missing.append("Samagra Number")
            if missing:
                missing_rows.append(f"Row #{idx}: " + ", ".join(missing))

        if missing_rows:
            frappe.throw(
                frappe._("Please fill mandatory fields in Owners Details:\n{}".format("\n".join(missing_rows)))
            )

    @frappe.whitelist()
    def fetch_and_set_attachment_data(self, config_list):
        type_arrs = ["upload_documents"]  # ✅ corrected spelling

        for typ, parent in zip(type_arrs, config_list):
            # Fetch from master config table (not child instance)
            attachments = frappe.get_all(
                "Hoarding License Attachment Table",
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

    @classmethod
    @frappe.whitelist()
    def update_workflow_state(cls, docname, action, reason=''):
        """
        Update the workflow state of a Hoarding Company Registration
        
        Args:
            docname (str): Name of the document to update
            action (str): Action to perform (Approve, Reject, Return)
            reason (str, optional): Reason for the action. Defaults to ''.
            
        Returns:
            dict: Status and message of the operation
        """
        try:
            doc = frappe.get_doc("Hoarding Company Registration", docname)
            
            # Update workflow state based on action
            if action.lower() == 'approve':
                doc.workflow_state = 'Approved'
                doc.status = 'Approved'
            elif action.lower() == 'reject':
                doc.workflow_state = 'Rejected'
                doc.status = 'Rejected'
            elif action.lower() == 'return':
                doc.workflow_state = 'Returned'
                doc.status = 'Draft'
            else:
                return {
                    'success': False,
                    'message': f'Invalid action: {action}'
                }
            
            # Add a comment for the action
            if reason:
                doc.add_comment("Workflow", f"{action} - {reason}")
            else:
                doc.add_comment("Workflow", f"{action}ed")
            
            # Save the document
            doc.save(ignore_permissions=True)
            frappe.db.commit()
            
            # Create notification for the user
            if doc.owner:
                frappe.publish_realtime('msgprint', {
                    'title': 'Status Updated',
                    'message': f'Document has been {action.lower()}ed',
                    'indicator': 'green'
                }, user=doc.owner)
            
            return {
                'success': True,
                'message': f'Document {action.lower()}ed successfully',
                'workflow_state': doc.workflow_state
            }
            
        except Exception as e:
            frappe.log_error(
                title='Error updating workflow state',
                message=f"Error in update_workflow_state for {docname}: {str(e)}"
            )
            return {
                'success': False,
                'message': f'Error updating document: {str(e)}'
            }

    @frappe.whitelist()
    def registration_charges_method(self, ulb=None, type_of_registration=None):
        """Fetch registration charges based on ULB and registration type"""
        try:
            if not ulb:
                ulb = self.get('select_ulb')
            if not type_of_registration:
                type_of_registration = self.get('type_of_registration')
                
            if not ulb or not type_of_registration:
                frappe.throw("Please select both ULB and Type of Registration")
            
            charges = frappe.db.get_value(
                "Hoarding Company Registration Charges",
                {"ulb": ulb, "type_of_registration": type_of_registration},
                ["fixed_amount", "gst_charge"],
                as_dict=1
            )
            
            if not charges:
                frappe.throw("No charges found for the selected ULB and Registration Type")
            
            # Calculate GST amount and total
            fixed_amount = float(charges.fixed_amount)
            gst_percentage = float(charges.gst_charge)  # GST percentage (e.g., 18 for 18%)
            gst_amount = (fixed_amount * gst_percentage) / 100
            
            # Update the document fields
            self.registration_charges = fixed_amount
            self.gst = gst_amount
            self.total = fixed_amount + gst_amount
            
            # Save the document
            
            return {
                'registration_charges': self.registration_charges,
                'gst': self.gst,
                'total': self.total
            }
            
        except Exception as e:
            frappe.log_error(
                title='Error fetching registration charges',
                message=f"Error in registration_charges: {str(e)}"
            )
            frappe.throw(f"Error: {str(e)}")