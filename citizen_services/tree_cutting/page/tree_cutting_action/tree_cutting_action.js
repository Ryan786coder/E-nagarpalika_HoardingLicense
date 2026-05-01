frappe.pages['tree-cutting-action'].on_page_load = function(wrapper) {
	$(wrapper).empty();
	make_ulb_page(wrapper);
};

function make_ulb_page(wrapper) {
	const field_wrappers = {};
	let datatable;
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Action Item',
		single_column: true
	});

	// Initialize pagination properties
	page.current_page = 1; // Track the current page
	page.page_size = 50; // Default page size
	page.total_results = 0; // Total results count

	page.clear_actions();
	page.clear_menu();
	page.clear_custom_actions();
	$(page.body).addClass("page-layout-main-section");

	// // === Section Heading for DataTable ===
	$(`<h4 class="section-heading fw-bold fs-4">${__("Search Criteria")}</h4>`).appendTo(page.body);

	const filter_definitions = [
	{
	  fieldname: 'select_ulbcity', label: __('Select ULB/City'), fieldtype: 'Link', options: "ULB",reqd:1,placeholder:"Select"
	},
		{ fieldname: 'name', label: 'Application No.', fieldtype: 'Data', options:'Tree Cutting Application',placeholder:"Enter Application No."
		//     get_query: () => {
		//     const ulb = page.select_ulbcity ? page.select_ulbcity.get_value() : null;
		//     if (ulb) {
		//         return {
		//             filters: {
		//                 select_ulbcity: ulb
		//             }
		//         };
		//     } else {
		//         frappe.msgprint(__('Please select a ULB first.'));
		//         return { filters: { name: '' } };
		//     }
		// }
		},
		{ fieldname: 'concatenation_name', label: 'Applicant Name', fieldtype: 'Data',placeholder:"Enter Applicant Name"},
		{ fieldname: 'mobile_number', label: 'Mobile Number', fieldtype: 'Data', placeholder:"Enter Mobile No."},
	];

	const filter_group = $('<div class="row"></div>').appendTo(page.body);
	filter_definitions.forEach(filter => {
		const field_wrapper = $('<div class="col-md-3"></div>').appendTo(filter_group);
		const field = frappe.ui.form.make_control({
			df: filter,
			parent: field_wrapper,
			render_input: true
		});
		field.refresh();
		page[filter.fieldname] = field;
		// Attach onchange
		field.df.onchange = function () {
			page.body.find('.result-container-').remove();
		};
		page.select_ulbcity.df.onchange = function () {
			page.name.set_value('');
			page.body.find('.result-container-').remove();
		};

	});

	// Buttons
	const button_group = $(`
		<div class="form-group row">
			<div class="col-sm-12 text-right">
				<button class="btn btn-outline-danger border border-danger clear-btn- btn-md px-5 mr-2" id="clear_btn_">${__('Clear')}</button>
				<button class="btn btn-primary search-btn- btn-md px-5" id="search_btn_">${__('Search')}</button>
			</div>
		</div>
	`).appendTo(page.body);

	// Search button
	$('#search_btn_').on('click', function () {
		if (!validate_filters_(page)) return;

		const filters = gather_filters_(page);
		page.current_page = 1;
		search_properties_(filters, page);
	});

	// Clear button
	$('#clear_btn_').on('click', function () {
		clear_filters_(page, filter_definitions);
	});

	// update_pagination_(page);
}

function gather_filters_(page) {
	return {
		select_ulbcity: page.select_ulbcity.get_value(),
		concatenation_name: page.concatenation_name.get_value(),
		name: page.name.get_value(),
		mobile_number: page.mobile_number.get_value(),
		page: page.current_page,
		page_size: page.page_size
	};
}

function clear_filters_(page, filter_definitions) {
	filter_definitions.forEach(filter => {
		page[filter.fieldname].set_value('');
	});
}

function validate_filters_(page) {
	if (!page.select_ulbcity.get_value()) {
		frappe.msgprint({
			title: __('ULB Missing'),
			indicator: 'red',
			message: __('Please select the ULB before searching.')
		});
		return false;
	}
	return true;
}
let data = [];
function search_properties_(filters, page) {
	const required_filters = ['select_ulbcity'];
	let has_extra_filters = Object.keys(filters).some(key => {
		return !required_filters.includes(key) && filters[key];
	});
	if (!has_extra_filters) {
		frappe.msgprint({
			title: __('Missing Filters'),
			indicator: 'red',
			message: __('Please apply at least one filter from search criteria.')
		});
		return;
	}

	page.body.find('.result-container-').remove();
	frappe.call({
		method: 'citizen_services.tree_cutting.page.tree_cutting_action.get_action_item',
		args: { filters: {...filters} },
		freeze: true,
		freeze_message: __("Searching Results..."),
		callback: function (r) {
			if (r.message) {
				page.total_results = r.message.total_results;
				// update_pagination_(page);
				display_results_(r.message.results, page);
			}
		}
	});
}

function update_results_(page) {
	const filters = gather_filters_(page);
	search_properties_(filters, page);
}

