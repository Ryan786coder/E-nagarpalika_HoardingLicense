frappe.pages['tree-cutting-cheque'].on_page_show = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Cheque Approval',
		single_column: true
	});

	page.current_page = 1;
	page.page_size = 10;
	page.total_results = 0;

	page.clear_actions();
	page.clear_menu();
	page.clear_custom_actions();

	$(page.body).addClass("page-layout-main-section");

	$(`<h4 class="form-section-heading">${__("Search Criteria")}</h4>`).appendTo(page.body);

	page.search_filters = define_filters()

	const filter_group = $('<div class="row"></div>').appendTo(page.body);
	page.search_filters.forEach((filter) => {
		const field_wrapper = $('<div class="col-md-3"></div>').appendTo(
		filter_group
		);
		const field = frappe.ui.form.make_control({
			df: filter,
			parent: field_wrapper,
			render_input: true,
		});
		field.refresh();
		page[filter.fieldname] = field;
	});

	add_action_buttons(page);
	bind_event_handler(page);

}

let define_filters = () => {
	return [
		{
			fieldname: "select_ulbcity",
			label: __("ULB Code"),
			fieldtype: "Link",
			options: "ULB",
			reqd: true,
			placeholder: __("ULB(auto fill per user authorization)")
		},
		{
		  fieldname: "cheque_number",
		  label: __("Cheque Number"),
		  fieldtype: "Data",
		  placeholder: __("Enter Cheque Number")
		},
		{
		  fieldname: "application_id",
		  label: __("Application ID"),
		  fieldtype: "Data",
		  options: "",
		  placeholder: __("Enter Application Id")
		},
		{
		  fieldname: "name",
		  label: __("Cash Desk ID"),
		  fieldtype: "Data",
		  options: "Tree Cutting Cash Desk",
		  placeholder: __("Enter Cash Desk ID")
		},
	  ];
}

let add_action_buttons = (page) => {
	const button_group = $(`
		<div class="form-group row mt-5">
			<div class="col-sm-12 text-right">
				<button class="btn btn-primary search-btn btn-md px-5" id="search_btn">${__("Get Pending Cheques")}</button>
			</div>
		</div>
	`).appendTo(page.body);
}

let bind_event_handler = (page) => {
	const filters = gather_filters_(page);
	$(".search-btn").on("click", function () {
		if (!validate_filters_(page)) return;

        const filters = gather_filters_(page);
        page.current_page = 1;
		get_approval_data(filters,page)
	})
}

function gather_filters_(page) {
    return {
        select_ulbcity: page.select_ulbcity.get_value(),
        cheque_number: page.cheque_number.get_value(),
        application_id: page.application_id.get_value(),
        name: page.name.get_value(),
        
    };
}

function get_approval_data(filters,page) {
    page.body.find('.result-container-').remove();
	page.filters = gather_filters_(page);
	
    frappe.call({
        method: 'citizen_services.tree_cutting.page.tree_cutting_cheque.cheque_data',
        args: { filters: {...filters},
	 	page: page.current_page, 
        page_size: page.page_size  },
        freeze: true,
        freeze_message: __("Searching Results..."),
        callback: function (r) {
            if (r.message) {
				results = r.message || []
               
				if (results.length > 0) {
					display_results(results, page);
					create_pagination_controls(page);
				} else {
					display_no_results_message(page);
				}
            }
        }
    });
}


