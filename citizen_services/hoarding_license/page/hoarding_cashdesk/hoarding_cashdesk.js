frappe.pages['hoarding-cashdesk'].on_page_show = function(wrapper) {
	$(wrapper).empty(); 
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Cash Desk',
		single_column: true
	});

	page.current_page = 1; // Track the current page
    page.page_size = 20; // Default page size
    page.total_results = 0; // Total results count

	page.start = 0;
	page.clear_actions();
	page.clear_menu();
	page.clear_custom_actions();
	$(page.body).addClass("page-layout-main-section");


    $('<h4 class="cd-form-section-heading">Search Criteria</h4>').appendTo(page.body);

	 // Filter Section
	 const search_filters = [
        { fieldname: 'ulb', label: 'ULB', fieldtype: 'Link', options: 'ULB', reqd: true, placeholder: "Auto Come" },
        { fieldname: 'category', label: 'Hoarding Category', fieldtype: 'Select', options: ['Hoarding Company','Hoarding License Registration'], placeholder: "Select", reqd: true},
        { fieldname: 'application_no', label: 'Application No.', fieldtype: 'Data', placeholder: "Enter Application No." },
		{ fieldname: 'email_id', label: 'Email ID', fieldtype: 'Data', placeholder: "Enter Email ID" },
        { fieldname: 'mobile_number', label: 'Mobile Number', fieldtype: 'Data', placeholder: "Enter Mobile No." },
        { fieldname: 'applicant_name', label: 'Applicant Name', fieldtype: 'Data', placeholder: "Enter Applicant Name" },
		
    ];

	const filter_group = $('<div class="row"></div>').appendTo(page.body);
    search_filters.forEach(filter => {
        const field_wrapper = $('<div class="col-md-3"></div>').appendTo(filter_group);
        const field = frappe.ui.form.make_control({
            df: filter,
            parent: field_wrapper,
            render_input: true
        });
        field.refresh();
        page[filter.fieldname] = field;
    });

	 page.ulb.df.onchange = function() {
        search_filters.forEach(filter => {
            if (filter.fieldname !== 'ulb') {
                page[filter.fieldname].set_value('');
            }
        });
        
        if (table_wrapper.datatable) {
            // Clear table
            table_wrapper.datatable.destroy(); 
            table_wrapper.datatable = null;
        }
    };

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
			page["ulb"].set_value(r.message.for_value);
		  }
		  }
		  });
	  }
	  

	let params = frappe._hoarding_cashdesk_params || {};
    
    let _ulb = params.ulb;
    let _category = params.category;
    let _application_no = params.application_no;

	
	page["ulb"].set_value(_ulb);
	page["category"].set_value(_category);
	page["application_no"].set_value(_application_no);

	// Clear it after use (optional)
	frappe._hoarding_cashdesk_params = null;
	

	



	   // Create buttons
	   const button_group = $(`
        <div class="form-group row">
            <div class="col-sm-12 text-right">
                <button class="btn btn-outline-danger border border-danger cd-clear-btn btn-md px-5 mr-2" id="cd_clear_btn">Clear</button>
                <button class="btn btn-primary cd-search-btn btn-md px-5" id="cd_search_btn">Search</button>
            </div>
        </div>
    `).appendTo(page.body);

    const table_wrapper = $('<div id="cashdesk_table"></div>').appendTo(page.body);


	 const tableStyles = `
        <style>
            .datatable .dt-header .dt-cell--header .dt-cell__content {
                font-weight: normal;
                background-color: #EEF2FF !important;
            }
        </style>
    `;
    $('head').append(tableStyles);

	$('#cd_search_btn').on('click', function() {
        const ulb_value = page.ulb.get_value();
		const category_value = page.category.get_value();
        const mobile_value = page.mobile_number.get_value();
    
        if (!ulb_value) {
			frappe.msgprint({
				title: __('Warning'),
				indicator: 'orange',
				message: __('Please select a ULB before searching.')
			});
			return;  
		}

		 if (!category_value) {
			frappe.msgprint({
				title: __('Warning'),
				indicator: 'orange',
				message: __('Please select a Category before searching.')
			});
			return;  
		}
    
    
        // Validate 10-digit mobile number
        if (mobile_value && !/^\d{10}$/.test(mobile_value)) {
            frappe.msgprint({
                title: __('Validation Error'),
                message: __('Please enter a valid 10-digit mobile number.'),
                indicator: 'red'
            });
            return;
        }
		
		const filters = gather_filters(page);
		page.current_page = 1; // Reset to first page
		search_applications(filters, page);

    });    

    $('#cd_clear_btn').on('click', function() {
		page.body.find(".cd-result-container").remove();
        if (table_wrapper.datatable) {
            // Clear table
            table_wrapper.datatable.destroy(); 
            table_wrapper.datatable = null;
        }
    
        // Clear all search filters
        search_filters.forEach(filter => {
            page[filter.fieldname].set_value('');
        });
    });    

}

