frappe.pages['application-for-road'].on_page_load = function(wrapper) {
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
		{ fieldname: 'name', label: 'Application No.', fieldtype: 'Data', options:'Road Cutting Application', placeholder:"Enter Application No."},
		{ fieldname: 'concatenation_name', label: 'Applicant Name', fieldtype: 'Data', placeholder:"Enter Applicant Name"},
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
        method: 'citizen_services.road_cutting.page.application_for_road.get_action_item',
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
        { id: 'applicant_address', name: `<b>${__('Address')}</b>`, width: 250, editable: false , align: 'center'},
        { id: 'creation', name: `<b>${__('Application Date')}</b>`, width: 250, editable: false , align: 'center',
          format: (value, row) => {
                if (!value) return '';
                return frappe.datetime.str_to_user(value.split(' ')[0]); // formats date according to user’s locale
            }
        },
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
                            doctype: "Road Cutting Application",  // adjust if needed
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

        function renderPage(pageNo) {
            // wrapper.empty();

            // slice rows for current page
            let start = (pageNo - 1) * pageSize;
            let end = start + pageSize;
            let pageRows = rows.slice(start, end);

            // render datatable
            let datatable = new DataTable(wrapper[0], {
                columns: columns,
                data: pageRows,
                layout: "fixed",
                noDataMessage: "No data found",
                serialNoColumn: false
            });

            // pagination controls
            let pagination = $(`
                <div class="d-flex justify-content-center align-items-center mt-3">
                    <button class="btn btn-sm btn-light prev-btn me-3">Previous</button>
                    <span class="fw-bold">Page ${pageNo} of ${totalPages}</span>
                    <button class="btn btn-sm btn-light next-btn ms-3">Next</button>
                </div>
            `);
            wrapper.append(pagination);

            // enable/disable buttons
            pagination.find(".prev-btn").prop("disabled", pageNo === 1);
            pagination.find(".next-btn").prop("disabled", pageNo === totalPages);

            // events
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

        renderPage(currentPage);
    }

   let render_preview_popup = async function (frm, action_name) {
    let state = frm.doc.workflow_state || "";
    let color = get_state_color(state);

    const roles = frappe.user_roles || [];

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
            {
                fieldname: "remarks",
                fieldtype: "Small Text",
                label: "Remarks",
                reqd: 1,
            },
        ],
        size: "large",
    });

    // CASE 1: Pending → Road Cutting Clerk (Approve / Reject)
    if (state === "Pending" && roles.includes("Road Cutting Clerk")) {
        d.set_primary_action(__("Approve"), async function () {
            const remarks = d.get_value("remarks")?.trim();
            if (!remarks) return frappe.msgprint("Please enter remarks.");
            // if (!(update_clerk_remarks(frm))) return;
            await frappe.call({
                method: "frappe.client.set_value",
                args: {
                    doctype : "Road Cutting Application",
                    name: frm.doc.name,
                    fieldname: {clerk_remarks: remarks}
                    
                },
                freeze: true
            });
            frappe.call({
                method: "frappe.model.workflow.apply_workflow",
                args: {
                    doc: frm.doc,
                    action: "Approve"
                },
                freeze: true,
                freeze_message: __("Processing..."),
                callback: function (r) {
                    if (!r.exc) {
                        frappe.msgprint(__("Application Approved"));
                        frm.doc.workflow_state = "Approved by Clerk";
                        update_state_label(d, frm);
                        update_table_status(frm.doc.name, frm.doc.workflow_state);
                        d.hide();
                    }
                }
            });
        });

        d.set_secondary_action_label(__("Reject"));
        d.set_secondary_action(async function () {
            const remarks = d.get_value("remarks")?.trim();
            if (!remarks) return frappe.msgprint("Please enter remarks.");
            // if (!(update_clerk_remarks(frm))) return;
            await frappe.call({
                method: "frappe.client.set_value",
                args: {
                    doctype : "Road Cutting Application",
                    name: frm.doc.name,
                    fieldname: {clerk_remarks: remarks}
                    
                },
                freeze: true
            });
            frappe.call({
                method: "frappe.model.workflow.apply_workflow",
                args: {
                    doc: frm.doc,
                    action: "Reject"
                },
                freeze: true,
                freeze_message: __("Rejecting..."),
                callback: function (r) {
                    if (!r.exc) {
                        frappe.msgprint(__("Application Rejected"));
                        frm.doc.workflow_state = "Rejected";
                        update_state_label(d, frm);
                        update_table_status(frm.doc.name, frm.doc.workflow_state);
                        d.hide();
                    }
                }
            });
        });
    }

    // CASE 2: Payment Received → Road Cutting HOD (Approve only)
    else if (state === "Payment Received" && roles.includes("Road Cutting HOD")) {
        d.set_primary_action(__("Approve"), async function () {
            const remarks = d.get_value("remarks")?.trim();
            if (!remarks) return frappe.msgprint("Please enter remarks.");
            // if (!(update_hod_remarks(frm))) return;
            await frappe.call({
                method: "frappe.client.set_value",
                args: {
                    doctype : "Road Cutting Application",
                    name: frm.doc.name,
                    fieldname: {hod_remarks: remarks}
                    
                },
                freeze: true
            });
            frappe.call({
                method: "frappe.model.workflow.apply_workflow",
                args: {
                    doc: frm.doc,
                    action: "Approve"
                },
                freeze: true,
                freeze_message: __("Approving Application..."),
                callback: function (r) {
                    if (!r.exc) {
                        frappe.msgprint(__("Application Approved by HOD"));
                        frm.doc.workflow_state = "Approved by HOD";
                        update_state_label(d, frm);
                        update_table_status(frm.doc.name, frm.doc.workflow_state);
                        d.hide();
                    }
                }
            });
        });
    }

    // CASE 3: Final Inspected → Road Cutting HOD (Complete only)
    else if (state === "Final Inspected" && roles.includes("Road Cutting HOD")) {
        d.set_primary_action(__("Complete"), async function () {
            const remarks = d.get_value("remarks")?.trim();
            if (!remarks) return frappe.msgprint("Please enter remarks.");
            // if (!( update_hod_remarks(frm))) return;
            await frappe.call({
                method: "frappe.client.set_value",
                args: {
                    doctype : "Road Cutting Application",
                    name: frm.doc.name,
                    fieldname: {hod_completion_remarks: remarks}
                    
                },
                freeze: true
            });
            frappe.call({
                method: "frappe.model.workflow.apply_workflow",
                args: {
                    doc: frm.doc,
                    action: "Complete"
                },
                freeze: true,
                freeze_message: __("Completing Application..."),
                callback: function (r) {
                    if (!r.exc) {
                        frappe.msgprint(__("Application Completed"));
                        frm.doc.workflow_state = "Completed";
                        update_state_label(d, frm);
                        update_table_status(frm.doc.name, frm.doc.workflow_state);
                        d.hide();
                    }
                }
            });
        });
    }

    // If no matching role/state → disable actions
    else {
        d.set_primary_action(__("No Action Available"), () => {
            frappe.msgprint("You do not have permission to perform actions for this state.");
        });
        d.disable_primary_action();
    }
    // Style buttons after rendering
    d.$wrapper.find('.btn-primary').addClass('btn-success');  // green Approve
    d.$wrapper.find('.btn-secondary').addClass('btn-danger'); // red Reject

    // Positioning & styling
    d.$wrapper.find('.modal-dialog').css({
        'margin-left': 'auto',
        'margin-right': '0',
        'max-width': '50%'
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

let render_demand_attachments_child = (demand_charges) => {

	const attachments_demand = demand_charges.attachment_response || [];

	const all_attachments = [
		...attachments_demand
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

async function get_road_cutting_demand_charges(application_id) {
	// 1. Get demand values
	const res = await frappe.db.get_value(
		"Road Cutting Demand",
		{ application_id },
		[
			"drillingcutting_charges",
			"labour_charges",
			"security_deposit",
			"other_charges",
			"total_amount",
			"restoration_charges",
			"remarks",
			"name"
		]
	);

	// 2. Fetch attachments (wrap frappe.call in Promise)
	const attachment_response = await new Promise((resolve, reject) => {
		frappe.call({
			method: "citizen_services.road_cutting.page.application_for_road.fetch_and_set_attachment_data",
			args: {
				doctype: "Road Cutting Demand",
				application_id: application_id,
				config_list: ["Demand Attachments"]
			},
			callback: function (r) {
				resolve(r.message || {});
			},
			error: reject
		});
	});

	const attachments = attachment_response.attachments_demand || [];

	attachments.forEach(row => {
		console.log("Attachment URL:", row.attachment_action);
	});

	// 3. Return BOTH values together
	return {
		...(res.message || {
			drillingcutting_charges: 0,
			labour_charges: 0,
			security_deposit: 0,
			other_charges: 0,
			total_amount: 0,
			restoration_charges: 0,
			remarks: "",
			name: ""
		}),
		attachments_demand: attachments,
		attachment_response // full r.message if you need it elsewhere
	};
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




    // Main HTML Layout for Preview
    let render_owner_details = async (frm) => {
        let pubilc_sector_fields = "";
        let private_sector_fields = "";
        let citizen_extra_fields = "";
        const demand_charges = await get_road_cutting_demand_charges(frm.doc.name);
        let hide_charges = ["Pending", "Approved by Clerk"].includes(frm.doc.workflow_state);

      if (frm.doc.requesting_authority === "Citizen") {

        citizen_extra_fields +=`
        <div class="row mb-3">
            ${render_details_block("Alternate Mobile Number", frm.doc.alternate_mobile_no)}
            ${render_details_block("Email Address", frm.doc.email_address)}
        </div>`

      }
      else if(frm.doc.requesting_authority === "Public Sector"){
        pubilc_sector_fields += `
        <h5 class="fw-semibold mb-2" style="color:#0d6efd;">Department Details</h5>
        <div class="row mb-4">
            ${render_details_block("Organisation Name", frm.doc.organisation_name)}
            ${render_details_block("Department Name", frm.doc.department_name)}
            ${render_details_block("Contact Person", frm.doc.contact_person)}
            ${render_details_block("Office Contact No.", frm.doc.office_conatct_no)}
            ${render_details_block("Email Address", frm.doc.office_email_address)}
            ${render_details_block("Pin Code",frm.doc.office_pin_code)}

        </div>
        <hr/>
      `;

      }
      else if(frm.doc.requesting_authority === "Private Sector"){
        private_sector_fields += `
        <h5 class="fw-semibold mb-2" style="color:#0d6efd;">Company Details</h5>
        <div class="row mb-4">
            ${render_details_block("Company Name", frm.doc.company_name)}
            ${render_details_block("GST Number", frm.doc.gst_number)}
            ${render_details_block("Contact Person", frm.doc.company_conatct_person)}
            ${render_details_block("Office Contact No.", frm.doc.office_conatct_no)}
            ${render_details_block("Email Address", frm.doc.office_email_address)}
            ${render_details_block("Pin Code",frm.doc.office_pin_code)}
        </div>
        <hr/>
      `;
      }

      let road_cutting_by = "";

        if (frm.doc.citizen) {
        road_cutting_by = frm.doc.ulb ? "Citizen / ULB" : "Citizen";
        } 
        else if (frm.doc.organisation) {
        road_cutting_by = frm.doc.ulb ? "Organisation / ULB" : "Organisation";
        }
        else if (frm.doc.company) {
        road_cutting_by = frm.doc.ulb ? "Company / ULB" : "Company";
        }
        else if(frm.doc.ulb) {
            road_cutting_by = frm.doc.ulb ? "ULB" : "ULB";
        }

      return `
      <div class="preview-container" style="font-size:14px; line-height:1.6;">
        <!-- Header -->
        <div class="row mb-4">
          ${render_details_block("City/ULB", [frm.doc.select_ulbcity,frm.doc.ulb_name].filter(Boolean).join(" "))}
          ${render_details_block("Requesting Authority", frm.doc.requesting_authority)}
        </div>

        <hr/>

        <!-- Applicant Details -->
        <h5 class="fw-semibold mb-2" style="color:#0d6efd;">Applicant Details</h5>
        <div class="row mb-3">
          ${render_details_block(
            "Name",
            [frm.doc.first_name, frm.doc.middle_name, frm.doc.last_name].filter(Boolean).join(" ")
          )}
          ${render_details_block("Mobile Number", frm.doc.mobile_number)}
        </div>
         ${citizen_extra_fields}
        <div class="row mb-4">
            ${render_details_block("Address", frm.doc.applicant_address)}
            ${render_details_block("Landmark", frm.doc.applicant_landmark)}
            ${render_details_block("Pin Code", frm.doc.pin_code)}
        </div>

        <hr/>
          ${pubilc_sector_fields}
          ${private_sector_fields}
        
        <!-- Road Description -->
        <h5 class="fw-semibold mb-2" style="color:#0d6efd;">Description of Road</h5>
        <div class="row mb-4">
          ${render_details_block("Road Type", frm.doc.road_type)}
          ${render_details_block("Road/Lane Name", frm.doc.road_name)}
          ${render_details_block("Grade", frm.doc.grade)}
          ${render_details_block("From House No./Location", frm.doc.from_house_nolocation)}
        </div>
        <div class="row mb-4">
          ${render_details_block("To House No./Location", frm.doc.to_house_nolocation)}
          ${render_details_block("Length (in Meter)", frm.doc.lengthin_meter)}
          ${render_details_block("Width (in Meter)", frm.doc.widthin_meter)}
          ${render_details_block("Depth (in Meter)", frm.doc.heightin_meter)}
        </div>
        <div class="row mb-4">
          ${render_ward_field(frm)}
          ${render_details_block("Purpose of Road Cutting", frm.doc.purpose_of_road_cutting)}
            ${
                frm.doc.purpose_of_road_cutting === "Other"
                ? render_details_block("Specify", frm.doc.specify)
                : ""
            }
        </div>
        <hr/>
        ${render_details_full("Description of Work", frm.doc.description_of_work)}

        <hr/>

        <!-- Road Cutting Responsibility -->
            ${render_details_full("Road Cutting to Be Done By", road_cutting_by)}
        <hr/>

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

        
        <hr/>
        <h5 class="fw-semibold mb-2" style="color:#0d6efd;">Road Cutting Charges</h5>
        <div class="row mb-3">
            ${render_details_block("Drilling Charges", demand_charges?.drillingcutting_charges || 0)}
            ${render_details_block("Labour Charges", demand_charges?.labour_charges || 0)}
            ${render_details_block("Security Deposit", demand_charges?.security_deposit || 0)}
            ${render_details_block("Restoration Charges", demand_charges?.restoration_charges || 0)}
            ${render_details_block("Other Charges", demand_charges?.other_charges || 0)}
            ${render_details_block("Total Charges", demand_charges?.total_amount || 0)}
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


		${frm.doc?.hod_remarks ? `
			<h5 class="fw-semibold mb-2" style="color:#0d6efd;">HOD Remarks</h5>
			<div class="mb-2">${frm.doc.hod_remarks}</div><hr/>
		` : ''}
	   

		${frm.doc?.hod_completion_remarks ? `
			<h5 class="fw-semibold mb-2" style="color:#0d6efd;">HOD Completion Remarks</h5>
			<div class="mb-2">${frm.doc.hod_completion_remarks}</div><hr/>
		` : ''}
		  
      </div>`;
    };

    // Utility for showing a label + value (quarter width)
    let render_details_block = (label, value) => {
      return `<div class="col-md-3 mb-2">
        <span class="text-muted">${label} :</span> 
        <strong>${value || ""}</strong>
      </div>`;
    };

    // Utility for full-width fields (like Description of Work)
    let render_details_full = (label, value) => {
      return `<div class="col-12 mb-2">
        <span class="text-muted">${label} :</span> 
        <strong>${value || ""}</strong>
      </div>`;
    };

    // Utility for attachments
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



    // // Render attachments dynamically from child table
    // let render_attachments_child = (frm) => {
    //     if (!frm.doc.document_attachment || frm.doc.document_attachment.length === 0) {
    //         return `<div class="col-12"><p class="text-muted">No attachments available.</p></div>`;
    //     }

    //     return frm.doc.document_attachment
    //         .map(row => {
    //             if (!row.attachment_action) {
    //                 return ""; // skip rows without file
    //             }
    //             return render_attachment(row.attachment_type || "Attachment", row.attachment_action);
    //         })
    //         .join("") || `<div class="col-12"><p class="text-muted">No valid attachments available.</p></div>`;
    // };

	let render_attachments_child = (frm) => {

		const document_attachment = frm.doc.document_attachment || [];
		const bank_guarantee = frm.doc.bank_guarantee || [];
		const final_inspection_attachments = frm.doc.final_inspection_attachments || [];

		const all_attachments = [
			...document_attachment,
			...bank_guarantee,
			...final_inspection_attachments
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


    let render_ward_field = (frm) => {
    // Citizen case → single ward & zone field
    if (frm.doc.requesting_authority === "Citizen") {
        return `
            ${render_details_block("Ward", frm.doc.ward.map(w => w.ward) || "-")}
            ${render_details_block("Zone", frm.doc.ward.map(w => w.zone) || "-")}
        `;
    }

    //  Public or Private Sector → from child table
    if (
        (frm.doc.requesting_authority === "Public Sector" ||
            frm.doc.requesting_authority === "Private Sector") &&
        frm.doc.ward &&
        frm.doc.ward.length > 0
    ) {
        const wardList = frm.doc.ward.map(w => w.ward).filter(Boolean).join(", ");
        const zoneList = frm.doc.ward.map(w => w.zone).filter(Boolean).join(", ");

        return `
            ${render_details_block("Ward", wardList || "-")}
            ${render_details_block("Zone", zoneList || "-")}
        `;
    }

    return "";
};


async function update_hod_remarks(frm) {
    let remarks = $("#remarks").val();

    await frappe.call({
        method: "frappe.client.set_value",
        args: {
            doctype : "Road Cutting Application",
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
            doctype : "Road Cutting Application",
            name: frm.doc.name,
            fieldname: {clerk_remarks: remarks}
            
        },
        freeze: true
    });

    // Reload doc into frm
    // frm.doc = await frappe.db.get_doc(frm.doctype, frm.doc.name);

    return true;
}