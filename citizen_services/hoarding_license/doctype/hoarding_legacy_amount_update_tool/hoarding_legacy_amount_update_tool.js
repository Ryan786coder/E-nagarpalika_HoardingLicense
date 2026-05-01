// Copyright (c) 2025, SRIT and contributors
// For license information, please see license.txt

 frappe.ui.form.on("Hoarding Legacy Amount Update Tool", {
 	refresh(frm) {
        frm.disable_save();
		frm.fields_dict.generate.$input.addClass('btn-primary');
        sewerage_connection.disable_form(frm);
 	},
    generate(frm) {
        if (frm.doc.category) {
            create_amount_update(frm);
        }
    }
 });

 function create_amount_update(frm) {
	sewerage_connection.show_confirmation_dialog(
		'Confirm Amount Update',
		__('Are you sure you want to update amount? This action cannot be undone.'),
		'Create',
		() => {
			sewerage_connection.save_and_call(frm, "create_amount_update").then(function (r) {
				if (r.message) {
					sewerage_connection.show_completion_dialog(
						'Success',
						__('Bulk Updation has been queued'),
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
