// Global datatable reference so helpers like update_table_status can access it
let hoardingActionDatatable = null;

frappe.pages['hoarding-license-action-item'].on_page_load = function(wrapper) {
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
    {fieldname: 'select_ulb', label: __('Select ULB/City'), fieldtype: 'Link', options: "ULB",reqd:1,placeholder:"Select"},
    { fieldname: 'category', label: 'Category', fieldtype: 'Select', options:['Hoarding Company','Hoarding License Registration'], reqd:1},
    { fieldname: 'name', label: 'Application No.', fieldtype: 'Data'},
    { fieldname: "workflow_state", label: __("Status"), fieldtype: "Link", options: "Workflow State", placeholder: __("Select"), get_query: function() {
                const application_type = page.category.get_value()
                let work_flow_name = "";
                switch (application_type) {
                    case "Hoarding License Registration":
                        work_flow_name = "Application For Hoarding Registration";
                        break;
                    case "Hoarding Company":
                        work_flow_name = "Hoarding-License";
                        break;
                    default:
                        work_flow_name = "";
                }
                return {
                    query: "citizen_services.hoarding_license.query.filter_query.get_workflow_state",
                    filters: {
                        work_flow_name: work_flow_name
                    }
                };
            } },
    { fieldname: 'property_agency_owner_name', label: 'Property/ Agency/ Owner Name', fieldtype: 'Data'},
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

     if(frappe.session.user!="Administrator") {
		frappe.call({
		  method: 'frappe.client.get_value',
		  args: {
		  'doctype': 'User Permission',
		  'filters': {'user': frappe.session.user, 'allow': "ULB"},
		  'fieldname': [
			'for_value'
		  ]
		  },
		  callback: function(r) {
		  if (!r.exc) {
			page["select_ulb"].set_value(r.message.for_value);
		  }
		  }
		  });
	  }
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
        select_ulb: page.select_ulb.get_value(),
        property_agency_owner_name: page.property_agency_owner_name.get_value(),
        name: page.name.get_value(),
        workflow_state: page.workflow_state.get_value(),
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
    if (!page.select_ulb.get_value()) {
        frappe.msgprint({
            title: __('Warning'),
            indicator: 'orange',
            message: __('Please select a ULB before searching.')
        });
        return false;
    }
    if (!page.category.get_value()) {
        frappe.msgprint({
            title: __('Warning'),
            indicator: 'orange',
            message: __('Please select a Category before searching.')
        });
        return false;
    }
    return true;
}
let data = [];
function search_properties_(filters, page) {
    const required_filters = ['select_ulb'];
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

    if(page.category.get_value()=='Hoarding Company') {
        frappe.call({
            method: 'citizen_services.hoarding_license.page.hoarding_license_action_item.get_action_item',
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
    }else{
        frappe.call({
            method: 'citizen_services.hoarding_license.page.hoarding_license_action_item.get_action_item_non_company',
            args: { filters: {...filters} },
            freeze: true,
            freeze_message: __("Searching Results..."),
            callback: function (r) {
                if (r.message) {
                    page.total_results = r.message.total_results;
                    // update_pagination_(page);
                    display_results_non_company(r.message.results, page);
                }
            }
        });
    }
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
        { id: 'property_agency_owner_name', name: `<b>${__('Applicant Name')}</b>`, width: 250, editable: false, align: 'center'  },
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
              case 'payment received':
                  color = '#0d6efd'; 
                  break;
              default:
                  color = 'black';
          }

          return `<span style="color:${color}; font-weight:500;">${value}</span>`;
      }
        },
      ];

    hoardingActionDatatable = new frappe.DataTable(table_container[0], {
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
                            doctype: "Hoarding Company Registration",
                            name: action_name
                        },
                        callback: function (r) {
                            if (r.message) {
                                frappe.set_route(`/app/hoarding-company-registration/${action_name}`)
                            } else {
                                frappe.msgprint("No details found for: " + action_name);
                            }
                        }
                    });
                }
            });
        }, 100);
		
        render_paginated_table(wrapper, columns, results, 10)
	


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
}


function display_results_non_company(results, page) {
    const filters = gather_filters_(page);    
    $(page.body).find('.result-container-').remove();
    $(page.body).find('.datatable-wrapper, .result-container').remove();
		const wrapper = $('<div class="datatable-wrapper" style="margin-top: 20px;"></div>').appendTo(page.body);
		const table_container = $('<div class="transaction-table- result-container"></div>').appendTo(wrapper);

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
        { id: 'applicant_name', name: `<b>${__('Applicant Name')}</b>`, width: 250, editable: false, align: 'center'  },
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
        { id: 'owner', name: `<b>${__('Applied By')}</b>`, width: 250, editable: false, align: 'center'},
        { id: 'modified_by', name: `<b>${__('Approved By')}</b>`, width: 250, editable: false, align: 'center'},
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
              case 'approved by hod':
                  color = '#0d6efd'; // bootstrap primary blue
                  break;
              case 'inspection done':
                  color = '#b86e0eff'; 
                  break;
              case 'payment received':
                  color = '#0d6efd'; 
                  break;
              default:
                  color = 'black';
          }

          return `<span style="color:${color}; font-weight:500;">${value}</span>`;
      }
        },
      ];

    page.data_for_table = results;  

    hoardingActionDatatable = new frappe.DataTable(table_container[0], {
        columns: columns,
        data: results,
        serialNoColumn: true,
        layout: 'fixed',
        checkboxColumn: false,
        noDataMessage: __('No Data Found')
    });

    $(table_container).on('mouseenter', '.dt-row', function () {
        $(this).css('cursor', 'pointer');
    });

    $(table_container).find('.dt-cell__content').css({ 'text-align': 'center' });

   
    
    setTimeout(() => {
            $(document).off('click', '.clickable-id').on('click', '.clickable-id', function () {
                const action_name = $(this).text().trim();
                if (action_name) {
                    frappe.call({
                        method: "frappe.client.get",
                        args: {
                            doctype: "Application For Hoarding Registration",
                            name: action_name
                        },
                        callback: function (r) {
                            if (r.message) {
                                frappe.set_route(`/app/application-for-hoarding-registration/${action_name}`)
                            } else {
                                frappe.msgprint("No details found for: " + action_name);
                            }
                        }
                    });
                }
            });
        }, 100);
		
        render_paginated_table(wrapper, columns, results, 10)
	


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