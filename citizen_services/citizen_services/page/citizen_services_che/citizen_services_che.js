frappe.pages['citizen-services-che'].on_page_load = function(wrapper) {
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

		// field.df.onchange = function () {
		// 	page.body.find(".result-container-wtcq").remove();
		// 	$(".search-btn").prop('disabled', false).text('Get Pending Cheques');
		// 	page.body.find(".pagination-container-wtcq").remove();
		// 	page.body.find("#export_btn-wtcq").remove();
		// 	page.body.find("#floating_cheque_button-wtcq").remove()
		// 	page.body.find("#confirm_cheque-wtcq").remove();
		// 	page.body.find("#reject_cheque-wtcq").remove();
		// 	page.body.find("#table_header-wtcq").remove();
		// };
	});

	add_action_buttons(page);
	bind_event_handler(page);

}

let define_filters = () => {
	return [
		{
			fieldname: "ulb_city_code",
			label: __("ULB Code"),
			fieldtype: "Link",
			options: "ULB",
			reqd: true,
			placeholder: __("ULB(auto fill per user authorization)")
		},
		{
		  fieldname: "posting_date",
		  label: __("Cheque Collection Date"),
		  fieldtype: "Date",
		  options: "",
		  placeholder: __("Enter Current Date")
		},
		{
		  fieldname: "owner",
		  label: __("User ID"),
		  fieldtype: "Link",
		  options: "User",
		  placeholder: __("Select")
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
		  fieldname: "reference_document",
		  label: __("Cash Desk ID"),
		  fieldtype: "Data",
		  options: "",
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
	$(".search-btn").on("click", function () {
		get_approval_data(page)
	})
}

let get_approval_data = (page) => {
	page.filters = get_filters(page)
	args = { filters: page.filters, page: page.current_page, page_size: page.page_size }
	frappe.call({
		method: "citizen_services.citizen_services.page.citizen_services_che.citizen_services_che.get_approval_data",
		args,
		freeze: true,
		freeze_message: __('Searching...'),
		callback: function (r) {
			results = r.message
			if (r.message) {
				if (results.length > 0) {
					console.log(results)
					display_results(results, page);
					create_pagination_controls(page);
				} else {
					display_no_results_message(page);
				}
			} else {
				display_no_results_message(page);
			}
		},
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

function display_results(results, page) {
	if (page.result_container) {
		page.result_container.remove()
		
	}

	page.result_container = $('<div class="result-container-wtcq" id="result-container-wtcq"></div>').appendTo(
	  page.body
	);
	$(`<h4 class="form-section-heading" id="table_header-wtcq">${__("Cheque Details Found")}</h4>`).appendTo(page.result_container);
	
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
					  <th>${__("ULB")}</th>
					  <th>${__("Type")}</th>
					  <th>${__("Cash Desk ID")}</th>
					  <th>${__("Request Date")}</th>
					  <th>${__("Applicant Name")}</th>
					  <th>${__("Request ID")}</th>
					  <th>${__("Posting Date")}</th>
					  <th>${__("Bank Name")}</th>
					  <th>${__("Cheque Date")}</th>
					  <th>${__("Cheque No.")}</th>
					  <th>${__("Cheque Status")}</th>
					  <th>${__("Amount")}</th>
					  <th>${__("Rejection/Clearance Date")}</th>
					  <th>${__("Token No/Remark")}</th>
					  <th colspan="2">${__("Action")}<th>
				  </tr>
			  </thead>
			  <tbody></tbody>
		  </table>
	  `).appendTo(page.result_container);
  
	results.forEach((result, idx) => {
		if(result.status=="Pending") {
			// $(".search-btn").prop('disabled', true).text('Get Pending Cheques');
			const row = $(`
				<tr>
					<td>${result.ulb_city_code || ""}</td>
					<td>${result.service_name}</td>
					<td>${result.reference_document}</td>
					<td>${result.requested_date_of_service || ""}</td>
					<td>${result.cheque_drawer || ""}</td>
					<td>${result.application_id || ""}</td>
					<td>${result.posting_date}</td>
					<td>${result.cheque_bank_name || ""}</td>
					<td>${result.cheque_date || ""}</td>
					<td>${result.cheque_number || ""}</td>
					<td>${result.status || ""}</td>
					<td>${result.total_amount || ""}</td>
					<td><input type="date" class="cheque-clear-date" value="${result.cheque_clear_date|| ""}" style="border: none; border-bottom: 1px solid #ccc; padding: 3px; width: 90%;"></td>
					<td><input type="text" class="token-no" value="${result.token_no|| ""}" style="border: none; border-bottom: 1px solid #ccc; padding: 3px; width: 90%;"></td>
					<td>
						<button class="btn btn-primary search-btn btn-xs" id="approve-${idx}">Approve</button>
					</td>
					<td>
						<button class="btn btn-danger search-btn btn-xs" id="reject-${idx}">Reject</button>
					</td>
				</tr>
			`).appendTo(table.find("tbody"));

			row.find(".cheque-clear-date").on("change", function () {
				const newValue = $(this).val();
				result.cheque_clear_date = newValue; // Update the row data
			});

			row.find(".token-no").on("change", function () {
				result.token_no= $(this).val(); // Update row data
			});  


			//  Cheque Approval or rejection Events
			$(`#approve-${idx}`).on("click",  () =>  {
				perform_approval_or_rejection("Aprrove", result, idx, page)
			});


			$(`#reject-${idx}`).on("click", () => {
				perform_approval_or_rejection("Reject", result, idx, page)
			}); 
		}
	});
}

let perform_approval_or_rejection = (action, data, idx, page) => {
	if (data.cheque_clear_date && data.token_no){
		_perform_approval_or_rejection(action, data, page)
	} else {
		frappe.msgprint(`Rejection/Clearance Date or Token No/Remark for Row-${idx + 1}`)
		return
	}
}

let create_pagination_controls = (page) => {
	page.body.find(".pagination-container-wtcq").remove();

	page.pagination_container = $('<div class="pagination-container-wtcq text-center" style="margin-top: 20px;"></div>').appendTo(page.body);

	// Previous Button
	$('<button id="prev_btn" class="btn btn-secondary">Previous</button>')
		.appendTo(page.pagination_container)
		.prop('disabled', page.current_page === 1)
		.on('click', function () {
			if (page.current_page > 1) {
				page.current_page--;
				get_approval_data(page);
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
			get_approval_data(page);
		});
}

let _perform_approval_or_rejection = (action, data, page) => {
	let status = action == "Aprrove" ? "Approved" : "Rejected"
	frappe.call({
		method: "citizen_services.citizen_services.page.citizen_services_che.citizen_services_che.perform_approval_or_rejection",
		args: {
			status,
			check_log_id: data.name,
			token_no: data.token_no,
			cheque_clear_date: data.cheque_clear_date
		},
		freeze: true,
		freeze_message: __('Processing...'),
		callback: () => {
			page.current_page = 1;
			page.page_size = 10;
			page.total_results = 0;
			get_approval_data(page);
		}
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