function search_applications(filters, page) {
	page.body.find(".cd-result-container").remove();
	if (page["category"].get_value()=="Hoarding License Registration") {  // Non company data fetching
		frappe.call({
			method:
				"citizen_services.hoarding_license.api.hoarding_application.get_non_conpany_application_data",
			args: filters,
			freeze: true, 
			freeze_message: "Fetching data...", 
			callback: function (r) {
				if (r.message.total_results>0) {
					page.total_results = r.message.total_results;
					update_pagination(page);
					display_results(r.message, page);
				} else {
					display_no_results_message(page);
				}
			},
		});
	}else{
		frappe.call({
			method:
				"citizen_services.hoarding_license.api.hoarding_application.get_conpany_application_data",
			args: filters,
			freeze: true, 
			freeze_message: "Fetching data...", 
			callback: function (r) {
				if (r.message.total_results>0) {
					page.total_results = r.message.total_results;
					update_pagination(page);
					display_company_results(r.message, page);
				} else {
					display_no_results_message(page);
				}
			},
		});
	}
}

function display_company_results(results, page) {
	let finl = results.results;
	const result_container = $('<div class="cd-result-container"></div>').appendTo(
		page.body
	);
	if (finl.length === 0) {
		display_no_results_message(page);
		return;
	}


	const table = $(`
			<style>
				.table thead {
					background-color: #eef2ff;
				}
				.table tbody tr:hover {
					background-color: #f5f5f5;
				}
			</style>
			<table class="table table-bordered">
				<thead>
					<tr>
						<th>Application No.</th>
						<th>Property/ Agency/ Owner Name</th>
						<th>Application Date</th>
						<th>Company Name</th>
						<th>Type of Registration</th>
						<th>Service Status</th>
					</tr>
				</thead>
				<tbody></tbody>
			</table>
		`).appendTo(result_container);

	finl.forEach((result) => {
			const row = $(`
					<tr>

						<td>${result.name || ""}</td>
						<td>${result.property_agency_owner_name || ""}</td>
						<td>${result.creation || ""}</td>
						<td>${result.company_name || ""}</td>
						<td>${result.type_of_registration || ""}</td>
						<td>${result.workflow_state || ""}</td>
					</tr>
				`).appendTo(table.find("tbody"));
			row.css("cursor", "pointer");
			row.on("click", function () {
			frappe.model.with_doctype("Hoarding Cash Desk", function() {
				let doc = frappe.model.get_new_doc("Hoarding Cash Desk");
				doc.company_application_number = result.name;
				doc.application_id = result.name;
				doc.is_non_company = 0;
				frappe.set_route("Form", "Hoarding Cash Desk", doc.name);
			});
		});

	});

	const pagination_controls = $(`
        <div class="form-group row text-center cd-result-container">
            <div class="col-sm-12">
                <button id="cd_prev_btn" class="btn btn-secondary" ${page.current_page === 1 ? 'disabled' : ''}>Previous</button>
                <span id="cd_page_info" style="margin: 0 10px;">Page ${page.current_page}</span>
                <button id="cd_next_btn" class="btn btn-secondary" ${page.current_page * page.page_size >= page.total_results ? 'disabled' : ''}>Next</button>
            </div>
        </div>
    `).appendTo(result_container);

    // Event listeners for pagination buttons
    $('#cd_prev_btn').on('click', function () {
        if (page.current_page > 1) {
            page.current_page--;
            update_results(page);
        }
    });

    $('#cd_next_btn').on('click', function () {
        if (page.current_page * page.page_size < page.total_results) {
            page.current_page++;
            update_results(page);
        }
    });
    update_pagination(page);
}

