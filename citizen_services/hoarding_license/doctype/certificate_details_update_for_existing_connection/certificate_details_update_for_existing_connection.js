// Copyright (c) 2026, SRIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Certificate Details Update for Existing Connection", {
	refresh(frm) {
		frm.disable_save();
		frm.fields_dict.generate.$input.addClass('btn-primary');
		property_tax.disable_form(frm);
	},

	generate(frm) {
		frappe.call({
			method: "citizen_services.hoarding_license.doctype.certificate_details_update_for_existing_connection.certificate_details_update_for_existing_connection.update_child_table",
			freeze: true,
			freeze_message: "Updating Certificates...",
			callback: function(r) {
				if (r.message) {
					frappe.msgprint({
						title: "Success",
						message: r.message,
						indicator: "green"
					});

					// Save current document
					frm.save().then(() => {
						frappe.msgprint(__("Updated Successfully."))
						frm.reload_doc();
					});
				}
			}
		});
	}
});