function display_results_(results, page) {
	const filters = gather_filters_(page);    
	$(page.body).find('.result-container-').remove();
	$(page.body).find('.datatable-wrapper, .result-container').remove();
		const wrapper = $('<div class="datatable-wrapper" style="margin-top: 20px;"></div>').appendTo(page.body);
		const table_container = $('<div class="transaction-table- result-container"></div>').appendTo(wrapper);

	// const table_container = $('<div class="transaction-table- result-container-" style="margin-top: 20px;"></div>').appendTo(page.body);

	const columns = [
		{
		  id: 'name',
		  name: `<b>${__('Application No')}</b>`,
		  width: 300,
		  editable: false,
				  align: 'center',
		  format: (value, row) => {
			return `<span class="clickable-id" style="color:#007bff; cursor:pointer;">${value}</span>`;
		  }
		},
		{ id: 'concatenation_name', name: `<b>${__('Applicant Name')}</b>`, width: 250, editable: false, align: 'center'  },
		{ id: 'mobile_number', name: `<b>${__('Mobile Number')}</b>`, width: 250, editable: false, align: 'center' },
		{ id: 'select_ulbcity', name: `<b>${__('City')}</b>`, width: 250, editable: false, align: 'center' },
		{ id: 'address', name: `<b>${__('Address')}</b>`, width: 250, editable: false , align: 'center'},
		{   id: 'creation',
			name: `<b>${__('Application Date')}</b>`,
			width: 250,
			editable: false,
			align: 'center',
			format: (value, row) => {
				if (!value) return '';
				// Convert Frappe datetime string → JS Date
				const dateObj = new Date(value);
				if (isNaN(dateObj)) return value; // fallback if invalid date
				// Format to DD-MM-YYYY
				const day = String(dateObj.getDate()).padStart(2, '0');
				const month = String(dateObj.getMonth() + 1).padStart(2, '0');
				const year = dateObj.getFullYear();
				return `${day}-${month}-${year}`;
			}
		},

		{ id: 'requesting_authority', name: `<b>${__('Requested By')}</b>`, width: 250, editable: false, align: 'center'},
		{ id: 'workflow_state', name: `<b>${__('Status')}</b>`, width: 250, editable: false , align: 'center',
		  format: (value) => {
		  if (!value) return '';

		  let color = '';
		  switch (value.toLowerCase()) {
			  case 'pending':
				  color = '#c4a000'; // yellow/golden
				  break;
			  case 'approved':
			  case 'approved by clerk':
				  color = 'green';
				  break;
			  case 'rejected':
				  color = 'red';
				  break;
			  case 'completed':
				  color = '#0d6efd'; // bootstrap primary blue
				  break;
			  case 'in progress':
				  color = '#0d6efd'; 
				  break;
			  case 'payment Received':
				  color = '#0d6efd'; 
				  break;
			  default:
				  color = 'black';
		  }

		  return `<span style="color:${color}; font-weight:500;">${value}</span>`;
	  }
		},
	  ];

	const datatable = new frappe.DataTable(table_container[0], {
		columns: columns,
		data: results,
		serialNoColumn: true,
		layout: 'fixed',
		checkboxColumn: false,
		noDataMessage: __('No Data Found')
	});

	setTimeout(() => {
			$(document).off('click', '.clickable-id').on('click', '.clickable-id', function () {
				const action_name = $(this).text().trim();
				if (action_name) {
					frappe.call({
						method: "frappe.client.get",
						args: {
							doctype: "Tree Cutting Application",  // adjust if needed
							name: action_name
						},
						callback: function (r) {
							if (r.message) {
								// Create a mock frm-like object for preview renderer
								let frm = { doc: r.message, is_new: () => false };
								render_preview_popup(frm,action_name);
							} else {
								frappe.msgprint("No details found for: " + action_name);
							}
						}
					});
				}
			});
		}, 100);
		
		render_paginated_table(wrapper, columns, results, 10)
	

  //   $(document).off('click', '.clickable-id').on('click', '.clickable-id', function () {
  //     const application_id = $(this).text().trim();
  //     if (!application_id) return;
  //       display_results_(results, page)
  //     const rowData = results.find(row => String(row.name) === String(application_id));

  //     if (rowData) {
  //         frappe.new_doc("Road Cutting Cash Desk", {
  //             application_id: application_id,
  //             // application_no: rowData.application_no // if you need it
  //         });
  //     } else {
  //         frappe.msgprint("No data found for this application.");
  //     }
  // });

  //   // update_pagination_(page)

	

	const pagination_controls = $(`
		<div class="form-group row result-container- align-items-center" style="margin-top: 15px;">
			<div class="col text-center">
				<button id="prev_btn_" class="btn btn-secondary" ${page.current_page === 1 ? 'disabled' : ''}>${__('Previous')}</button>
				<span id="page_info_" style="margin: 0 10px;">Page ${page.current_page}</span>
				<button id="next_btn_" class="btn btn-secondary" ${page.current_page * page.page_size >= page.total_results ? 'disabled' : ''}>${__('Next')}</button>
			</div>
		</div>
	`).appendTo(table_container);

	// Event listeners for pagination buttons
	$('#prev_btn_').on('click', function () {
		if (page.current_page > 1) {
			page.current_page--;
			update_results_(page);
		}
	});

	$('#next_btn_').on('click', function () {
		if (page.current_page * page.page_size < page.total_results) {
			page.current_page++;
			update_results_(page);
		}
	});

	// update_pagination_(page);

}

function render_paginated_table(wrapper, columns, rows, pageSize = 10) {
	let currentPage = 1;
	let totalPages = Math.ceil(rows.length / pageSize);
	let datatable = null; // will hold DataTable instance

	function renderPage(pageNo) {
		// Clear the wrapper before re-rendering
		wrapper.empty();

		// Slice rows for current page
		let start = (pageNo - 1) * pageSize;
		let end = Math.min(start + pageSize, rows.length);
		let pageRows = rows.slice(start, end);

		// Render DataTable
		datatable = new DataTable(wrapper[0], {
			columns: columns,
			data: pageRows,
			layout: "fixed",
			noDataMessage: "No data found",
			serialNoColumn: true
		});
		
		// Render pagination controls
		let pagination = $(`
			<div class="d-flex justify-content-center align-items-center mt-3">
				<button class="btn btn-sm btn-light prev-btn me-3">Previous</button>
				<span class="fw-bold">Page ${pageNo} of ${totalPages}</span>
				<button class="btn btn-sm btn-light next-btn ms-3">Next</button>
			</div>
		`);
		wrapper.append(pagination);

		// Enable/disable buttons based on current page
		pagination.find(".prev-btn").prop("disabled", pageNo === 1);
		pagination.find(".next-btn").prop("disabled", pageNo === totalPages);

		// Events
		pagination.find(".prev-btn").on("click", () => {
			if (currentPage > 1) {
				currentPage--;
				renderPage(currentPage);
			}
		});
		pagination.find(".next-btn").on("click", () => {
			if (currentPage < totalPages) {
				currentPage++;
				renderPage(currentPage);
			}
		});
	}

	// Initial render
	renderPage(currentPage);
}

function formatDate(value) {
	if (!value) return "";

	const date = new Date(value);

	const dd = String(date.getDate()).padStart(2, '0');
	const mm = String(date.getMonth() + 1).padStart(2, '0');
	const yyyy = date.getFullYear();

	return `${dd}-${mm}-${yyyy}`;
}

