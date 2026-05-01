frappe.pages['water-tanker-cashdes'].on_page_show = function(wrapper) {
	$(wrapper).empty();
	const page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Cash Desk',
		single_column: true
	});

	page.start = 0;
	page.current_page = 1;
	page.page_size = 10;

	page.clear_actions();
	page.clear_menu();
	page.clear_custom_actions();

	$(page.body).addClass("page-layout-main-section");
	$('<h4 class="form-section-heading">Search Criteria</h4>').appendTo(page.body);

	const filters = [
		{ fieldname: 'ulb_city_code', label: __("ULB"), fieldtype: 'Link', options: 'ULB' },
		{ fieldname: 'application_no', label: __("Request No."), fieldtype: 'Data' },
		{ fieldname: 'mobile_number', label: __("Mobile Number"), fieldtype: 'Data' },
		{ fieldname: 'email_id', label: __("Email Id"), fieldtype: 'Data' },
		{ fieldname: 'applicant_name', label: __("Applicant Name"), fieldtype: 'Data' },
	];

	const filter_group = $('<div class="row"></div>').appendTo(page.body);

	filters.forEach(filter => {
		const field_wrapper = $('<div class="col-md-3 mb-3"></div>').appendTo(filter_group);
		const field = frappe.ui.form.make_control({
			df: filter,
			parent: field_wrapper,
			render_input: true
		});
		field.refresh();
		page[filter.fieldname] = field;
	});

	// Action Buttons
	$(`
		<div class="form-group row">
			<div class="col-sm-12 text-right mt-4">
				<button class="btn btn-primary search-btn btn-md px-5" id="search_btn" style="margin-right: 15px;">Search</button>
				<button class="btn btn-outline-danger border border-danger clear-btn btn-md px-5" id="clear_btn">Clear</button>                    
			</div>
		</div>
	`).appendTo(page.body);

	// Search button handler
	$(document).off('click', '#search_btn').on('click', '#search_btn', function () {
		const filters = {
			ulb_city_code: page.ulb_city_code.get_value(), 
			application_no: page.application_no.get_value(),
			mobile_number: page.mobile_number.get_value(),
			email_id: page.email_id.get_value(),
			applicant_name: page.applicant_name.get_value()
		};


		if (!filters.ulb_city_code) {
			frappe.msgprint("Please select a ULB.");
			return;
		}

		frappe.call({
			method: "citizen_services.water_tanker.page.water_tanker_cashdes.water_tanker_cashdes.get_water_applications",
			args: { filters },
			callback: function (r) {
				if (r.message) {
					render_results_table(r.message, page);
				} else {
					frappe.msgprint("No data found.");
				}
			}
		});
	});

	// Clear button handler
	$(document).off('click', '#clear_btn').on('click', '#clear_btn', function () {
		page.ulb_city_code.set_value("");
		page.application_no.set_value("");
		page.mobile_number.set_value("");
		page.email_id.set_value("");
		page.applicant_name.set_value("");
		$('#cash-desk-result').empty();
	});

	// Render Table Function
	function render_results_table(data, page) {
		const container_id = "cash-desk-result";
		let container = $(`#${container_id}`);
		if (!container.length) {
			container = $(`<div id="${container_id}" class="mt-4"></div>`).appendTo(page.body);
		}

		let html = `<table class="table table-bordered">
			<thead style="background-color: #eef2ff;">
				<tr>
					<th>Request No.</th>
					<th>Applicant Name</th>
					<th>Address</th>
					<th>Application Date</th>
					<th>Service Date</th>
					<th>Service Status</th>
				</tr>
			</thead>
			<tbody>`;

		data.forEach(row => {
			html += `<tr>
				<td><a href="#" class="app-link" data-app-no="${row.name}">${row.name}</a></td>
				<td>${row.applicant_name}</td>
				<td>${row.address || ''}</td>
				<td>${row.application_date || ''}</td>
				<td>${row.service_date || ''}</td>
				<td>${row.service_status || 'Pending'}</td>
			</tr>`;
		});

		html += `</tbody></table>`;
		container.html(html);

		// Drawer on Request No.click
		$('.app-link').on('click', function (e) {
			e.preventDefault();
			const appNo = $(this).data('app-no');
			show_application_details_drawer(appNo);
		});
	}


	function show_application_details_drawer(appNo) {
		if (!appNo) {
			frappe.msgprint("Missing application no.");
			return;
		}

		const SOURCE = "Request for Water Tanker Supply";
		const TARGET = "Services On Request Cash Desk";

		cashDeskData = {
			application_id: appNo,
			service_name: SOURCE,
		}
		frappe.new_doc(TARGET, cashDeskData);
	}
};
