// Copyright (c) 2025, SRIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Tree Cutting Application", {
	refresh(frm) {
		frm.page.set_title(__("Application for Tree Cutting"));

		// if (!frm.is_new()) {
		// 	if (frm.doc.workflow_state !== "Returned by Clerk") {
		// 		frm.disable_form();
		// 	} else {
		// 		// Re-enable all fields when workflow state = Returned
		// 		$.each(frm.fields_dict, function (fieldname, field) {
		// 			field.df.read_only = 0;
		// 			field.refresh();
		// 		});

		// 		// Also enable form actions
		// 		frm.enable_save();
		// 	}
		// }

		let user_roles = frappe.user_roles;
		if (!frm.is_new()) {
			if (user_roles.includes("Tree Cutting HOD") || frm.doc.workflow_state == "Returned by Clerk") {
				$.each(frm.fields_dict, function (fieldname, field) {
					field.df.read_only = 0;
					field.refresh();
				});
			} else{
				frm.disable_form();
			}
		}


		field_validation(frm);

		frm.page.wrapper.find('.form-tabs .nav-link').on('click', function () {
			let active_tab = $(this).text().trim();
			if (active_tab === "Preview & Final Submission") {
				render_preview_html(frm);
			}
		});

		if (frm.doc.workflow_state == "Payment Success") {
			print_receipts_model(frm)
		}
		if (!frm.is_new()) {
			checkApprovalPopUp(frm);
		}
		setup_payment_mode_checkboxes_and_triggers(frm);
		handle_button_visibility(frm);
		setup_cheque_number_validation(frm);
		frm.disable_save()



		displayApplicationDateTime(frm)
		update_terms_html(frm);
		calculate_total_no_of_trees(frm);
		enp_integration.payment.upi_payment_confirmation(frm);
		hide_actions_for_non_system_manager(frm);

		setTimeout(() => {
			frm.get_field("confirm").$input
				.removeClass("btn-secondary")
				.addClass("btn-primary");
		}, 0);

		// guard_tree_afforestation_tab(frm);


	},
	onload_post_render(frm) {
		// if (!frm.is_new() && frm.doc.workflow_state === "Pending" && !frm.doc.cash && !frm.doc.cheque) {
		//         open_payment_dialog(frm);
		// }

		if (!frm.is_new() && frm.doc.workflow_state === "Pending") {
			open_payment_dialog(frm);
		}

		const ward_fields = ['ward', 'transplant_ward', 'transported_ward'];

		ward_fields.forEach(fieldname => {
			frm.set_query(fieldname, function () {
				return {
					query: "property_tax.controllers.queries.get_ward_filter",
					filters: {
						"ulb_city_code": frm.doc.select_ulbcity
					}
				};
			});
		});
		hide_actions_for_non_system_manager(frm);
	},
	async ward(frm) {
		let zone = (
			await frappe.db.get_value(
				"ULB Ward Zone Mapping",
				{ ulb_city_code: frm.doc.select_ulbcity, ward: frm.doc.ward },
				"zone"

			)
		).message.zone;
		if (zone) {
			frm.set_value("zone", zone);
		}

		let colony = (
			await frappe.db.get_value(
				"ULB Ward Zone Mapping",
				{ ulb_city_code: frm.doc.select_ulbcity, ward: frm.doc.ward, zone: frm.doc.zone },
				"colony"
			)
		).message.colony;
		if (!frm.doc.colony && colony) {
			frm.set_value("colony", colony);
		}
	},
	async transplant_ward(frm) {
		let transplant_zone = (
			await frappe.db.get_value(
				"ULB Ward Zone Mapping",
				{ ulb_city_code: frm.doc.select_ulbcity, ward: frm.doc.transplant_ward },
				"zone"

			)
		).message.zone;
		if (transplant_zone) {
			frm.set_value("transplant_zone", transplant_zone);
		}
	},
	async transported_ward(frm) {
		let transported_zone = (
			await frappe.db.get_value(
				"ULB Ward Zone Mapping",
				{ ulb_city_code: frm.doc.select_ulbcity, ward: frm.doc.transported_ward },
				"zone"

			)
		).message.zone;
		if (transported_zone) {
			frm.set_value("transported_zone", transported_zone);
		}
	},

	confirm(frm) {
		const termsCheckbox = document.getElementById("terms-checkbox");
		if (!termsCheckbox || !termsCheckbox.checked) {
			frappe.throw("You must agree to the Terms and Conditions before confirming the application.(Tree & Afforestation)");
			return;
		}
		//At least one must be checked
		if(frm.doc.type_of_service == "Tree Cutting/Tree Trimming/Tree Transplant"){
			if (!frm.doc.pay_to_ulb_for_afforestation && !frm.doc.afforestation_proposed_by_self) {
				frappe.throw(
					__("Please select at least one option: Pay to ULB for Afforestation OR Afforestation Proposed by Self.(Compensatory Afforestation)")
				);
			}
		}

		if (frm.is_new()) {
			frm.save().then(() => {
				if (frm.doc.workflow_state === "Pending") {
					open_payment_dialog(frm);
				}
			})
		}
		if (frm.doc.workflow_state === "Returned by Clerk") {
			confirm_payment_collection(frm);
		}
		frappe.confirm(
			__('Are you sure you want to proceed?'),
			() => {
				// YES clicked
				if (frappe.user_roles.includes('Tree Cutting HOD')) {
					frm.save();
				}
			},
			() => {
				// NO clicked → do nothing
			}
		);
	},

	onload(frm) {
		//render preview button and terms and condition
		render_html_fields(frm);
		frm.set_df_property("total_no_of_trees", "read_only", 1);
	},

	pay_to_ulb_for_afforestation(frm) {
		update_terms_html(frm);
		if (frm.doc.pay_to_ulb_for_afforestation) {
			frm.set_value('afforestation_proposed_by_self', 0);
		}
		// set_mandatory_onload(frm)
	},
	afforestation_proposed_by_self(frm) {
		if (frm.doc.afforestation_proposed_by_self) {
			frm.set_value('pay_to_ulb_for_afforestation', 0);
			update_terms_html(frm);
		}
		// set_mandatory_onload(frm)
		load_attachments(frm)
	},
	get_payment_confirmation(frm) {
		// checkApprovalPopUp(frm);
		property_tax.show_completion_dialog(
			'Notification',
			__('Your payment has been successfully collected.'),
			'Ok',
			() => {
				frm.reload_doc();
				print_receipts_model(frm)
			}
		);
	},

	cheque_number: function (frm) {
		setup_cheque_number_validation(frm);
	},
	select_ulbcity: async function (frm) {
		if (!frm.doc.select_ulbcity) return;

		// 🔍 Fetch the corresponding ULB name or code
		const ulb_code = frm.doc.select_ulbcity;

		// Fetch from Tree Cutting Application Charges
		frappe.call({
			method: "frappe.client.get_list",
			args: {
				doctype: "Tree Cutting Application Charges",
				filters: { ulb_code: ulb_code },
				fields: ["application_fees"],
				limit_page_length: 1
			},
			callback: function (r) {
				if (r.message && r.message.length > 0) {
					const charge = r.message[0];
					frm.set_value("application_fee", charge.application_fees || 0);
					frappe.show_alert({
						message: __("Application fee set to ₹" + charge.application_fees),
						indicator: "green"
					});
				} else {
					frm.set_value("application_fee", 0);
					frappe.msgprint({
						title: __("No Charges Found"),
						message: __("No application fee found for the selected ULB."),
						indicator: "red"
					});
				}
			}
		});
	},
	// before_save_and_next(frm) {

	// 	const currentTab = frm.page.wrapper
	// 		.find('.form-tabs .nav-link.active')
	// 		.text()
	// 		.trim();
	// 	if (currentTab === "Tree & Afforestation") {
	// 		if (!frm.doc.compensatory_condition) {
	// 			frappe.throw("Please select a Compensatory Afforestation option.");
	// 		} else if (!frm.doc.html_terms) {
	// 			frappe.throw("Please accept the terms & conditions.");
	// 		}
	// 	}

	// 	console.log("before_save_and_next called ......", currentTab)
	// }



	requesting_authority(frm){
		// // Fetch default attachment data when form is new
		// let attachment_fields = ["document_attachment", "attachments_documents", "public_private_attachment"];

		// // 🟦 Disable add/delete for both child tables
		// attachment_fields.forEach(field_name => {
		// 	frm.set_df_property(field_name, "cannot_add_rows", true);
		// 	frm.set_df_property(field_name, "cannot_delete_rows", true);
		// });
		// if (frm.is_new()) {
		// 	frappe.call({
		// 		doc: frm.doc,
		// 		method: "fetch_and_set_attachment_data",
		// 		args: {
		// 			config_list: [
		// 				"Tree Cutting Application Attachments",
		// 				"Application Attachment Tab",
		// 				"Public Private Attachment"
		// 			],
		// 			requesting_authority: frm.doc.requesting_authority,
		// 		},
		// 		callback: function (r) {
		// 			if (!r.exc) {
		// 				// Refresh both child tables
		// 				attachment_fields.forEach(field_name => {
		// 					frm.refresh_field(field_name);
		// 				});

		// 			} else {
		// 				console.error("Error loading attachments:", r.exc);
		// 			}
		// 		}
		// 	});
		// }

		load_attachments(frm)
	}
});