let render_preview_popup = async function (frm, action_name) {
	let state = frm.doc.workflow_state || "";
	let color = get_state_color(state);

	// Get current user roles
	let user_roles = frappe.user_roles;

	// Create the dialog
	let d = new frappe.ui.Dialog({
		title: `
		  <div class="popup-header" style="display:flex; justify-content:space-between; align-items:center; width:100%;">
			<span>${action_name}</span>
			<span class="state-label" style="color:${color}; font-weight:600; font-size:14px;padding-left:20px;">${state}</span>
		  </div>
		`,
		fields: [
			{
				fieldname: "preview_html",
				fieldtype: "HTML",
				options: await render_owner_details(frm),
			},
		],
		size: "large",
	});

	//  CASE 1: Clerk → Approve / Return Buttons
	if (user_roles.includes("Tree Cutting Clerk")) {
		let primary_label;

		// -----------------------------
		// CASE 1: Pending → Proceed
		// -----------------------------
		if (frm.doc.workflow_state === "Pending") {

			primary_label = "Proceed";

			d.set_primary_action(primary_label, async function () {
				// $("#remarks-section").show(); 

				if (!(await update_clerk_remarks(frm))) return;

				// Only redirect
				frappe.set_route(`app/tree-cutting-application/${action_name}`);
			});
		}

		// -----------------------------
		// CASE 2: Payment Success → Approve
		// -----------------------------
		else if (frm.doc.workflow_state === "Payment Success") {

			primary_label = "Approve";

			d.set_primary_action(primary_label, async function () {

				// $("#remarks-section").show(); 
				if (!(await update_clerk_remarks(frm))) return;
				frappe.call({
					method: "frappe.model.workflow.apply_workflow",
					args: {
						doc: frm.doc,
						action: "Approve"
					},
					freeze: true,
					callback: function (r) {
						if (!r.exc) {
							frappe.msgprint(__("Application Approved"));
							frm.doc.workflow_state = "Approved by Clerk";
							update_state_label(d, frm);
							d.hide();
						}
					}
				});
			});

			// Secondary Action (Return)
			d.set_secondary_action_label(__("Return"));
			d.set_secondary_action(async function () {
				// $("#remarks-section").show(); 

				if (!(await update_clerk_remarks(frm))) return;
				frappe.call({
					method: "frappe.model.workflow.apply_workflow",
					args: {
						doc: frm.doc,
						action: "Return"
					},
					freeze: true,
					callback: function (r) {
						if (!r.exc) {
							frappe.msgprint(__("Application Returned"));
							frm.doc.workflow_state = "Returned by Clerk";
							update_state_label(d, frm);
							// update_table_status(frm.doc.name, frm.doc.workflow_state);
							d.hide();
						}
					}
				});
			});
			d.get_secondary_btn().removeClass("btn-secondary").addClass("btn-danger");
		}
		else if (frm.doc.workflow_state === "Resubmitted") {

			primary_label = "Approve";

			d.set_primary_action(primary_label, async function () {
				 if (!(await update_clerk_remarks(frm))) return;
				frappe.call({
					method: "frappe.model.workflow.apply_workflow",
					args: {
						doc: frm.doc,
						action: "Approve"
					},
					freeze: true,
					callback: function (r) {
						if (!r.exc) {
							frappe.msgprint(__("Application Approved"));
							frm.doc.workflow_state = "Approved by Clerk";
							update_state_label(d, frm);
							d.hide();
						}
					}
				});
			});

			// Secondary Action (Reject)
			d.set_secondary_action_label(__("Reject"));
			d.set_secondary_action(async function () {
				 if (!(await update_clerk_remarks(frm))) return;
				frappe.call({
					method: "frappe.model.workflow.apply_workflow",
					args: {
						doc: frm.doc,
						action: "Reject"
					},
					freeze: true,
					callback: function (r) {
						if (!r.exc) {
							frappe.msgprint(__("Application Rejected"));
							frm.doc.workflow_state = "Rejected by Clerk";
							update_state_label(d, frm);
							d.hide();
						}
					}
				});
			});
			d.get_secondary_btn().removeClass("btn-secondary").addClass("btn-danger");
			// d.get_secondary_btn.css({
			//     "background-color": "#dc3545",
			//     "color": "white",
			//     "border": "none"
			// });
		}
	}

	else if (user_roles.includes("Tree Cutting HOD") && state === "Payment Received") {

		d.set_primary_action(__("Complete"), async function () {
			// $("#remarks-section").show(); 
			if (!(await update_hod_completion_remarks(frm))) return;
			if (frm.doc.type_of_service === "Tree Cutting/Tree Trimming/Tree Transplant") {
				// ===== Tree Certificate Generation =====
				const confirmationMessage = __(`Do you want to generate certificate for the ${frm.doc.name}?`);
				frappe.confirm(confirmationMessage, async function () {
					try {
						const cert_result = await tree_certificate_generation(frm, "hi");

						const eSignResult = await frappe.call({
							method: "citizen_services.tree_cutting.doctype.tree_cutting_application.tree_cutting_application.e_sign",
							args: { doc: frm.doc },
						});

						if (eSignResult.message) {
							const res = await enp_integration.emudra.emudra_status_check(eSignResult.message[1], eSignResult.message[0]);

							if (res.status === "Completed") {
								await frappe.call({
									method: [
										"citizen_services",
										"tree_cutting",
										"doctype",
										"tree_cutting_application",
										"tree_cutting_application",
										"e_signed_file"
									].join('.'),
									args: {
										docname: eSignResult.message[1],
										e_signed_file_url: res.file_url,
									},
								});

								frappe.confirm(
									__('Certificate generated successfully with E-Sign, Would you like to view the Certificate?'),
									function () {
										window.open(res.file_url, '_blank');
										frappe.set_route("/app/tree-cutting-application");
									},
									function () {
										frappe.set_route("/app/tree-cutting-application");
									}
								);
							} else {
								frappe.msgprint(__('E-Sign process did not complete successfully.'));
							}
						} else {
							frappe.msgprint(__('Failed to generate the certificate.'));
						}

					} catch (err) {
						console.error(err);
						frappe.msgprint(__('Error during certificate generation.'));
					}
				});

			} else if (frm.doc.type_of_service === "Tree Transit") {
				// ===== Tree Transit Pass Generation =====
				const confirmationMessage = __(`Do you want to generate Tree Transit Pass for ${frm.doc.name}?`);
				frappe.confirm(confirmationMessage, async function () {
					try {
						const pass_result = await tree_pass_generation(frm, "hi");

						const eSignResult = await frappe.call({
							method: "citizen_services.tree_cutting.doctype.tree_cutting_application.tree_cutting_application.e_sign",
							args: { doc: frm.doc },
						});


						if (eSignResult.message) {
							console.log("this is inside esign result message")
							const res = await enp_integration.emudra.emudra_status_check(eSignResult.message[1], eSignResult.message[0]);

							if (res.status === "Completed") {
								await frappe.call({
									method: [
										"citizen_services",
										"tree_cutting",
										"doctype",
										"tree_cutting_application",
										"tree_cutting_application",
										"e_signed_file"
									].join('.'),
									args: {
										docname: eSignResult.message[1],
										e_signed_file_url: res.file_url,
									},
								});

								frappe.confirm(
									__('Transit Pass generated successfully with E-Sign, Would you like to view the Pass?'),
									function () {
										window.open(res.file_url, '_blank');
										frappe.set_route("/app/tree-cutting-application");
									},
									function () {
										frappe.set_route("/app/tree-cutting-application");
									}
								);
							} else {
								frappe.msgprint(__('E-Sign process did not complete successfully.'));
							}
						} else {
							frappe.msgprint(__('Failed to generate the transit pass.'));
						}

					} catch (err) {
						console.error(err);
						frappe.msgprint(__('Error during Transit Pass generation.'));
					}
				});
			}
		});

		d.set_secondary_action_label(__("Preview"));
		d.set_secondary_action(function () {
			if (frm.doc.type_of_service === "Tree Cutting/Tree Trimming/Tree Transplant") {
				const form_data = {
					application_id: frm.doc.name,
					ward : frm.doc.ward,
					houseplot_no : frm.doc.houseplot_no,
					road_name : frm.doc.road_name,
					type_of_service:frm.doc.type_of_service,
					colony : frm.doc.colony_name,
					creation: formatDate(frm.doc.creation),
					ulb_code:frm.doc.select_ulbcity,
					select_ulbcity:frm.doc.ulb_name,
					applicant_name : frm.doc.concatenation_name,
					total_no_of_trees : frm.doc.total_no_of_trees,
					items: (frm.doc.items || []).map(row => ({
						// serial_transaction_no: row.serial_transaction_no,
						type_of_service: row.type_of_service,
						noof_tree : row.noof_tree,
						species: row.species,
						reason_of_tree_cutting: row.reason_of_tree_cutting,
						girth: row.girth
					}))
				};

				const params = new URLSearchParams({
					marriage_data: JSON.stringify(form_data),
					language: null,
					document_name: frm.doc.name,
					is_preview: 1
				});

				const url =
					`/api/method/citizen_services.tree_cutting.doctype.tree_cutting_application.tree_cutting_application.generate_marriage_certificate?${params.toString()}`;

				window.open(url, "_blank");

				// frappe.call({
				//     method: [
				//         'citizen_services',
				//         'tree_cutting',
				//         'doctype',
				//         'tree_cutting_application',
				//         'tree_cutting_application',
				//         'generate_marriage_certificate'
				//     ].join('.'),
				//     args: {
				//         marriage_data: JSON.stringify(form_data),
				//         language: null,
				//         document_name: frm.doc.name,
				//         is_preview: true
				//     },
				//     freeze: true,
				//     freeze_message: __("Preparing your certificate. This may take a few seconds..."),
				//     callback: function (r) {
				//         if (!r.message) {
				//             frappe.msgprint("No PDF received");
				//             return;
				//         }
				//         const pdfBase64 = r.message;
				//         const pdfUrl = "data:application/pdf;base64," + pdfBase64;
				//         let dlg = new frappe.ui.Dialog({ title: "Tree Cutting Certificate Preview", size: "extra-large" });
				//         dlg.$body.html(`<iframe src="${pdfUrl}" style="width:100%; height:100vh; border:none;"></iframe>`);
				//         dlg.show();
				//     }
				// });
			} else if (frm.doc.type_of_service === "Tree Transit") {
				const form_data = {
					doc: frm.doc,
					application_id: frm.doc.name,
					select_ulbcity: frm.doc.ulb_name,
					applicant_name: frm.doc.concatenation_name,
					timber_details: (frm.doc.timber_details || []).map(row => ({
						species: row.species,
						length: row.length,
						girth: row.girth
					})),
					wood_details: (frm.doc.wood_details || []).map(row => ({
						species: row.species,
						width:row.width,
						volume : row.volume
					}))
				};

				const params = new URLSearchParams({
					marriage_data: JSON.stringify(form_data),
					language: null,
					document_name: frm.doc.name,
					is_preview: 1
				});

				const url =
					`/api/method/citizen_services.tree_cutting.doctype.tree_cutting_application.tree_cutting_application.generate_tree_transit_pass?${params.toString()}`;

				window.open(url, "_blank");

				// frappe.call({
				//     method: [
				//         'citizen_services',
				//         'tree_cutting',
				//         'doctype',
				//         'tree_cutting_application',
				//         'tree_cutting_application',
				//         'generate_tree_transit_pass'
				//     ].join('.'),
				//     args: {
				//         marriage_data: JSON.stringify(form_data),
				//         language: null,
				//         document_name: frm.doc.name,
				//         is_preview: true
				//     },
				//     freeze: true,
				//     freeze_message: __("Preparing your Pass. This may take a few seconds..."),
				//     callback: function (r) {
				//         if (!r.message) {
				//             frappe.msgprint("No PDF received");
				//             return;
				//         }
				//         const pdfBase64 = r.message;
				//         const pdfUrl = "data:application/pdf;base64," + pdfBase64;
				//         let dlg = new frappe.ui.Dialog({ title: "Tree Transit Pass Preview", size: "extra-large" });
				//         dlg.$body.html(`<iframe src="${pdfUrl}" style="width:100%; height:100vh; border:none;"></iframe>`);
				//         dlg.show();
				//     }
				// });
			}
		});
		d.get_secondary_btn().removeClass("btn-secondary").addClass("btn-primary");


		setTimeout(() => {
				let $footer = $(d.$wrapper).find(".modal-footer");

				// Remove previous reject button if exists
				$footer.find(".edit-btn").remove();

				// Add Reject Button
				let edit_btn = $(`
					<button class="btn btn-sm btn-outline-primary edit-btn">
						Edit
					</button>
				`);

				$footer.prepend(edit_btn);

				edit_btn.on("click", function () {
					d.hide();
					frappe.set_route("Form", "Tree Cutting Application", frm.doc.name);
				});

				// Edit button → GREEN (already default bootstrap success)
				edit_btn.css({
					"background-color": "#28a745",
					"color": "white",
					"border": "none"
				});

			}, 100);


		// d.get_secondary_btn.css({
		//         "background-color": "#356fdcff",
		//         "color": "white",
		//         "border": "none"
		//     });
	} else if (user_roles.includes("Tree Cutting HOD") && state === "Site Inspected") {

			// Approve (Primary)
			d.set_primary_action(__("Return"), async function () {
				$("#remarks-section").show(); 
				if (!(await update_hod_remarks(frm))) return;

				frappe.call({
					method: "frappe.model.workflow.apply_workflow",
					args: { doc: frm.doc, action: "Return" },
					freeze: true,
					callback: function () {
						frappe.msgprint(__("Application Returned by HOD"));
						frm.doc.workflow_state = "Returned by HOD";
						update_state_label(d, frm);
						d.hide();
					}
				});
			});

			// Return (Secondary)
			d.set_secondary_action_label(__("Reject"));
			d.set_secondary_action(async function () {
				$("#remarks-section").show(); 
				if (!(await update_hod_remarks(frm))) return;

				frappe.call({
					method: "frappe.model.workflow.apply_workflow",
					args: { doc: frm.doc, action: "Reject" },
					freeze: true,
					callback: function () {
						frappe.msgprint(__("Application Rejected by HOD"));
						frm.doc.workflow_state = "Rejected by HOD";
						update_state_label(d, frm);
						d.hide();
					}
				});
			});

			// --- ADD CUSTOM REJECT BUTTON MANUALLY ---
			setTimeout(() => {
				let $footer = $(d.$wrapper).find(".modal-footer");

				// Remove previous reject button if exists
				$footer.find(".reject-btn").remove();

				// Add Reject Button
				let reject_btn = $(`
					<button class="btn btn-sm btn-success reject-btn">
						Approve
					</button>
				`);

				$footer.prepend(reject_btn);

				// Button click action
				reject_btn.on("click", async function () {
					$("#remarks-section").show(); 
					if (!(await update_hod_remarks(frm))) return;

					frappe.call({
						method: "frappe.model.workflow.apply_workflow",
						args: { doc: frm.doc, action: "Approve" },
						freeze: true,
						callback: function () {
							frappe.msgprint(__("Application Approved by HOD"));
							frm.doc.workflow_state = "Payment Pending";
							update_state_label(d, frm);
							d.hide();
						}
					});
				});

				// COLOR FIXES
				// Return button → RED
				$footer.find(".btn-secondary").css({
					"background-color": "#dc3545",
					"color": "white",
					"border": "none"
				});

				// Reject button → GREEN (already default bootstrap success)
				reject_btn.css({
					"background-color": "#28a745",
					"color": "white",
					"border": "none"
				});

			}, 100);

	} else if (user_roles.includes("Tree Cutting HOD") && state === "Reinspected") {
		
		d.set_primary_action(__("Approve"), async function () {
			// $("#remarks-section").show(); 
			if (!(await update_hod_remarks(frm))) return;

			frappe.call({
				method: "frappe.model.workflow.apply_workflow",
				args: { doc: frm.doc, action: "Approve" },
				freeze: true,
				callback: function () {
					frappe.msgprint(__("Application Approved by HOD"));
					frm.doc.workflow_state = "Payment Pending";
					update_state_label(d, frm);
					d.hide();
				}
			});
		});

		// --- ADD CUSTOM REJECT BUTTON MANUALLY ---
		setTimeout(() => {
			let $footer = $(d.$wrapper).find(".modal-footer");

			// Remove previous reject button if exists
			$footer.find(".reject-btn").remove();

			// Add Reject Button
			let reject_btn = $(`
				<button class="btn btn-sm btn-success reject-btn">
					Reject
				</button>
			`);

			$footer.prepend(reject_btn);

			// Button click action
			reject_btn.on("click", async function () {
				// $("#remarks-section").show(); 
				if (!(await update_hod_remarks(frm))) return;

				frappe.call({
					method: "frappe.model.workflow.apply_workflow",
					args: { doc: frm.doc, action: "Reject" },
					freeze: true,
					callback: function () {
						frappe.msgprint(__("Application Rejected by HOD"));
						frm.doc.workflow_state = "Rejected by HOD";
						update_state_label(d, frm);
						d.hide();
					}
				});
			});

			// Reject button → RED
			reject_btn.css({
				"background-color": "#dc3545",
				"color": "white",
				"border": "none"
			});

		}, 100);

	} else if (user_roles.includes("Tree Cutting ER") && state === "Site Inspected") {

		// Approve (Primary)
		d.set_primary_action(__("Return"), async function () {
			$("#remarks-section").show(); 
			if (!(await update_er_remarks(frm))) return;

			frappe.call({
				method: "frappe.model.workflow.apply_workflow",
				args: { doc: frm.doc, action: "Return" },
				freeze: true,
				callback: function () {
					frappe.msgprint(__("Application Returned"));
					frm.doc.workflow_state = "Returned by ER";
					update_state_label(d, frm);
					d.hide();
				}
			});
		});

		// Return (Secondary)
		d.set_secondary_action_label(__("Reject"));
		d.set_secondary_action(async function () {
			$("#remarks-section").show(); 
			if (!(await update_er_remarks(frm))) return;

			frappe.call({
				method: "frappe.model.workflow.apply_workflow",
				args: { doc: frm.doc, action: "Reject" },
				freeze: true,
				callback: function () {
					frappe.msgprint(__("Application Rejected"));
					frm.doc.workflow_state = "Rejected by ER";
					update_state_label(d, frm);
					d.hide();
				}
			});
		});

		// --- ADD CUSTOM REJECT BUTTON MANUALLY ---
		setTimeout(() => {
			let $footer = $(d.$wrapper).find(".modal-footer");

			// Remove previous reject button if exists
			$footer.find(".reject-btn").remove();

			// Add Reject Button
			let reject_btn = $(`
				<button class="btn btn-sm btn-success reject-btn">
					Approve
				</button>
			`);

			$footer.prepend(reject_btn);

			// Button click action
			reject_btn.on("click", async function () {
				$("#remarks-section").show(); 
				if (!(await update_er_remarks(frm))) return;

				frappe.call({
					method: "frappe.model.workflow.apply_workflow",
					args: { doc: frm.doc, action: "Approve" },
					freeze: true,
					callback: function () {
						frappe.msgprint(__("Application Approved"));
						frm.doc.workflow_state = "Payment Pending";
						update_state_label(d, frm);
						d.hide();
					}
				});
			});

			// COLOR FIXES
			// Return button → RED
			$footer.find(".btn-secondary").css({
				"background-color": "#dc3545",
				"color": "white",
				"border": "none"
			});

			// Reject button → GREEN (already default bootstrap success)
			reject_btn.css({
				"background-color": "#28a745",
				"color": "white",
				"border": "none"
			});

		}, 100);

	} else if (user_roles.includes("Tree Cutting ER") && state === "Reinspected") {
		
		d.set_primary_action(__("Approve"), async function () {
			// $("#remarks-section").show(); 
			if (!(await update_er_remarks(frm))) return;

			frappe.call({
				method: "frappe.model.workflow.apply_workflow",
				args: { doc: frm.doc, action: "Approve" },
				freeze: true,
				callback: function () {
					frappe.msgprint(__("Application Approved"));
					frm.doc.workflow_state = "Payment Pending";
					update_state_label(d, frm);
					d.hide();
				}
			});
		});

		// --- ADD CUSTOM REJECT BUTTON MANUALLY ---
		setTimeout(() => {
			let $footer = $(d.$wrapper).find(".modal-footer");

			// Remove previous reject button if exists
			$footer.find(".reject-btn").remove();

			// Add Reject Button
			let reject_btn = $(`
				<button class="btn btn-sm btn-success reject-btn">
					Reject
				</button>
			`);

			$footer.prepend(reject_btn);

			// Button click action
			reject_btn.on("click", async function () {
				// $("#remarks-section").show(); 
				if (!(await update_er_remarks(frm))) return;

				frappe.call({
					method: "frappe.model.workflow.apply_workflow",
					args: { doc: frm.doc, action: "Reject" },
					freeze: true,
					callback: function () {
						frappe.msgprint(__("Application Rejected"));
						frm.doc.workflow_state = "Rejected by ER";
						update_state_label(d, frm);
						d.hide();
					}
				});
			});

			// Reject button → RED
			reject_btn.css({
				"background-color": "#dc3545",
				"color": "white",
				"border": "none"
			});

		}, 100);

	}




	//  Style buttons after rendering
	d.$wrapper.find('.btn-primary').addClass('btn-success');  // green Approve / Complete
	d.$wrapper.find('.btn-secondary').addClass('btn-danger'); // red Return

	//  Position & styling
	d.$wrapper.find('.modal-dialog').css({
		'margin-left': 'auto',
		'margin-right': '0',
		'max-width': '70%'
	});

	d.$wrapper.find(".modal-title").css({
		"text-align": "center",
		"font-weight": "600",
	});

	d.$wrapper.modal({
		backdrop: "static",
		keyboard: false,
	});

	d.show();
};