let get_filters = (page) => {
	filters = {};
	page.search_filters.forEach((filter) => {

		if (page[filter.fieldname].get_value()){
			filters[filter.fieldname] = page[filter.fieldname].get_value();
		}
	});
	page.filters = filters
	return filters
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

function display_results(results, page) {
	const filters = gather_filters_(page);
    if (!Array.isArray(results)) {
        return;
    }

    // Remove old table
    if (page.result_container) page.result_container.remove();

    // Create new container
    page.result_container = $(`
        <div class="result-container-wtcq" id="result-container-wtcq">
            <h4 class="form-section-heading">${__("Cheque Details Found")}</h4>
        </div>
    `).appendTo(page.body);

	const columns = [
        {
          id: 'name',
          name: `<b>${__('Cash Desk ID')}</b>`,
          width: 300,
          editable: false,
                  align: 'center',
          format: (value, row) => {
            return `<span class="clickable-id" style="color:#007bff; cursor:pointer;">${value}</span>`;
          }
        },
        { id: 'applicant_name', name: `<b>${__('Applicant Name')}</b>`, width: 250, editable: false, align: 'center'  },
        { id: 'mobile_number', name: `<b>${__('Mobile Number')}</b>`, width: 250, editable: false, align: 'center' },
        { id: 'ulb_name', name: `<b>${__('ULB')}</b>`, width: 250, editable: false, align: 'center' },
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
		{ id: 'type_of_service', name: `<b>${__('Type of Service')}</b>`, width: 250, editable: false, align: 'center'},
		{ id: 'application_id', name: `<b>${__('Application ID')}</b>`, width: 250, editable: false, align: 'center'},
        { id: 'cheque_drawer_name', name: `<b>${__('Cheque Drawer')}</b>`, width: 250, editable: false, align: 'center'},
		{ id: 'cheque_bank_name', name: `<b>${__('Cheque Bank Name')}</b>`, width: 250, editable: false, align: 'center'},
		{ id: 'cheque_date', name: `<b>${__('Cheque Date')}</b>`, width: 250, editable: false, align: 'center'},
		{ id: 'cheque_number', name: `<b>${__('Cheque Number')}</b>`, width: 250, editable: false, align: 'center'},
		{ id: 'payment_status', name: `<b>${__('Status')}</b>`, width: 250, editable: false, align: 'center'},
		{ id: 'total_amount', name: `<b>${__('Total Amount')}</b>`, width: 250, editable: false, align: 'center'},
      ];

    const datatable = new frappe.DataTable(page.result_container[0], {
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
                            doctype: "Tree Cutting Cash Desk",  // adjust if needed
                            name: action_name
                        },
                        callback: function (r) {
                           frappe.set_route(`app/tree-cutting-cash-desk/${action_name}`); 
                        }
                    });
                }
            });
        }, 100);
		
}

let create_pagination_controls = (page) => {
	page.body.find(".pagination-container-wtcq").remove();

	page.pagination_container = $('<div class="pagination-container-wtcq text-center" style="margin-top: 20px;"></div>').appendTo(page.body);
	const filters = gather_filters_(page);
	// Previous Button
	$('<button id="prev_btn" class="btn btn-secondary">Previous</button>')
		.appendTo(page.pagination_container)
		.prop('disabled', page.current_page === 1)
		.on('click', function () {
			if (page.current_page > 1) {
				page.current_page--;
				get_approval_data(filters,page);
			}
		});

	// Page info
	$('<span class="mx-2">')
		.text(__('Page {0}', [page.current_page]))
		.appendTo(page.pagination_container);

	// Next Button
	$('<button id="next_btn" class="btn btn-secondary">Next</button>')
		.appendTo(page.pagination_container)
		.on('click', function () {
			page.current_page++;
			get_approval_data(filters,page);
		});
}

function display_no_results_message(page) {
	if (page.result_container) {
		page.result_container.remove()	
	}

	if (page.pagination_container) {
		page.pagination_container.remove()
	}

	page.current_page = 1;
	page.page_size = 10;

	page.result_container = $('<div class="result-container-wtcq"></div>').appendTo(
	  page.body
	);
	const message = $(`<div>${__("No  Data found based on the Search.")}</div>`)
	  .css({
		"text-align": "center",
		"font-weight": "bold",
		padding: "200px",
		color: "#000000",
		"background-color": "#eef2ff",
		border: "2px solid #000000",
		"border-radius": "5px",
	  })
	  .appendTo(page.result_container);
}
