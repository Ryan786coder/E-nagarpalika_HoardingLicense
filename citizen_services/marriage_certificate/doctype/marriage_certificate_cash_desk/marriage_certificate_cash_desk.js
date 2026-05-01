// Copyright (c) 2025, SRIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Marriage Certificate Cash Desk", {
	async application_id(frm) {
		if (frm.doc.application_id && frm.is_new()) {
			await frm.call({
				method: "upsert_cash_desk_details",
				doc: frm.doc,
				freeze: true,
				freeze_message: __("Loading Cashdesk"),
				callback: function(r) {
					frm.toggle_display("challan", frm.doc.ulb_city_code == "0223" || frm.doc.ulb_city_code == "0465");
				}
			});
		}
	},
	refresh(frm) {
		frm.popupflash = false;
		if(!frm.is_new() && frm.doc.payment_status == "Completed"){
			print_receipts_model(frm)
		}
		if (frm.is_new() && frm.doc.application_id) {
			frm.trigger("application_id");
		}
		if (frm.is_new()){
			frm.set_value("user_id", frappe.session.user)
		}
		if (!frm.is_new()) {
			checkApprovalPopUp(frm);
		}
		frm.disable_save()
        setup_payment_mode_checkboxes_and_triggers(frm);
		handle_button_visibility(frm);
		enp_integration.payment.upi_payment_confirmation(frm);
	},
	confirm(frm) {
		if (!frm.doc.remarks){
			frappe.msgprint({
				title: __("Mandatory"),
				indicator: "red",
				message: __("Please Enter Remarks to Proceed."),
			});
		}
		confirm_payment_collection(frm)
	},
	upi(frm) {
        if (frm.doc.upi) {
            ["cash", "cheque", "pos"].forEach(field => {
                frm.set_value(field, 0)
                refresh_field(field)
            });
            enp_integration.payment.upi_popup(frm.doc.bride_mobile_no, frm.doc.total_amount);
        }
    },
	get_payment_confirmation(frm) {
		if (frm.doc.payment_status == "Completed"){
			property_tax.show_completion_dialog(
				'Notification',
				__('Your payment has been successfully collected.'),
				'Ok',
				() => print_receipts_model(frm)
			);
		}
	},
	cheque_number: function(frm) {
        setup_cheque_number_validation(frm);
    }
});

function setup_cheque_number_validation(frm) {
    setTimeout(() => {
        const $input = frm.fields_dict.cheque_number?.$wrapper?.find('input');
        if (!$input) return;

        // Allow only digits & max 6 digits
        $input.on('input', function () {
            this.value = this.value.replace(/\D/g, ''); 
            if (this.value.length > 6) {
                this.value = this.value.slice(0, 6); 
            }
            frm.set_value('cheque_number', this.value); 
        });

    }, 300);
}

function checkApprovalPopUp(frm) {
	if (frm.doc.cheque == "1" && frm.doc.payment_status != "Completed" && !frm.popupflash) {
		let cheque_dialog = new frappe.ui.Dialog({
			title: __("Cheque Approval"),
			fields: [
				{
					fieldtype: "Date",
					label: __("Approval Date"),
					fieldname: "approval_date",
					reqd: 1
				},
				{
					fieldtype: "Data",
					label: __("Remarks"),
					fieldname: "remarks",
					reqd: 1
				}
			],
			primary_action_label: __("Approve"),
			primary_action(values) {
				if (!values.approval_date || !values.remarks) {
					frappe.msgprint({
						title: __("Mandatory"),
						indicator: "red",
						message: __("Both Approval Date and Remarks are required.")
					});
					return;
				}

				let creation_date = frappe.datetime.str_to_obj(frm.doc.creation.split(" ")[0]); // convert creation to Date
				let approval_date = frappe.datetime.str_to_obj(values.approval_date);

				if (approval_date < creation_date) {
					frappe.msgprint({
						title: __("Invalid Date"),
						indicator: "red",
						message: __("Approval Date cannot be earlier submission date.")
					});
					return;
				}

				frm.set_value("approval_date", values.approval_date);
				frm.set_value("remarks_for_approvalrejection", values.remarks);
				frm.set_value("payment_status", "Completed");
				frm.set_value("is_check_approved", 1)

				frappe.msgprint({
					title: __("Success"),
					indicator: "green",
					message: __("Cheque Approved Successfully.")
				});

				cheque_dialog.hide();

				frappe.call({
					doc: frm.doc,
					method: "complete_collection",
					args: {
						is_cheque: true
					},
					callback: function(r) {
						if (r.message) {
							frm.reload_doc();
						}
					}
				})
			}
		});

		cheque_dialog.$wrapper.find('.modal-footer .btn-primary')
			.removeClass("btn-primary")
			.addClass("btn-success");

		// Add Reject button (red)
		cheque_dialog.set_secondary_action_label(__("Reject"));
		cheque_dialog.set_secondary_action(() => {
			if (!cheque_dialog.get_value("remarks")) {
				frappe.msgprint({
					title: __("Mandatory"),
					indicator: "red",
					message: __("Remarks are required to reject.")
				});
				return;
			}

			frm.set_value("approval_date", cheque_dialog.get_value("approval_date"))
			frm.set_value("remarks_for_approvalrejection", cheque_dialog.get_value("remarks"));
			frm.set_value("payment_status", "Rejected");

			frappe.msgprint({
				title: __("Rejected"),
				indicator: "red",
				message: __("Cheque has been Rejected.")
			});

			frappe.call({
				doc: frm.doc,
				method: "complete_collection",
				callback: function(r) {
					if (r.message) {
						frm.reload_doc();
					}
				}
			})

			cheque_dialog.hide();
		});

		cheque_dialog.$wrapper.find('.modal-footer .btn-secondary')
			.removeClass("btn-secondary")
			.addClass("btn-danger");
		frm.popupflash = true
		cheque_dialog.show();
	}
}