async function tree_certificate_generation(frm, lang) {
	return new Promise((resolve, reject) => {
		if (!lang) {
			lang = null;
		}
		const form_data = {
			application_id: frm.doc.name,
			houseplot_no : frm.doc.houseplot_no,
			road_name : frm.doc.road_name,
			type_of_service:frm.doc.type_of_service,
			ward : frm.doc.ward,
			colony : frm.doc.colony_name,
			ulb_code:frm.doc.select_ulbcity,
			select_ulbcity:frm.doc.ulb_name,
			creation: formatDate(frm.doc.creation),
			applicant_name : frm.doc.concatenation_name,
			total_no_of_trees : frm.doc.total_no_of_trees,
			items: (frm.doc.items || []).map(row => ({
				// serial_transaction_no: row.serial_transaction_no,
				type_of_service: row.type_of_service,
				noof_tree:row.noof_tree,
				species: row.species,
				reason_of_tree_cutting: row.reason_of_tree_cutting,
				girth: row.girth
			}))
		};


		frappe.call({
			method: [
				'citizen_services',
				'tree_cutting',
				'doctype',
				'tree_cutting_application',
				'tree_cutting_application',
				'generate_marriage_certificate'
			].join('.'),
			args: {
				marriage_data: JSON.stringify(form_data),
				language: lang || null,
				document_name: frm.doc.name,
			},
			freeze: true,
			freeze_message: __("Preparing your certificate. This may take a few seconds..."),
			callback: function (r) {
				if (!r.exc) {
					resolve(r.message);
				} else {
					reject(r.exc);
				}
			}
		});
	});
}


