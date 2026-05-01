// Copyright (c) 2025, SRIT and contributors
// For license information, please see license.txt

 frappe.ui.form.on("Hoarding Legacy Certificate Tool", {
 	refresh(frm) {
        frm.disable_save();
		frm.fields_dict.generate.$input.addClass('btn-primary');
        sewerage_connection.disable_form(frm);
 	},
    generate(frm) {
        if (frm.doc.category) {
            create_certificate_path(frm);
        }
    }
 });

 function create_certificate_path(frm) {
	sewerage_connection.show_confirmation_dialog(
		'Confirm Amount Update',
		__('Are you sure you want to create Certificate for Legacy data? This action cannot be undone.'),
		'Create',
		() => {
			sewerage_connection.save_and_call(frm, "create_certificate_path").then(function (r) {
				if (r.message) {
					sewerage_connection.show_completion_dialog(
						'Success',
						__('Bulk Creation has been queued'),
						'Ok',
						() => frappe.set_route('app/hoarding-license')
					);
				}
			}).catch(function () {
				frappe.msgprint(__('Error saving document. Please try again.'));
			});
		}
	);
}