function load_attachments(frm) {

	let attachment_fields = ["document_attachment", "attachments_documents", "public_private_attachment"];

	// 🟦 Disable add/delete for both child tables
	attachment_fields.forEach(field_name => {
		frm.set_df_property(field_name, "cannot_add_rows", true);
		frm.set_df_property(field_name, "cannot_delete_rows", true);
	});

    frappe.call({
        doc: frm.doc,
        method: "fetch_and_set_attachment_data",
        args: {
            config_list: [
                "Tree Cutting Application Attachments",
                "Application Attachment Tab",
                "Public Private Attachment"
            ],
            requesting_authority: frm.doc.requesting_authority,
			afforestation_proposed_by_self :frm.doc.afforestation_proposed_by_self
        },
        callback: function (r) {
            if (!r.exc) {

                let attachment_fields = [
                    "attachments_documents",
                    "document_attachment",
                    "public_private_attachment"
                ];

                attachment_fields.forEach(field_name => {
                    frm.set_df_property(field_name, "cannot_add_rows", true);
                    frm.set_df_property(field_name, "cannot_delete_rows", true);
                    frm.refresh_field(field_name);
                });
            }
        }
    });
}


/////////////////////////////////////////////////////////
function hide_actions_for_non_system_manager(frm) {
	if (frappe.user.has_role('System Manager')) {
		return;
	}
	// Delay required because actions load async
	setTimeout(() => {
		// Clear frappe actions
		frm.page.clear_actions_menu();
		frm.page.clear_primary_action();
		frm.page.clear_secondary_action();

		// HARD hide Actions dropdown (DOM level)
		frm.page.wrapper
			.find('[data-page-actions]')
			.hide();

	}, 300);
}

function displayApplicationDateTime(frm) {
	if (frm.is_new()) {
		const now = frappe.datetime.now_datetime();
		const [date_part, time_part] = now.split(" ");
		const [yyyy, mm, dd] = date_part.split("-");
		const formatted_date = `${dd} / ${mm} / ${yyyy}`;

		let [hours, minutes, seconds] = time_part.split(":");
		let period = "AM";
		hours = parseInt(hours);
		if (hours >= 12) {
			period = "PM";
			if (hours > 12) hours -= 12;
		} else if (hours === 0) {
			hours = 12;
		}
		const time_12hr = `${hours}:${minutes}:${seconds} ${period}`;
		frm.dashboard.clear_headline();
		frm.dashboard.set_headline(`
            <div style="color: #212529; margin-left: 2px;">
                Application Date & Time: 
                <span style="color: #007bff;">${formatted_date}</span> 
                <span style="color: #007bff;">${time_12hr}</span>
            </div>
        `);
	}
}

// function set_mandatory_onload(frm, checked = false) {

// 	frm.doc.__onload = frm.doc.__onload || {};

