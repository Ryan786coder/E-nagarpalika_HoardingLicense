

frappe.pages['tree-cutting-certificate'].on_page_load = function(wrapper) {
	$(wrapper).empty();
    make_ulb_page(wrapper);
};

function make_ulb_page(wrapper) {
    const field_wrappers = {};
    let datatable;
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Download Certificate',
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
      fieldname: 'select_ulbcity', label: __('Select ULB/City'), fieldtype: 'Link', options: "ULB",placeholder:"Select"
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
        // if (!validate_filters_(page)) return;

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
        // concatenation_name: page.concatenation_name.get_value(),
        name: page.name.get_value(),
        // mobile_number: page.mobile_number.get_value(),
        page: page.current_page,
        page_size: page.page_size
    };
}

function clear_filters_(page, filter_definitions) {
    filter_definitions.forEach(filter => {
        page[filter.fieldname].set_value('');
    });
}

// function validate_filters_(page) {
//     if (!page.select_ulbcity.get_value()) {
//         frappe.msgprint({
//             title: __('ULB Missing'),
//             indicator: 'red',
//             message: __('Please select the ULB before searching.')
//         });
//         return false;
//     }
//     return true;
// }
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
					download_certificate(action_name);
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

function download_certificate(name) {
	if (!name) return;

	frappe.confirm(
		'Do you want to download the certificate?',
		() => {
			window.location.href = 
				"/api/method/citizen_services.tree_cutting.search_download_certificate?reg_id=" + name;
		},
		() => {
		}
	);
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