function display_results(results, page) {
	let finl = results.results;
	const result_container = $('<div class="cd-result-container"></div>').appendTo(
		page.body
	);
	if (finl.length === 0) {
		display_no_results_message(page);
		return;
	}


	const table = $(`
			<style>
				.table thead {
					background-color: #eef2ff;
				}
				.table tbody tr:hover {
					background-color: #f5f5f5;
				}
			</style>
			<table class="table table-bordered">
				<thead>
					<tr>
						<th>Application No.</th>
						<th>Applicant Name</th>
						<th>Application Date</th>
						<th>Application Type</th>
						<th>Service Status</th>
					</tr>
				</thead>
				<tbody></tbody>
			</table>
		`).appendTo(result_container);

	finl.forEach((result) => {
			const row = $(`
					<tr>

						<td>${result.name || ""}</td>
						<td>${result.applicant_name || ""}</td>
						<td>${result.creation || ""}</td>
						<td>Hoarding License Application</td>	
						<td>${result.workflow_state || ""}</td>
					</tr>
				`).appendTo(table.find("tbody"));
			row.css("cursor", "pointer");
			row.on("click", function () {
			frappe.model.with_doctype("Hoarding Cash Desk", function() {
				let doc = frappe.model.get_new_doc("Hoarding Cash Desk");
				doc.application_no = result.name;
				doc.application_id = result.name;
				doc.is_non_company = 1;
				frappe.set_route("Form", "Hoarding Cash Desk", doc.name);
			});
		});

	});

	const pagination_controls = $(`
        <div class="form-group row text-center cd-result-container">
            <div class="col-sm-12">
                <button id="cd_prev_btn" class="btn btn-secondary" ${page.current_page === 1 ? 'disabled' : ''}>Previous</button>
                <span id="cd_page_info" style="margin: 0 10px;">Page ${page.current_page}</span>
                <button id="cd_next_btn" class="btn btn-secondary" ${page.current_page * page.page_size >= page.total_results ? 'disabled' : ''}>Next</button>
            </div>
        </div>
    `).appendTo(result_container);

    // Event listeners for pagination buttons
    $('#cd_prev_btn').on('click', function () {
        if (page.current_page > 1) {
            page.current_page--;
            update_results(page);
        }
    });

    $('#cd_next_btn').on('click', function () {
        if (page.current_page * page.page_size < page.total_results) {
            page.current_page++;
            update_results(page);
        }
    });
    update_pagination(page);
}

function display_no_results_message(page) {
	const result_container = $('<div class="cd-result-container"></div>').appendTo(
		page.body
	);
	const message = $("<div>No Data found based on the Search.</div>")
		.css({
			"text-align": "center",
			"font-weight": "bold",
			padding: "200px",
			color: "#000000",
			"background-color": "#eef2ff",
			border: "2px solid #000000",
			"border-radius": "5px",
		})
		.appendTo(result_container);
}


function gather_filters(page) {
    return {
		ulb : page["ulb"].get_value(),
		category : page["category"].get_value(),
		name : page["application_no"].get_value(),
		email_id : page["email_id"].get_value(),
		mobile_number : page["mobile_number"].get_value(),
		applicant_name : page["applicant_name"].get_value(),
		page: page.current_page,
		page_size: page.page_size
    };
}

function update_results(page) {
	const filters = gather_filters(page);
    search_applications(filters, page);
}

function update_pagination(page) {
    $('#cd_page_info').text(`Page ${page.current_page}`);
    $('#cd_prev_btn').prop('disabled', page.current_page === 1);
    $('#cd_next_btn').prop('disabled', page.current_page * page.page_size >= page.total_results);
}