// 	if (frm.doc.pay_to_ulb_for_afforestation || frm.doc.afforestation_proposed_by_self) {
// 		frm.doc.__onload.compensatory_condition = true;
// 	} else {
// 		frm.doc.__onload.compensatory_condition = false;
// 	}

// 	if (checked) {
// 		frm.doc.__onload.html_terms = true;
// 	} else {
// 		frm.doc.__onload.html_terms = false;
// 	}

// 	console.log("onload", frm.doc.__onload);
// }

// function guard_tree_afforestation_tab(frm) {
// 	frm.page.wrapper
// 		.find('.btn-primary')
// 		.off('click.tree_afforestation_guard')
// 		.on('click.tree_afforestation_guard', function (e) {

// 			const active_tab = frm.page.wrapper
// 				.find('.form-tabs .nav-link.active')
// 				.text()
// 				.trim();

// 			// Guard only Attachments tab
// 			if (active_tab !== "Attachments") {
// 				return;
// 			}

// 			const doc = frm.doc.__onload || {};

// 			if (!doc.compensatory_condition || !doc.html_terms) {

// 				e.preventDefault();
// 				e.stopImmediatePropagation();
// 				e.stopPropagation();

// 				if (!doc.compensatory_condition) {
// 					frappe.msgprint({
// 						message: __("Please select a Compensatory Afforestation option."),
// 						indicator: "red"
// 					});
// 				} else if (!doc.html_terms) {
// 					frappe.msgprint({
// 						message: __("Please accept the terms & conditions."),
// 						indicator: "red"
// 					});
// 				}

// 				//Switch back to Tree & Afforestation tab

// 				frm.page.wrapper
// 					.find('.form-tabs .nav-link')
// 					.filter(function () {
// 						return $(this).text().trim() === "Tree & Afforestation";
// 					})
// 					.trigger('click');


// 				return false;
// 			}
// 		});
// }

// function get_active_tab(frm) {
//     return frm.page.wrapper
//         .find('.form-tabs .nav-link.active')
//         .text()
//         .trim();
// }







function render_html_fields(frm) {
	var htmlTermElement = frm.get_field("html_term");
	if (htmlTermElement) {
		var isNewForm = frm.is_new(); //form is new so default it will unchecked otherwise checked
		htmlTermElement.html(`
            <p>
                <input type="checkbox" id="terms-checkbox" style="margin-right: 10px;" ${isNewForm ? '' : 'checked'}>
                I hereby declare that the particulars given in this application form are true and correct to the best of my knowledge and belief.</p> 
				<p style="padding-left:20px;">I further affirm that no information has been hidden or misrepresented.
            </p>
			<p style="padding-left:20px;">
				I also confirm that I will plant the required compensatory trees and maintain them as instructed and explained by the Tree Officer while granting permission.
		
				<p style="text-align:center">OR</p>
				
				<p style="padding-left:20px;">I confirm that, as per the instructions given by the Tree Officer, I will deposit the amount (in Rupees) per tree as prescribed by the Municipal Corporation towards compensatory plantation.
				</p>
				<p style="padding-left:20px;">I agree to pay the amount for processing of this application & as set by the ULB under which this application jurisdiction is applicable.
				</p>
				<p style="padding-top:20px;padding-left:20px;">
					Please Pay Processing Fee of Rs. 100/- for Tree Cutting/Tree Trimming Application.
				</p>
			</p>
        `);
		document.getElementById("terms-checkbox").addEventListener("change", function (event) {
			// Validate mandatory fields before allowing checkbox to be checked
			let meta = frappe.get_meta(frm.doc.doctype);
			let missingFields = [];
			var allFieldsValid = true;

			meta.fields.forEach((value) => {
				if (!["Section Break", "Column Break"].includes(value.fieldtype)) {
					// Check if the field is required, visible, and empty
					if (value.reqd && value.hidden == 0 && !frm.doc[value.fieldname]) {
						allFieldsValid = false;
						missingFields.push(value.label);
					}

				}
			});

			// If all fields are valid, allow checkbox to be checked, otherwise show a message
			if (!allFieldsValid) {
				event.preventDefault();
				frappe.msgprint({
					title: __('Missing Fields'),
					message: __('Please fill in the following mandatory fields:') + '<br><br>' + missingFields.join('<br>'),
					indicator: 'red'
				});
				this.checked = false;
				frm.termsChecked = false;
			} else {
				frm.termsChecked = this.checked;
			}
		});
		// setTimeout(() => {
		//     $(".nav-link").on("click", function (e) {
		//         if (!frm.termsChecked) {
		//             e.preventDefault();
		//             frappe.msgprint({
		//                 title: __("Declaration Required"),
		//                 message: __("Please accept the declaration checkbox before proceeding."),
		//                 indicator: "orange"
		//             });
		//         }
		//     });
		// }, 300);
		$(document).on("change", "#terms-checkbox", function () {
			const checked = this.checked ? 1 : 0;
			// set_mandatory_onload(frm, checked)
			// // frm.set_value("accept_terms", checked);
			// // frm.doc__onload.accept_terms  = accept_terms

		});


	}

}



function update_terms_html(frm) {
	const htmlTermElement = frm.get_field("pay_to_ulb");
	if (!htmlTermElement) return;
	const isChecked = frm.doc.pay_to_ulb_for_afforestation === 1;
	if (isChecked) {
		htmlTermElement.$wrapper.html(`
            <div style="
                background-color: #fff8dc;
                border-left: 4px solid #ffe58f;
                padding: 10px 15px;
                margin-top: 10px;
                margin-bottom: 10px;
                border-radius: 4px;
                font-size: 14px;
                color: #333;
            ">
                If land is not available for compensatory plantation, willingness of the applicant to contribute as determined by ULB per tree.
            </div>
        `);
	} else {
		htmlTermElement.$wrapper.html("");
	}
}


///////////////////////////////////////// review ///////////////////////////

