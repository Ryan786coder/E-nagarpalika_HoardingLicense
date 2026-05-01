// Copyright (c) 2025, SRIT and contributors
// For license information, please see license.txt

 frappe.ui.form.on("Hoarding Legacy Data Developer Tool", {
 	refresh(frm) {
        frm.disable_save();
		frm.fields_dict.generate.$input.addClass('btn-primary');
        sewerage_connection.disable_form(frm);
 	},
    generate(frm) {
        if (frm.doc.category) {
            create_application(frm);
        }
    }
 });

 function create_application(frm) {
	sewerage_connection.show_confirmation_dialog(
		'Confirm Bulk Application Creation',
		__('Are you sure you want to create bulk application? This action cannot be undone.'),
		'Create',
		() => {
			sewerage_connection.save_and_call(frm, "create_application").then(function (r) {
				if (r.message) {
					sewerage_connection.show_completion_dialog(
						'Success',
						__('Bulk Application Generation has been queued'),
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