// async function tree_certificate_generation_preview(frm, lang) {
//     return new Promise((resolve, reject) => {
//         if (!lang) {
//             lang = null;
//         }
		
//     });
// }



async function get_tree_cutting_demand_charges(application_id) {
	// 1. Get demand values
	const res = await frappe.db.get_value(
		"Tree Cutting Demand",
		{ application_id },
		[
			"tree_trimming_charges",
			"tree_cutting_charges",
			"compensatory_afforestation_charges",
			"other_charges",
			"total_amount",
			"tree_transplant",
			"remarks",
			"name"
		]
	);

	// 2. Fetch attachments (wrap frappe.call in Promise)
	const attachment_response = await new Promise((resolve, reject) => {
		frappe.call({
			method: "citizen_services.tree_cutting.page.tree_cutting_action.fetch_and_set_attachment_data",
			args: {
				doctype: "Tree Cutting Demand",
				application_id: application_id,
				config_list: ["Demand Attachment"]
			},
			callback: function (r) {
				resolve(r.message || {});
			},
			error: reject
		});
	});

	const attachments = attachment_response.demand_atachments || [];

	attachments.forEach(row => {
		console.log("Attachment URL:", row.attachment_action);
	});

	// 3. Return BOTH values together
	return {
		...(res.message || {
			tree_trimming_charges: 0,
			tree_cutting_charges: 0,
			compensatory_afforestation_charges: 0,
			other_charges: 0,
			total_amount: 0,
			tree_transplant: 0,
			remarks: "",
			name: ""
		}),
		demand_atachments: attachments,
		attachment_response // full r.message if you need it elsewhere
	};
}