function render_review_section(frm) {
	let pubilc_sector_fields = "";
	let private_sector_fields = "";
	let citizen_extra_fields = "";
	let tree_transpalnt = "";
	let tree_cutting = "";
	let affrorestation = "";
	let ulb_for_afforestation = "";

	if (frm.doc.requesting_authority === "Citizen") {
		citizen_extra_fields += render_details_block("Alternate Mobile Number", frm.doc.alternate_mobile_no);
		citizen_extra_fields += render_details_block("Email Address", frm.doc.email_address);
	}
	else if (frm.doc.requesting_authority === "Public Sector") {
		pubilc_sector_fields += `
		<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Department Details</h5>
		<div class="row mb-3">
			${render_details_block("Organisation Name", frm.doc.organisation_name)}
			${render_details_block("Department Name", frm.doc.department_name)}
			${render_details_block("Contact Person", frm.doc.contact_person)}
		</div>
		<hr/>
	`;

	}
	else if (frm.doc.requesting_authority === "Private Sector") {
		private_sector_fields += `
		<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Company Details</h5>
		<div class="row mb-3">
			${render_details_block("Company Name", frm.doc.company_name)}
			${render_details_block("GST Number", frm.doc.gst_number)}
		</div>
		<hr/>
		<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Company Address</h5>
		<div class="row mb-3">

			${render_details_block("Address", frm.doc.applicant_address)}
			${render_details_block("Landmark", frm.doc.applicant_landmark)}
			${render_details_block("Pin Code", frm.doc.office_pin_code)}

		</div>
		<hr/>
	`;
	}

	if (frm.doc.type_of_service === "Tree Transit") {
		tree_transpalnt += `
			<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Details of Location where forest produce is stored</h5>
			<div class="row mb-3">
				${render_details_block("Address", frm.doc.transplant_address)}
				${render_details_block("Ward", frm.doc.transplant_ward)}
				${render_details_block("Zone", frm.doc.transplant_zone)}
				${render_details_block("District", frm.doc.transplant_district)}
			</div>
			<hr/>
			<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Details of Destination where forest produce is to be Transported</h5>
			<div class="row mb-3">
				${render_details_block("Address", frm.doc.transported_address)}
				${render_details_block("Ward", frm.doc.transported_ward)}
				${render_details_block("Zone", frm.doc.transported_zone)}
				${render_details_block("District", frm.doc.transported_district)}
			</div>
			<hr/>
			<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Details of Vehicle</h5>
			<div class="row mb-3">
				${render_details_block("Type of Vehicle", frm.doc.type_of_vehicle)}
				${render_details_block("Registration No.", frm.doc.registration_no)}
				${render_details_block("No. of Trip Required", frm.doc.no_of_trip_required)}
				${render_details_block("Make/Model", frm.doc.makemodel)}
				${render_details_block("Proposed Date of Transport", frm.doc.proposed_date_of_transport)}
			</div>
			<hr/>
			<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Timber Details</h5>
			<div class="row mb-3">
				${render_timber_details_child(frm)}
			</div>
			<hr/>
			<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Wood Details</h5>
			<div class="row mb-3">
				${render_wood_details_child(frm)}
			</div>
			<hr/>
		`;
	} else if (frm.doc.type_of_service === "Tree Cutting/Tree Trimming/Tree Transplant") {
		tree_cutting += `
			<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Tree Details</h5>
			<div class="row mb-3">
				${render_details_block("Total No. of Trees", frm.doc.total_no_of_trees)}
			</div>
			<hr/>
			<div class="row mb-3">
				${render_tree_details_child(frm)}
			</div>
			<hr/>
		`
		if (frm.doc.afforestation_proposed_by_self === 1) {
			affrorestation += `
				<h5 class="fw-semibold mb-2" style="color:#0d6efd;"></h5>
				<div class="row mb-3">
					${render_details_block("Compensatory Afforestation", "Afforestation Proposed by Self")}
				</div>
				<hr/>
				<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Land Details for Compensatory Plantation</h5>
				<div class="row mb-3">
					${render_details_block("Location of Sale", frm.doc.location_of_sale)}
					${render_details_block("Area Available for Planting(in sqm)", frm.doc.area_available_for_planting)}
					${render_details_block("Nature of Ownership of Land", frm.doc.nature_of_ownership_of_land)}
				</div>
				<hr/>
			`
		} else if (frm.doc.pay_to_ulb_for_afforestation === 1) {
			ulb_for_afforestation += `
				<h5 class="fw-semibold mb-2" style="color:#0d6efd;"></h5>
				<div class="row mb-3">
					${render_details_block("Compensatory Afforestation", "Pay to ULB for Afforestation")}
				</div>
				<p>If land is not available for compensatory plantation, willingness of the applicant to contribute as determined by ULB per tree. </p>
				<hr/>
			`

		}
	}

	return `
	<div class="preview-container" style="font-size:14px; line-height:1.6;">
		<!-- Header -->
		<div>
			<h4 style="text-align:center;color:#0d6efd; font-weight:600;">Preview</h4>
		</div>
		<hr/>
		<div class="row mb-3">
		${render_details_block("City/ULB", [frm.doc.select_ulbcity, frm.doc.ulb_name].filter(Boolean).join(" "))}
		${render_details_block("Requesting Authority", frm.doc.requesting_authority)}
		${render_details_block("Type of Service", frm.doc.type_of_service)}

		</div>

		<hr/>

		<!-- Applicant Details -->
		<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Applicant Details</h5><hr/>
		<div class="row mb-3">
			${render_details_block("First Name", frm.doc.first_name)}
			${render_details_block("Middle Name", frm.doc.middle_name)}
			${render_details_block("Last Name", frm.doc.last_name)}
		</div>
		<hr/>

		<!-- Contact Details -->
		<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Conatct Details</h5><hr/>
		<div class="row mb-3">	
			${render_details_block("Mobile Number", frm.doc.mobile_number)}
			${render_details_block("Alternate Mobile Number", frm.doc.alternate_mobile_no)}
			${render_details_block("Email Address", frm.doc.email_address)}
		</div>
		<hr/>

		<!-- Address Details -->
		<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Address Details</h5><hr/>
		<div class="row mb-3">
			${render_details_block("Address", frm.doc.address)}
			${render_details_block("Landmark", frm.doc.landmark)}
			${render_details_block("Pin Code", frm.doc.pin_code)}
		</div>

		<hr/>
		${pubilc_sector_fields}
		${private_sector_fields}
		
		<!-- Service Address Detail -->
		<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Service Address Detail</h5>
		<div class="row mb-3">
		${render_details_block("House/Plot No.", frm.doc.houseplot_no)}
		${render_details_block("Road Name", frm.doc.road_name)}
		${render_details_block("Colony", frm.doc.colony_name)}
		${render_details_block("Ward", frm.doc.ward)}
		</div>
		<div class="row mb-3">
		${render_details_block("Zone", frm.doc.zone)}
		${render_details_block("District", frm.doc.district)}
		${render_details_block("Khasra No.", frm.doc.khasra_no)}
		${render_details_block("Patwari Halka No.", frm.doc.patwari_halka_no)}
		</div>

		<hr/>
		
		${tree_transpalnt}
		${tree_cutting}
		${affrorestation}
		${ulb_for_afforestation}

		<!-- Attachments -->
		<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Attachments</h5>
		<div class="row mb-2">
		${render_attachments_child(frm)}
		</div>
	</div>`;
};


