frappe.pages['cs-mc-cash-desk'].on_page_show = function(wrapper) {
    $(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Cash Desk',
		single_column: true
	});


	page.current_page = 1;
    page.page_size = 20;
    page.total_results = 0;
 
    page.clear_actions();
    page.clear_menu();
    page.clear_custom_actions();
    $(page.body).addClass("page-layout-main-section");


    setTimeout(() => {
        let $actions_area = $(wrapper).find('.page-head-content .page-actions .standard-actions');

        $actions_area.prepend(`
            <div class="custom-btn-group flex gap-2 mr-3">
                <button class="btn btn-primary btn-sm", id="action-item">
                    📝 Action Items
                </button>
                <button class="btn btn-primary btn-sm", id="new-registration">
                    ➕ New Registration
                </button>
            </div>
        `);

        $(wrapper).find('#action-item').on('click', function() {
            frappe.set_route("app", "mc-cs-action-item")
            window.location.reload();
        });

        $(wrapper).find('#new-registration').on('click', function() {
            frappe.set_route("app", "marriage-certificate-registration", "new-marriage-certificate");
        });
    }, 100);


    $(`<h4 class="form-section-heading-fn-ai">${__("Search Criteria")}</h4>`).appendTo(page.body);

    const search_filters = [
        { 
            fieldname: "ulb_city_code",
            label: __("ULB / City"),
            fieldtype: "Link",
            options: "ULB",
            reqd: 1,
            placeholder: __("Select ULB / City")
        },
        {
            fieldname: 'name',
            label: __('Application Number'),
            fieldtype: 'Link',
            options: 'Marriage Certificate Registration',
            reqd: 0,
            placeholder: __("Enter Application Number")
        },
        {
            fieldname: "date_of_marriage",
            label: __("Date of Marriage"),
            fieldtype: 'Date',
            reqd: 0,
            placeholder: __("Select Marriage Date")
        },
        { 
            fieldname: "bride_first_name",
            label: __("Bride First Name"),
            fieldtype: "Data",
            reqd: 0,
            placeholder: __("Enter Bride's First Name")
        },
        {
            fieldname: "bride_last_name",
            label: __("Bride Last Name"),
            fieldtype: "Data",
            reqd: 0,
            placeholder: __("Enter Bride's Last Name")
        },
        { 
            fieldname: "groom_first_name",
            label: __("Groom First Name"),
            fieldtype: "Data",
            reqd: 0,
            placeholder: __("Enter Groom's First Name")
        },
        {
            fieldname: "groom_last_name",
            label: __("Groom Last Name"),
            fieldtype: "Data",
            reqd: 0,
            placeholder: __("Enter Groom's Last Name")
        },
    ];


	const filter_group = $('<div class="row"></div>').appendTo(page.body);
    const filter_controls = {};

	search_filters.forEach(filter => {
        const field_wrapper = $('<div class="col-md-3"></div>').appendTo(filter_group);
        const field = frappe.ui.form.make_control({
            df: filter,
            parent: field_wrapper,
            render_input: true
        });
        field.refresh();

		page[filter.fieldname] = field;
        filter_controls[filter.fieldname] = field_wrapper;
    });

	$('<hr>').appendTo(page.body);


    function gather_filters_fn_ai(page) {
        const filters = {};
        search_filters.forEach(filter => {
            if (page[filter.fieldname].get_value()) {
                filters[filter.fieldname] = page[filter.fieldname].get_value();
            }            
        });
        filters['workflow_state'] = "Approved"
        return filters;
    }

	const button_group = $(`
        <div class="form-group row">
            <div class="col-md-12 text-right">
                <button class="btn btn-outline-danger border border-danger btn-md mr-2" id="clear_btn_fn_ai">${__('Clear')}</button>
                <button class="btn btn-primary btn-md" id="search_btn_fn_ai">${__('Search')}</button>
            </div>
        </div>
    `).appendTo(page.body);

    $('#clear_btn_fn_ai').on('click', function () {
        search_filters.forEach(filter => {
            if (page[filter.fieldname]) {
                page[filter.fieldname].set_value("");
            }
        });

        $(page.body).find('.result-container-fn-ai').remove();
        $(page.body).find('.pagination-controls').remove();

        page.current_page = 1;
        page.total_results = 0;
    });

    $('#clear_btn_fn_ai').on('click', function () {
        search_filters.forEach(filter => {
            if (page[filter.fieldname]) {
                page[filter.fieldname].set_value("");
            }
        });

        $(page.body).find('.result-container-fn-ai').remove();
        $(page.body).find('.pagination-controls').remove();

        page.current_page = 1;
        page.total_results = 0;
    });

	$('#search_btn_fn_ai').on('click', function () {
        page.current_page = 1;
        const filters = gather_filters_fn_ai(page);
        search_pending_applications(filters, page);
    });

	function search_pending_applications(filters, page) {
        $(page.body).find(`.result-container-fn-ai,#download_excel_btn_fn_ai`).remove();
        frappe.call({
            method: 'citizen_services.marriage_certificate.page.mc_cs_action_item.mc_cs_action_item.search_pending_applications',
            args: { page: page.current_page, page_size: page.page_size, ...filters},
            freeze: true,
            freeze_message: __("Searching..."),
            callback: function (r) {
                if (r.message) {
                    page.total_results = r.message.total_results;
                    display_results(r.message.results, page);
                    update_pagination(page);
                } else {
                    display_no_results_message_fn_ai(page);
                }
            }
        });
    }

    function display_results(results, page) {
        if (!results || results.length === 0) {
            display_no_results_message_fn_ai(page);
            return;
        }
 
        $(page.body).find('.result-container-fn-ai').remove();
 
        const result_container = $('<div class="transaction-table result-container-fn-ai" style="margin-top: 20px;"></div>').appendTo(page.body);
 
        const columns = [
            { id: 'name', name: __('Application No.'), width: 220, editable: false },
            { id: 'date_of_marriage', name: __('Date of Marriage'), width: 200, editable: false },
            { id: 'creation', name: __('Application Date'), width: 200, editable: false },
            { id: 'bride_name', name: __('Bride Name'), width: 200, editable: false },
            { id: 'groom_name', name: __("Groom Name"), width: 200, editable: false },
            { id: 'bride_samagra', name: __('Bride UID SSSM ID No.'), width: 200, editable: false },
            { id: 'groom_samagra', name: __('Groom UID SSSM ID No.'), width: 200, editable: false },
        ];
 
        results = results.map(result => {
            return {
                ...result,
                bride_name: (result.bride_first_name || '') + ' ' + (result.bride_last_name || ''),
                groom_name: (result.groom_first_name || '') + ' ' + (result.groom_last_name || '')
            };
        }).map(result => {
            delete result.bride_first_name;
            delete result.bride_last_name;
            delete result.groom_first_name;
            delete result.groom_last_name;
            return result;
        });
        page.data_for_table = results;
 
        const datatable = new frappe.DataTable(result_container[0], {
            columns: columns,
            data: results,
            serialNoColumn: true,
            layout: 'fixed',
            checkboxColumn: false,
            noDataMessage: __('No Application Found'),
        });

        $(result_container).find('.dt-cell__content').css({ 'text-align': 'center' });
 
        $(result_container).on('click', '.dt-row', function () {
            const rowIndex = $(this).data('row-index');
            const rowData = page.data_for_table && page.data_for_table[rowIndex];
            if (rowData && rowData.name) {
                open_details(rowData.name, rowData);
            }
        });

        function open_details(name, rowData) {
            if (!name || !rowData) return;
            
            frappe.new_doc("Marriage Certificate Cash Desk", {
                application_id: rowData.name
            });
            // frappe.db.get_list("Marriage Certificate Cash Desk", {
            //     filters: { application_id: rowData.name },
            //     limit: 1
            // }).then(existing => {
            //     if (existing.length) {
            //         frappe.set_route("Form", "Marriage Certificate Cash Desk", existing[0].name);
            //     } else {
                    
            //     }
            // });
        }
        create_pagination_controls_fn_ai(result_container, page);
    }

    function create_pagination_controls_fn_ai(container, page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const pagination = $(`
            <div class="text-center pagination-controls">
                <button id="prev_btn" class="btn btn-secondary" ${page.current_page === 1 ? 'disabled' : ''}>${__('Previous')}</button>
                <span> Page ${page.current_page} of ${totalPages} </span>
                <button id="next_btn" class="btn btn-secondary" ${page.current_page === totalPages ? 'disabled' : ''}>${__('Next')}</button>
            </div>
        `).appendTo(container);
 
        pagination.find('#prev_btn').on('click', () => {
            if (page.current_page > 1) {
                page.current_page--;
                search_pending_applications(gather_filters_fn_ai(page), page);
            }
        });
 
        pagination.find('#next_btn').on('click', () => {
            if (page.current_page < totalPages) {
                page.current_page++;
                search_pending_applications(gather_filters_fn_ai(page), page);
            }
        });
    }

    function update_pagination(page) {
        const totalPages = Math.max(1, Math.ceil(page.total_results / page.page_size));
        const paginationControls = page.body.find('.pagination-controls');
        paginationControls.find('span').text(`Page ${page.current_page} of ${totalPages}`);
        paginationControls.find('#prev_btn').prop('disabled', page.current_page === 1);
        paginationControls.find('#next_btn').prop('disabled', page.current_page === totalPages);
    }
    function display_no_results_message_fn_ai(page) {
        const result_container = $('<div class="result-container-fn-ai"></div>').appendTo(page.body);
        page.body.find('#download_excel_btn_fn_ai').remove();
        result_container.append(`<p class="text-center">${__('No results found for the given filters.')}</p>`);
    }

    $("<style>")
        .prop("type", "text/css")
        .html(`
            .dt-header .dt-cell__content[class*="--header"] {
                background-color: #cce5ff !important;
                color: #000 !important;
                font-weight: bold !important;
                text-align: center !important;
            }
        `)
        .appendTo("head");
}