async function update_hod_remarks(frm) {
	let remarks = $("#remarks").val();

	await frappe.call({
		method: "frappe.client.set_value",
		args: {
			doctype : "Tree Cutting Application",
			name: frm.doc.name,
			fieldname: {hod_remarks: remarks}
			
		},
		freeze: true
	});

	// Reload doc into frm
	// frm.doc = await frappe.db.get_doc(frm.doctype, frm.doc.name);

	return true;
}

async function update_clerk_remarks(frm) {
	let remarks = $("#remarks").val();

	await frappe.call({
		method: "frappe.client.set_value",
		args: {
			doctype : "Tree Cutting Application",
			name: frm.doc.name,
			fieldname: {clerk_remarks: remarks}
			
		},
		freeze: true
	});

	// Reload doc into frm
	// frm.doc = await frappe.db.get_doc(frm.doctype, frm.doc.name);

	return true;
}

async function update_hod_completion_remarks(frm) {
	let remarks = $("#remarks").val();

	await frappe.call({
		method: "frappe.client.set_value",
		args: {
			doctype : "Tree Cutting Application",
			name: frm.doc.name,
			fieldname: {hod_completion_remarks: remarks}
			
		},
		freeze: true
	});

	// Reload doc into frm
	// frm.doc = await frappe.db.get_doc(frm.doctype, frm.doc.name);

	return true;
}