function print_receipts_model(frm) {
	let receipt_dialog = new frappe.ui.Dialog({
		title: __('Receipt Options'),
		static: true,
		fields: [
			{
				fieldtype: 'HTML',
				options: `
					<div style="text-align: center;">
						<button class="btn btn-primary" id="receipt-in-english" style="margin: 5px;">${__('Receipt In English')}</button>
						<button class="btn btn-primary" id="receipt-in-hindi" style="margin: 5px;">${__('Receipt In Hindi')}</button>
						<button class="btn btn-danger" id="close-receipt" style="margin: 5px;">${__('Close')}</button>
					</div>
				`
			}
		]
	});

	receipt_dialog.$wrapper.find('#receipt-in-english').on('click', function () {
		citizen_services.download_pdf(frm.doc.name, frm.doc.application_id); // docname and application id
		frappe.set_route('app/cs-mc-cash-desk');
		receipt_dialog.hide();
	});

	receipt_dialog.$wrapper.find('#receipt-in-hindi').on('click', function () {
		citizen_services.download_pdf(frm.doc.name, frm.doc.application_id, "hi");
		frappe.set_route('app/cs-mc-cash-desk');
		receipt_dialog.hide();
	});

	receipt_dialog.$wrapper.find('#close-receipt').on('click', function () {
		receipt_dialog.hide();
	});

	receipt_dialog.show();
}

function download_whatsapp_receipt(frm){
	enp_integration.whatsapp.receipt_via_whatsapp("ULB ERP",frm.doc.doctype, frm.doc.name, frm.doc.doctype)
}

function confirm_payment_collection(frm) {
	if ((frm.doc.total_amount) <= 0) {
		frappe.msgprint({
			message: __("No Amount to Pay."),
			title: __("No Dues")
		});
		return;
	}

	if (!frm.doc.remarks) {
		frappe.msgprint({
			message: __("Please fill all mandatory fields before proceeding."),
			title: __("Missing Fields")
		});
		return;
	}

	citizen_services.show_confirmation_dialog(
		'Confirm Payment',
		__('Are you sure you want to collect payment of <b>{0}</b>?', [frm.doc.total_amount]),
		'Confirm',
		() => {
			citizen_services.save_and_call(frm, "complete_collection").then(function (r) {
				if (r.message) {
					// Show success notification after payment is successfully collected
					frm.trigger("get_payment_confirmation");
				}
			}).catch(function () {
				// Show an error message if save fails
				frappe.msgprint(__('Error saving document. Please try again.'));
			});
		}
	);
}

const checkboxes = {
	cash: [],
	pos: ['pos_reference_number', 'edc_bank_name', 'bank_card_name', 'card_last_four_digits'],
	cheque: ['cheque_date', 'cheque_number', 'cheque_drawer_name', 'cheque_bank_name'],
	upi: [],
	challan: ['challan_number', 'challan_depositor_name', 'challan_bank_name', 'challan_date', 'receipt_no', 'receipt_date']
};

function setup_payment_mode_checkboxes_and_triggers(frm) {
	
	Object.keys(checkboxes).forEach(checkbox => {
		frm.fields_dict[checkbox].df.onchange = function () {
			// If checkbox is checked, uncheck others
			if (frm.doc[checkbox]) {
				Object.keys(checkboxes).forEach(otherCheckbox => {
					if (otherCheckbox !== checkbox) {
						frm.set_value(otherCheckbox, 0);
					}
				});
			}
			handle_button_visibility(frm);
		};
	});

	Object.values(checkboxes).flat().forEach(field => {
		frm.fields_dict[field].df.onchange = function () {
			handle_button_visibility(frm);
		};
	});
}

function handle_button_visibility(frm) {
    let shouldShowButton = false;

    // Iterate over payment modes
    for (let mode in checkboxes) {
        const checkboxChecked = frm.doc[mode];
        const fields = checkboxes[mode];

        if (checkboxChecked) {
            // Make all associated fields required
            fields.forEach(field => {
                frm.set_df_property(field, 'reqd', 1);
            });

            // Check if all fields are filled
            const allFieldsFilled = fields.every(field => frm.doc[field] && frm.doc[field].toString().trim() !== '');
            if (allFieldsFilled) shouldShowButton = true;

        } else {
            // Uncheck and clear fields, make them optional
            fields.forEach(field => {
                frm.set_value(field, '');
                frm.set_df_property(field, 'reqd', 0);
            });
        }
    }

    // Confirm button visibility
    frm.set_df_property("confirm", "hidden", !shouldShowButton);
    frm.refresh_field('confirm');
}