// 🟦 Utility for showing a label + value (quarter width)
let render_details_block = (label, value) => {
	return `<div class="col-md-3 mb-2">
		<span class="text-muted">${label} :</span> 
		<strong>${value || ""}</strong>
	</div>`;
};

// 🟦 Utility for full-width fields (like Description of Work)
let render_details_full = (label, value) => {
	return `<div class="col-12 mb-2">
		<span class="text-muted">${label} :</span> 
		<strong>${value || ""}</strong>
	</div>`;
};

// 🟦 Utility for attachments
let render_attachment = (label, file_url) => {
	return `
		<div class="col-12 mb-2 d-flex justify-content-between align-items-center">
			<span class="text-muted">${label} :</span>
			<span class="fw-semibold">
			<a href="${file_url}" target="_blank" style="color:#0d6efd;">
				${file_url.split("/").pop()}
			</a>
			</span>
		</div>`;
};



/// Render attachments dynamically from child table
let render_attachments_child = (frm) => {
	// If both tables are empty
	if ((!frm.doc.attachments_documents || frm.doc.attachments_documents.length === 0) &&
		(!frm.doc.document_attachment || frm.doc.document_attachment.length === 0) &&
		(!frm.doc.public_private_attachment || frm.doc.public_private_attachment.length === 0)) {
		return `<div class="col-12"><p class="text-muted">No attachments available.</p></div>`;
	}

	// Combine both child tables into a single list
	let all_attachments = [
		...(frm.doc.attachments_documents || []),
		...(frm.doc.document_attachment || []),
		...(frm.doc.public_private_attachment || [])
	];

	//  Map and render attachments
	const html = all_attachments
		.map(row => {
			let file_url = row.attachment || row.attachment_action;
			if (!file_url) return "";
			return render_attachment(row.document_name || row.attachment_type, file_url);
		})
		.join("");

	// If nothing valid found
	if (!html.trim()) {
		return `<div class="col-12"><p class="text-muted">No valid attachments available.</p></div>`;
	}

	return html;
};


// Render Timber Details Child Table
function render_timber_details_child(frm) {
	if (!frm.doc.timber_details || frm.doc.timber_details.length === 0) {
		return `<div class="col-12"><p class="text-muted">No timber details available.</p></div>`;
	}

	let rows = frm.doc.timber_details.map((row, i) => {
		return `
				<tr>
					<td>${i + 1}</td>
					<td>${row.species || ""}</td>
					<td>${row.type_of_produce_timber || ""}</td>
					<td>${row.length || ""}</td>
					<td>${row.girth || ""}</td>
				</tr>`;
	}).join("");

	return `
			<div class="col-12">
				<table class="table table-bordered table-sm">
					<thead class="table-light">
						<tr>
							<th style="width: 5%;">Sr.</th>
							<th>Species</th>
							<th>Type of Produce Timber</th>
							<th>Length(m)</th>
							<th>Girth(1.37m above the ground)</th>
						</tr>
					</thead>
					<tbody>${rows}</tbody>
				</table>
			</div>`;
}

//  Render wood Details Child Table
function render_wood_details_child(frm) {
	if (!frm.doc.wood_details || frm.doc.wood_details.length === 0) {
		return `<div class="col-12"><p class="text-muted">No Wood details available.</p></div>`;
	}

	let rows = frm.doc.wood_details.map((row, i) => {
		return `
				<tr>
					<td>${i + 1}</td>
					<td>${row.species || ""}</td>
					<td>${row.type_of_produce_wood || ""}</td>
					<td>${row.width || ""}</td>
					<td>${row.volume || ""}</td>
				</tr>`;
	}).join("");

	return `
			<div class="col-12">
				<table class="table table-bordered table-sm">
					<thead class="table-light">
						<tr>
							<th style="width: 5%;">Sr.</th>
							<th>Species</th>
							<th>Type of Produce Wood</th>
							<th>Width(qt)</th>
							<th>Volume(M3)</th>
						</tr>
					</thead>
					<tbody>${rows}</tbody>
				</table>
			</div>`;
}


// Render tree Details Child Table
function render_tree_details_child(frm) {
	let render_attachment_link = (file_url) => {
		if (!file_url) return '-';

		const file_name = file_url.split('/').pop();
		return `
				<a href="${file_url}" target="_blank" style="color:#0d6efd;">
					${file_name}
				</a>
			`;
	};

	if (!frm.doc.items || frm.doc.items.length === 0) {
		return `<div class="col-12"><p class="text-muted">No Tree details available.</p></div>`;
	}

	let rows = frm.doc.items.map((row, i) => {
		return `
				<tr>
					<td>${i + 1}</td>
					<td>${row.type_of_service || ""}</td>
					<td>${row.species || ""}</td>
					<td>${row.noof_tree || ""}</td>
					<td>${row.condition_of_tree || ""}</td>
					<td>${row.reason_of_tree_cutting || ""}</td>
					<td>${row.girth || ""}</td>
					<td>${render_attachment_link(row.attachment_action)}</td>
				</tr>`;
	}).join("");

	return `
			<div class="col-12">
				<table class="table table-bordered table-sm">
					<thead class="table-light">
						<tr>
							<th style="width: 5%;">Sr.</th>
							<th>Type of Service</th>
							<th>Species</th>
							<th>No. of Tree</th>
							<th>Condition of Tree</th>
							<th>Reason of Tree Cutting</th>
							<th>Girth(1.37m above the ground)</th>
							<th>Attachment</th>
						</tr>
					</thead>
					<tbody>${rows}</tbody>
				</table>
			</div>`;
}