async function update_er_remarks(frm) {
	let remarks = $("#remarks").val();

	await frappe.call({
		method: "frappe.client.set_value",
		args: {
			doctype : "Tree Cutting Application",
			name: frm.doc.name,
			fieldname: {er_remarks: remarks}
			
		},
		freeze: true
	});

	// Reload doc into frm
	// frm.doc = await frappe.db.get_doc(frm.doctype, frm.doc.name);

	return true;
}


function validate_remarks() {
	const remarks = document.getElementById("remarks")?.value?.trim();
	if (!remarks) {
		frappe.msgprint("Please enter remarks before continuing.");
		return false;
	}
	return true;
}



async function tree_pass_generation(frm, lang) {
	return new Promise((resolve, reject) => {
		if (!lang) {
			lang = null;
		}
		const form_data = {
			doc: frm.doc,
			application_id: frm.doc.name,
			select_ulbcity: frm.doc.ulb_name,
			applicant_name: frm.doc.concatenation_name,
			timber_details: (frm.doc.timber_details || []).map(row => ({
				species: row.species,
				length: row.length,
				girth: row.girth
			})),
			wood_details: (frm.doc.wood_details || []).map(row => ({
				species: row.species,
				width:row.width,
				volume : row.volume
			}))
		};
		frappe.call({
			method: [
				'citizen_services',
				'tree_cutting',
				'doctype',
				'tree_cutting_application',
				'tree_cutting_application',
				'generate_tree_transit_pass'
			].join('.'),
			args: {
				marriage_data: JSON.stringify(form_data),
				language: null,
				document_name: frm.doc.name,
				is_preview: false
			},
			freeze: true,
			freeze_message: __("Preparing your transit pass. This may take a few seconds..."),
			callback: function (r) {
				if (!r.exc) {
					resolve(r.message);
				} else {
					reject(r.exc);
				}
			}
		});
	});
}

// helper: get color for state
function get_state_color(state) {
	switch (state.toLowerCase()) {
		case "pending": return "#c4a000";
		case "approved":
		case "approved by clerk": return "green";
		case "rejected": return "red";
		case "completed":
		case "in progress":
		case "payment done": return "#0d6efd";
		default: return "black";
	}
}

// helper: update state label in popup
function update_state_label(dialog, frm) {
	let new_state = frm.doc.workflow_state || "";
	let new_color = get_state_color(new_state);
	dialog.$wrapper.find(".state-label")
		.text(new_state)
		.css("color", new_color);
}

