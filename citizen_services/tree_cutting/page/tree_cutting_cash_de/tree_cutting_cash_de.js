frappe.pages['tree-cutting-cash-de'].on_page_load = function(wrapper) {
	$(wrapper).empty();
	make_ulb_page(wrapper);
	
}

function make_ulb_page(wrapper) {
    const field_wrappers = {};
    let datatable;
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Cash Desk',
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
   
    $(`<h4 class="form-section-heading">${__("Search Criteria")}</h4>`).appendTo(page.body);

    // 🟦 FIX: renamed to filter_definitions
    const filter_definitions = [
      {
        fieldname: 'select_ulbcity',
        label: __('Select ULB/City'),
        fieldtype: 'Link',
        options: "ULB",
        reqd: 1,
        placeholder: "Select"
      },
      { fieldname: 'name', label: 'Application No.', fieldtype: 'Data', placeholder:"Enter Application No." },
      { fieldname: 'concatenation_name', label: 'Applicant Name', fieldtype: 'Data', placeholder:"Enter Applicant Name" },
      { fieldname: 'mobile_number', label: 'Mobile Number', fieldtype: 'Data', placeholder:"Enter Mobile Number" },
      { fieldname: 'email_address', label: __('Email ID'), fieldtype: 'Data', placeholder:"Enter Email Address" }
    ];

    // Create filter input fields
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
            page.body.find('.result-container-tccd').remove();
        };
    });

    // Buttons
    const button_group = $(`
        <div class="form-group row">
            <div class="col-sm-12 text-right">
                <button class="btn btn-outline-danger border border-danger clear-btn-tccd btn-md px-5 mr-2" id="clear_btn_tccd">${__('Clear')}</button>
                <button class="btn btn-primary search-btn-tccd btn-md px-5" id="search_btn_tccd">${__('Search')}</button>
            </div>
        </div>
    `).appendTo(page.body);

    // Search button
    $('#search_btn_tccd').on('click', function () {
        if (!validate_filters_tccd(page)) return;

        const filters = gather_filters_tccd(page);
        page.current_page = 1;
        search_properties_tccd(filters, page);
    });

    // Clear button
    $('#clear_btn_tccd').on('click', function () {
        clear_filters_tccd(page, filter_definitions);
    });

    update_pagination_tccd(page);
}

function gather_filters_tccd(page) {
    return {
        select_ulbcity: page.select_ulbcity.get_value(),
        concatenation_name: page.concatenation_name.get_value(),
        name: page.name.get_value(),
        mobile_number: page.mobile_number.get_value(),
        email_address: page.email_address.get_value(),
        page: page.current_page,
        page_size: page.page_size
    };
}

function clear_filters_tccd(page, filter_definitions) {
    filter_definitions.forEach(filter => {
        page[filter.fieldname].set_value('');
    });
}

function validate_filters_tccd(page) {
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
// let data = [];
function search_properties_tccd(filters, page) {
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

    page.body.find('.result-container-tccd').remove();
    frappe.call({
        method: 'citizen_services.tree_cutting.page.tree_cutting_cash_de.cash_desk_list',
        args: { filters: {...filters} },
        freeze: true,
        freeze_message: __("Searching Results..."),
        callback: function (r) {
            if (r.message) {
                page.total_results = r.message.total_results;
                update_pagination_tccd(page);
                display_results_tccd(r.message.results, page);
            }
        }
    });
}

function update_results_tccd(page) {
    const filters = gather_filters_tccd(page);
    search_properties_tccd(filters, page);
}

function display_results_tccd(results, page) {
    const filters = gather_filters_tccd(page);    
    $(page.body).find('.result-container-tccd').remove();

    const table_container = $('<div class="transaction-table-tccd result-container-tccd" style="margin-top: 20px;"></div>').appendTo(page.body);

    const columns = [
        {
            id: 'name',
            name: `<b>${__('Application No.')}</b>`,
            width: 350,
            editable: false,align: 'center',
			format: (value, row) => {
				return `<span class="clickable-id" style="color:#007bff; cursor:pointer;">${value}</span>`;
			}
        },
        { id: 'concatenation_name', name: `<b>${__('Applicant Name')}</b>`,width:350, editable: false ,align: 'center'},
        { id: 'address', name: `<b>${__('Address')}</b>`, width:350,editable: false ,align: 'center'},
        {
			id: "creation",
			name: `<b>${__('Application Date')}</b>`,
			width: 250,
			editable: false,
			align: 'center',
			format: (value, row) => {
                if (!value) return '';
                return frappe.datetime.str_to_user(value.split(' ')[0]);
            }
		},
        { id: "requesting_authority", name: `<b>${__('Requested By')}</b>`, width: 350, editable: false ,align: 'center'},
		{ id: "workflow_state", name: `<b>${__('Status')}</b>`, width: 350, editable: false ,align: 'center'},

    ];

    const datatable = new frappe.DataTable(table_container[0], {
        columns: columns,
        data: results,
        serialNoColumn: true,
        layout: 'fixed',
        checkboxColumn: false,
        noDataMessage: __('No Data Found')
    });



    $(document).off('click', '.clickable-id').on('click', '.clickable-id', function () {
      const application_id = $(this).text().trim();
      if (!application_id) return;
        display_results_tccd(results, page)
      const rowData = results.find(row => String(row.name) === String(application_id));

      if (rowData) {
          frappe.new_doc("Tree Cutting Cash Desk", {
              application_id: application_id,
              // application_no: rowData.application_no // if you need it
          });
      } else {
          frappe.msgprint("No data found for this application.");
      }
  });

    update_pagination_tccd(page)

    

    const pagination_controls = $(`
        <div class="form-group row result-container-tccd align-items-center" style="margin-top: 15px;">
            <div class="col text-center">
                <button id="prev_btn_tccd" class="btn btn-secondary" ${page.current_page === 1 ? 'disabled' : ''}>${__('Previous')}</button>
                <span id="page_info_tccd" style="margin: 0 10px;">Page ${page.current_page}</span>
                <button id="next_btn_tccd" class="btn btn-secondary" ${page.current_page * page.page_size >= page.total_results ? 'disabled' : ''}>${__('Next')}</button>
            </div>
        </div>
    `).appendTo(table_container);

    // Event listeners for pagination buttons
    $('#prev_btn_tccd').on('click', function () {
        if (page.current_page > 1) {
            page.current_page--;
            update_results_tccd(page);
        }
    });

    $('#next_btn_tccd').on('click', function () {
        if (page.current_page * page.page_size < page.total_results) {
            page.current_page++;
            update_results_tccd(page);
        }
    });

    update_pagination_tccd(page);

}

function update_pagination_tccd(page) {
    $('#page_info_tccd').text(`Page ${page.current_page}`);
    $('#prev_btn_tccd').prop('disabled', page.current_page === 1);
    $('#next_btn_tccd').prop('disabled', page.current_page * page.page_size >= page.total_results);
}