function render_preview_html(frm) {
	// Get your HTML container field
	let htmlField = frm.fields_dict.review_html;
	if (!htmlField) return;

	// Generate HTML using your function
	let previewHTML = render_review_section(frm);

	// Render it inside the field
	htmlField.$wrapper.html(previewHTML);
}



frappe.ui.form.on("Tree Items", {  // child table doctype name
	noof_tree(frm) {
		calculate_total_no_of_trees(frm);
	},

});

function calculate_total_no_of_trees(frm) {
	let total = 0;
	(frm.doc.items || []).forEach(row => {
		total += flt(row.noof_tree);
	});

	frm.set_value("total_no_of_trees", total);
}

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
	if (frm._cheque_popup_opened) return;
	if (frm.doc.cheque == "1" && frm.doc.payment_status != "Completed") {
		frm._cheque_popup_opened = true;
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

				frm.set_value("approval_date", values.approval_date);
				frm.set_value("remarks_for_approvalrejection", values.remarks);
				frm.set_value("payment_status", "Completed");
				frm.set_value("is_cheque_approved", 1)

				frappe.msgprint({
					title: __("Success"),
					indicator: "green",
					message: __("Cheque Approved Successfully.")
				});

				cheque_dialog.hide();

			}
		});

		cheque_dialog.$wrapper.find('.modal-footer .btn-primary')
			.removeClass("btn-primary")
			.addClass("btn-success");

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

			cheque_dialog.hide();
		});

		// Style Reject button (red)
		cheque_dialog.$wrapper.find('.modal-footer .btn-secondary')
			.removeClass("btn-secondary")
			.addClass("btn-danger");

		cheque_dialog.show();
	}
}

let receipt_dialog; // define globally or outside the function if reused