function update_table_status(docname, new_state) {
	if (!datatable) return;

	// Find the row index by docname
	const rowIndex = datatable.datamanager.data.findIndex(row => row.name === docname);

	if (rowIndex !== -1) {
		// Update the row's workflow_state
		datatable.datamanager.data[rowIndex].workflow_state = new_state;

		// Refresh only that row
		datatable.refreshRow(rowIndex);
	}
}




	//  Main HTML Layout for Preview
	let render_owner_details = async (frm) => {
	  let pubilc_sector_fields = "";
	let private_sector_fields = "";
	let citizen_extra_fields = "";
	let tree_transplant = "";
	let tree_cutting = "";
	let affrorestation = "";
	let ulb_for_afforestation = "";
	const demand_charges = await get_tree_cutting_demand_charges(frm.doc.name);
	let hide_charges = ["Pending", "Payment Success", "Approved by Clerk"].includes(frm.doc.workflow_state);
	const app_datetime = moment(frm.doc.creation).format("DD MMM YYYY, hh:mm A");


	if (frm.doc.requesting_authority === "Citizen") {
		citizen_extra_fields += render_details_block("Alternate Mobile Number", frm.doc.alternate_mobile_no);
		citizen_extra_fields += render_details_block("Email Address", frm.doc.email_address);
	}
	else if(frm.doc.requesting_authority === "Public Sector"){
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
	else if(frm.doc.requesting_authority === "Private Sector"){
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
			${render_details_block("Pin Code",frm.doc.office_pin_code)}

		</div>
		<hr/>
	`;
	}

	if (frm.doc.type_of_service === "Tree Transit"){
		tree_transplant += `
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
			<hr/>`;
			if (!hide_charges) {
				tree_transplant += `
					<hr/>
					<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Tree Transit Charges</h5>
					<div class="row mb-3">
						${render_details_block("Tree Transit Charges", demand_charges.tree_transplant_charges || 0)}
						${render_details_block("Other Charges", demand_charges.other_charges || 0)}
						${render_details_block("Total Charges", demand_charges.total_amount || 0)}
					</div>
					<hr/>
				`;
			}
			
			tree_transplant += `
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
	}else if(frm.doc.type_of_service === "Tree Cutting/Tree Trimming/Tree Transplant"){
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
				<hr/>`;
				if (!hide_charges) {
					tree_cutting += `
						<hr/>
						<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Tree Cutting/Tree Trimming Charges</h5>
						<div class="row mb-3">
							${render_details_block("Tree Trimming Charges", demand_charges.tree_trimming_charges || 0)}
							${render_details_block("Tree Cutting Charges", demand_charges.tree_cutting_charges || 0)}
							${render_details_block("Tree Transplant Charges", demand_charges.tree_transplant || 0)}
							${render_details_block("Compensatory Afforestation Charges", demand_charges.compensatory_afforestation_charges || 0)}
							${render_details_block("Other Charges", demand_charges.other_charges || 0)}
							${render_details_block("Total Charges", demand_charges.total_amount || 0)}
						</div>
						<hr/>
					`;
				}
		
		if(frm.doc.afforestation_proposed_by_self === 1) {
			affrorestation += `
				<h5 class="fw-semibold mb-2" style="color:#0d6efd;"></h5>
				<div class="row mb-3">
					${render_details_block("Compensatory Afforestation","Afforestation Proposed by Self")}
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
		}else if(frm.doc.pay_to_ulb_for_afforestation === 1) {
			ulb_for_afforestation += `
				<h5 class="fw-semibold mb-2" style="color:#0d6efd;"></h5>
				<div class="row mb-3">
					${render_details_block("Compensatory Afforestation","Pay to ULB for Afforestation")}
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
	   <div class="mb-2">
			<span class="fw-semibold">Application Date/Time :</span>
			<span class="ms-1">${app_datetime}</span>
		</div>

		<hr/>
		<div class="row mb-3">
		${render_details_block("City/ULB", [frm.doc.select_ulbcity,frm.doc.ulb_name].filter(Boolean).join(" "))}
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
		
		

		<hr/>
		
		${tree_transplant}
		${tree_cutting}
		${affrorestation}
		${ulb_for_afforestation}

		<!-- Attachments -->
		<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Attachments</h5>
		<div class="row mb-2">
		${render_attachments_child(frm)}
		</div>
		<hr/>

		<!-- Attachments -->
		<h5 class="fw-semibold mb-2" style="color:#0d6efd;">SI Attachments</h5>
		<div class="row mb-2">
		${render_demand_attachments_child(demand_charges)}
		</div>
		<hr/>

		${frm.doc?.clerk_remarks ? `
			<h5 class="fw-semibold mb-2" style="color:#0d6efd;">Clerk Remarks</h5>
			<div class="mb-2">${frm.doc.clerk_remarks}</div> <hr/>
		` : ''}

		${demand_charges?.remarks ? `
			<h5 class="fw-semibold mb-2" style="color:#0d6efd;">SI Remarks</h5>
			<div class="mb-2">${demand_charges.remarks}</div> <hr/>
		` : ''}


		${frm.doc?.er_remarks ? `
			<h5 class="fw-semibold mb-2" style="color:#0d6efd;">ER/ Garden officer Remarks</h5>
			<div class="mb-2">${frm.doc.er_remarks}</div><hr/>
		` : ''}


		${frm.doc?.hod_remarks ? `
			<h5 class="fw-semibold mb-2" style="color:#0d6efd;">HOD Remarks</h5>
			<div class="mb-2">${frm.doc.hod_remarks}</div><hr/>
		` : ''}
	   

		${frm.doc?.hod_completion_remarks ? `
			<h5 class="fw-semibold mb-2" style="color:#0d6efd;">HOD Completion Remarks</h5>
			<div class="mb-2">${frm.doc.hod_completion_remarks}</div><hr/>
		` : ''}
	  

		<div class="form-group" id="remarks-section" style="margin-top: 15px;">
			<label for="remarks" class="control-label" style="color:#0d6efd;">Remarks<span style="color:red">*</span></label>
			
			<textarea 
				id="remarks" 
				class="form-control" 
				placeholder="Enter remarks"
				required
				style="width:100%; min-height: 80px; margin-top: 8px;"
			></textarea>
		</div>

	</div>`;
	};
	

	//  Utility for showing a label + value (quarter width)
	function render_details_block (label, value){
	return `<div class="col-md-3 mb-2">
		<span class="text-muted">${label} :</span> 
		<strong>${value || ""}</strong>
	</div>`;
	};

	//  Utility for full-width fields (like Description of Work)
	let render_details_full = (label, value) => {
	return `<div class="col-12 mb-2">
		<span class="text-muted">${label} :</span> 
		<strong>${value || ""}</strong>
	</div>`;
	};

	//  Utility for attachments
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

		const document_attachments = frm.doc.document_attachment || [];
		const attachments_documents = frm.doc.attachments_documents || [];

		const all_attachments = [
			...document_attachments,
			...attachments_documents
		];

		if (!all_attachments.length) {
			return `
				<div class="col-12">
					<p class="text-muted">No attachments available.</p>
				</div>
			`;
		}
		const html = all_attachments
			.map(row => {
				const file_url = row.attachment || row.attachment_action;
				if (!file_url) return "";

				return render_attachment(
					row.document_name || row.attachment_type,
					file_url
				);
			})
			.join("");

		return html || `
			<div class="col-12">
				<p class="text-muted">No valid attachments available.</p>
			</div>
		`;
	};

	let render_demand_attachments_child = (demand_charges) => {

		const demand_atachments = demand_charges.attachment_response || [];

		const all_attachments = [
			...demand_atachments
		];

		if (!all_attachments.length) {
			return `
				<div class="col-12">
					<p class="text-muted">No attachments available.</p>
				</div>
			`;
		}
		const html = all_attachments
			.map(row => {
				const file_url = row.attachment || row.attachment_action;
				if (!file_url) return "";

				return render_attachment(
					row.document_name || row.attachment_type,
					file_url
				);
			})
			.join("");

		return html || `
			<div class="col-12">
				<p class="text-muted">No valid attachments available.</p>
			</div>
		`;
	};


	//  Render Timber Details Child Table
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


	//  Render tree Details Child Table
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
							<th>Attachmenets</th>
						</tr>
					</thead>
					<tbody>${rows}</tbody>
				</table>
			</div>`;
	}