function print_receipts_model(frm) {
	// Prevent multiple dialogs
	if (receipt_dialog && !receipt_dialog.$wrapper.hasClass('hidden')) {
		return;
	}

	// Create dialog only once
	if (!receipt_dialog) {
		receipt_dialog = new frappe.ui.Dialog({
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

		// Attach events only once
		receipt_dialog.$wrapper.on('click', '#receipt-in-english', function () {
			frappe.call({
				method: "frappe.client.get_value",
				args: {
					doctype: "Tree Cutting Application",
					filters: { "name": frm.doc.name },
					fieldname: "name"
				},
				callback: function (r) {
					if (r && r.message && r.message.name) {
						window.open(
							`/api/method/citizen_services.tree_cutting.page.tree_cutting_cash_de.download_duplicate_receipt?name=${r.message.name}`,
							"_blank"
						);
					} else {
						frappe.msgprint(__("No matching record found in Tree Cutting Collection for this Application ID."));
					}
				}
			});
			receipt_dialog.hide();
		});

		receipt_dialog.$wrapper.on('click', '#receipt-in-hindi', function () {
			frappe.call({
				method: "frappe.client.get_value",
				args: {
					doctype: "Tree Cutting Application",
					filters: { "name": frm.doc.name },
					fieldname: "name"
				},
				callback: function (r) {
					if (r && r.message && r.message.name) {
						window.open(
							`/api/method/citizen_services.tree_cutting.page.tree_cutting_cash_de.download_Hindi_duplicate_receipt?name=${r.message.name}`,
							"_blank"
						);
					} else {
						frappe.msgprint(__("No matching record found in Tree Cutting Collection for this Application ID."));
					}
				}
			});
			receipt_dialog.hide();
		});

		receipt_dialog.$wrapper.on('click', '#close-receipt', function () {
			receipt_dialog.hide();
		});
	}

	// Show the dialog
	receipt_dialog.show();
}

function download_whatsapp_receipt(frm) {
	enp_integration.whatsapp.receipt_via_whatsapp("ULB ERP", frm.doc.doctype, frm.doc.name, frm.doc.doctype)
}

function confirm_payment_collection(frm) {

	// frm.refresh_fields();

	frm.call({
		doc: frm.doc,
		method: "payment_already_done",
		args: {
			application_id: frm.doc.name
		},
		callback: function (res) {
			if (res.message) {
				frappe.msgprint({
					message: __("Payment is already completed for this application.")
				});
				frm.reload_doc();

			} else {

				citizen_services.show_confirmation_dialog(
					'Confirm Payment',
					__('Are you sure you want to collect payment of <b>{0}</b>?', [frm.doc.application_fee]),
					'Confirm',
					() => {

						// Now always load fresh doc before saving / workflow
						// frappe.call({
						//     method: "citizen_services.api.complete_collection",
						//     args: { name: frm.doc.name },
						//     freeze: true,
						//     callback: function(r) {
						//         if (r.message) {
						//             frm.reload_doc();     // Avoid doc modification error
						//             frappe.msgprint(__('Payment successfully collected.'));
						//         }
						//     }
						// })
					}
				);

			}
		}
	});
}

const checkboxes = {
	cash: [],
	pos: ['pos_reference_number', 'edc_bank_name', 'bank_card_name', 'card_last_four_digits'],
	cheque: ['cheque_date', 'cheque_number', 'cheque_drawer_name', 'cheque_bank_name'],
	upi: []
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

	// Trigger on associated fields too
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
}


function open_dialog_box(name) {
	frappe.require('/assets/citizen_services/js/apply_tree_cutting.js', function () {
		tree_cutting.apply_for_tree_cutting_dialog.open_details(name);
	});
}



function field_validation(frm) {
	["mobile_number", "alternate_mobile_no"].forEach(field => {
		if (frm.fields_dict[field]) {
			frm.fields_dict[field].$wrapper.on("focusout", function () {
				validate_mobile_number(frm);
			});
		}
	});
	frm.fields_dict.pin_code.$wrapper.on('focusout', function () {
		validate_pincode(frm)
	});
	["email_address"].forEach(field => {
		if (frm.fields_dict[field]) {
			frm.fields_dict[field].$wrapper.on("focusout", function () {
				validate_email(frm);
			});
		}
	})

	// frm.fields_dict.license_plate_no.$wrapper.on('focusout', function () {
	//     validate_plate_no(frm);
	// });
	// frm.fields_dict.pin_code.$wrapper.on('focusout', function () {
	//     trade_license.validate_pincode(frm);
	// });
}


// Mobile number validation (6-9 and 10 digits)
function validate_mobile_number(frm) {
	const mobilePattern = /^[6-9]\d{9}$/;

	const mobile_fields = {
		"Mobile Number": "mobile_number",
		"Alternate Mobile Number": "alternate_mobile_no",
	};

	for (const [label, fieldname] of Object.entries(mobile_fields)) {
		const value = frm.doc[fieldname];
		if (value && !mobilePattern.test(value)) {
			frappe.throw(
				__(`Invalid ${label}: ${value}. Please enter a 10-digit number starting with 6, 7, 8, or 9.`)
			);
			frm.set_value(fieldname, "");
		}
	}
}

// Pincode validation (6 digits only)
function validate_pincode(frm) {
	if (frm.doc.pin_code) {
		const pincodePattern = /^[0-9]{6}$/;
		if (!pincodePattern.test(frm.doc.pin_code)) {
			frappe.throw(__('Invalid Pincode number. Please provide a valid 6-digit Pincode.'));
			frm.set_value("pin_code", "");
		}
	}
}
function validate_email(frm) {
	const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

	const email_fields = {
		"Email Address": "email_address",
	};
	for (const [label, fieldname] of Object.entries(email_fields)) {
		const value = frm.doc[fieldname];
		if (value && !emailPattern.test(value)) {
			frappe.throw(__('Invalid email address. Please provide a valid email.'));
			frm.set_value(fieldname, "");
		}
	}
}


function open_payment_dialog(frm) {
	let d = new frappe.ui.Dialog({
		title: 'Payment Details',
		size: 'large',
		fields: [
			{
				fieldname: 'application_fee',
				fieldtype: 'Currency',
				label: 'Application Fee',
				default: frm.doc.application_fee || 0,
				read_only: 1
			},
			{ fieldtype: 'Section Break' },

			{
				fieldname: 'cash', fieldtype: 'Check', label: 'Cash', default: frm.doc.cash || 0,
				onchange() {
					const values = d.get_values();
					if (values.cash === 1) {
						d.set_value('upi', 0);
					}
				}
			},
			{ fieldtype: 'Column Break' },
			{
				fieldname: 'upi', fieldtype: 'Check', label: 'UPI', default: frm.doc.upi || 0,
				onchange() {
					const values = d.get_values();
					if (values.upi === 1) {
						d.set_value('cash', 0);
					}
				}
			},
			// // { fieldtype: 'Column Break' },
			// // { fieldname: 'pos', fieldtype: 'Check', label: 'POS', default: frm.doc.pos || 0 },
			// // { fieldtype: 'Column Break' },
			// { fieldname: 'cheque', fieldtype: 'Check', label: 'Cheque', default: frm.doc.cheque || 0 ,
			// 	onchange() {
			//         if (d.get_value('cheque')) {
			//             d.set_value('cash', 0);
			//         }
			//         toggle_cheque_fields();
			//     }
			// },
			// { fieldtype: 'Section Break' },

			// // 🔹 Cheque fields (hidden by default)
			// { fieldname: 'cheque_number', fieldtype: 'Data', label: 'Cheque Number', hidden: 1 },
			// { fieldname: 'cheque_bank_name', fieldtype: 'Data', label: 'Cheque Bank Name', hidden: 1 },
			// { fieldtype: 'Column Break' },
			// { fieldname: 'cheque_drawer_name', fieldtype: 'Data', label: 'Cheque Drawer Name', hidden: 1 },
			// { fieldname: 'cheque_date', fieldtype: 'Date', label: 'Cheque Date', hidden: 1 }
		],
		primary_action_label: 'Submit Payment',
		primary_action(values) {
			var method = ""
			if (values.cash === 1) {
				values.upi = 0
				const paymentType = values.cash === 1 ? "cash" : "cheque";
				frm.set_value(paymentType, 1);

				// if (values.cheque) {
				//     if (!values.cheque_number || !values.cheque_bank_name ||
				//         !values.cheque_drawer_name || !values.cheque_date) {
				//         frappe.msgprint(__('Please fill all cheque details.'));
				//         return;
				//     }
				// }

				frappe.confirm(
					`Proceed to pay using selected mode?`,
					async function () {
						// if (values.cheque) {
						//         frm.set_value({
						//             cheque_number: values.cheque_number,
						//             cheque_bank_name: values.cheque_bank_name,
						//             cheque_drawer_name: values.cheque_drawer_name,
						//             cheque_date: values.cheque_date
						//         });
						//     }

						try {
							frm.call({
								doc: frm.doc,
								method: "complete_collection",
								freeze: true,
								callback: function (r) {
									if (!r.exc) {
										frm.trigger("get_payment_confirmation");
									}
								}
							});
							d.hide();
						} catch (err) {
							frappe.msgprint(__('Error while submitting payment.'));
							console.error(err);
						}
					}
				);

				// ["cash", "upi", "pos", "cheque"].forEach(field => {
				// 	const input = d.fields_dict[field].$input;

				// 	input.off("change"); // remove any previous handlers

				// 	input.on("change", () => {
				// 		const val = d.get_value(field);

				// 		if (val) {
				// 			// Uncheck all others in dialog
				// 			["cash", "upi", "pos", "cheque"].forEach(f => {
				// 				if (f !== field) d.set_value(f, 0);
				// 			});

				// 			// Set same field in main doc
				// 			frm.set_value("cash", field === "cash" ? 1 : 0);
				// 			frm.set_value("upi", field === "upi" ? 1 : 0);
				// 			frm.set_value("pos", field === "pos" ? 1 : 0);
				// 			frm.set_value("cheque", field === "cheque" ? 1 : 0);

				// 			//  Optional: trigger specific logic
				// 			if (field === "upi") {
				// 				enp_integration.payment.upi_popup(
				// 					frm.doc.mobile_number,
				// 					frm.doc.application_fee
				// 				);
				// 				d.hide();
				// 			}
				// 		}
				// 	});
				// });
			}

			// frappe.confirm(
			//     `Proceed to pay using selected mode?`,
			//     async function () {
			//         try {
			//             frm.call({
			// 				doc: frm.doc,
			//                 method: "complete_collection",
			//                 freeze: true,
			//                 callback: function (r) {
			// 					console.log(frm.doc.cash)
			//                     if (!r.exc) {
			//                         frappe.msgprint(__("Payment successful"));
			//                         frm.trigger("get_payment_confirmation");
			//                         frm.reload_doc(); //  reload to reflect workflow changes
			//                     }
			//                 }
			//             });

			//             d.hide();
			//         } catch (err) {
			//             frappe.msgprint(__('Error while submitting payment.'));
			//             console.error(err);
			//         }
			//     }
			// );
			//////////////////////////////////////////////////////////////////////////
			if (values.upi === 1) {
				console.log("upi payment")
				frm.set_value("upi", 1)
				console.log('after set value')
				enp_integration.payment.upi_popup(
					frm.doc.mobile_number,
					frm.doc.application_fee
				);
				d.hide();
			}
			/////////////////////////////////////////////////////////////////////////////
		}
	});

	// Handle payment mode selection logic


	d.show();
}


//////////////////////////////////////////////////////////////

// function open_payment_dialog(frm) {

//     let d = new frappe.ui.Dialog({
//         title: 'Payment Details',
//         size: 'large',
//         fields: [
//             {
//                 fieldname: 'application_fee',
//                 fieldtype: 'Currency',
//                 label: 'Application Fee',
//                 default: frm.doc.application_fee || 0,
//                 read_only: 1
//             },
//             { fieldtype: 'Section Break' },

//             {
//                 fieldname: 'cash',
//                 fieldtype: 'Check',
//                 label: 'Cash',
//                 default: 0,
//                 onchange() {
//                     if (d.get_value('cash')) {
//                         d.set_value('cheque', 0);
//                     }
//                     toggle_cheque_fields();
//                 }
//             },
//             { fieldtype: 'Column Break' },

//             {
//                 fieldname: 'cheque',
//                 fieldtype: 'Check',
//                 label: 'Cheque',
//                 default: 0,
//                 onchange() {
//                     if (d.get_value('cheque')) {
//                         d.set_value('cash', 0);
//                     }
//                     toggle_cheque_fields();
//                 }
//             },

//             { fieldtype: 'Section Break' },

//             { fieldname: 'cheque_number', fieldtype: 'Data', label: 'Cheque Number', hidden: 1 },
//             { fieldname: 'cheque_bank_name', fieldtype: 'Data', label: 'Cheque Bank Name', hidden: 1 },
//             { fieldtype: 'Column Break' },
//             { fieldname: 'cheque_drawer_name', fieldtype: 'Data', label: 'Cheque Drawer Name', hidden: 1 },
//             { fieldname: 'cheque_date', fieldtype: 'Date', label: 'Cheque Date', hidden: 1 }
//         ],

//         primary_action_label: 'Submit Payment',

//         primary_action(values) {

//             // Validation
//             if (!values.cash && !values.cheque) {
//                 frappe.msgprint(__('Please select a payment mode.'));
//                 return;
//             }

//             if (values.cheque) {
//                 if (!values.cheque_number || !values.cheque_bank_name ||
//                     !values.cheque_drawer_name || !values.cheque_date) {
//                     frappe.msgprint(__('Please fill all cheque details.'));
//                     return;
//                 }
//             }

//             frappe.confirm(
//                 __('Proceed to pay using selected mode?'),
//                 async () => {
//                     try {

//                         // 🔹 Call backend FIRST
//                         await frm.call({
//                             doc: frm.doc,
//                             method: "complete_collection",
//                             args: {
//                                 payment_mode: values.cash ? "cash" : "cheque",
//                                 cheque_details: values.cheque ? {
//                                     cheque_number: values.cheque_number,
//                                     cheque_bank_name: values.cheque_bank_name,
//                                     cheque_drawer_name: values.cheque_drawer_name,
//                                     cheque_date: values.cheque_date
//                                 } : null
//                             },
//                             freeze: true
//                         });

//                         // ONLY AFTER SUCCESS → update form
//                         if (values.cash) {
//                             frm.set_value({
//                                 cash: 1,
//                                 cheque: 0
//                             });
//                         }

//                         if (values.cheque) {
//                             frm.set_value({
//                                 cheque: 1,
//                                 cash: 0,
//                                 cheque_number: values.cheque_number,
//                                 cheque_bank_name: values.cheque_bank_name,
//                                 cheque_drawer_name: values.cheque_drawer_name,
//                                 cheque_date: values.cheque_date
//                             });
//                         }

//                         frm.trigger("get_payment_confirmation");
//                         d.hide();

//                     } catch (err) {
//                         frappe.msgprint(__('Error while submitting payment.'));
//                         console.error(err);
//                     }
//                 }
//             );
//         }
//     });

//     function toggle_cheque_fields() {
//         const show = d.get_value('cheque') === 1;

//         [
//             'cheque_number',
//             'cheque_bank_name',
//             'cheque_drawer_name',
//             'cheque_date'
//         ].forEach(field => {
//             d.set_df_property(field, 'hidden', !show);
//             d.set_df_property(field, 'reqd', show);
//         });

//         d.refresh();
//     }

//     d.show();
//     toggle_cheque_fields();
// }
