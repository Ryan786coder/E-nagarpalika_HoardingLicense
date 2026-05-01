frappe.pages['sor-cash-desk'].on_page_show = function(wrapper) {
	$(wrapper).empty();
	const page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Cash Desk',
		single_column: true
	});

    let service_name = null;

    let service_name_mapper = {
        "Mobile Toilet": "Request For Mobile Toilet",
        "Septic tank and Sewerage Cleaning": "Septic Sewerage Application",
        "Water Tanker": "Request for Water Tanker Supply",
        "Litter Collection": "Request for Litter Collection",
        "Debris Collection": "Request for Debris Collection",
		"Fire Extinguisher": "Request for Fire Extinguisher",
		"Funeral Van (Hearse)":"Funeral Van",
    };

    let route_history = frappe.route_history;
    let arr_len = route_history.length;

    if (arr_len == 1) {
        frappe.set_route("app", "citizen-services-hom");
    }
    else if (arr_len > 1) {
        let prev_route = route_history[arr_len - 2];

        if (prev_route && prev_route[1] && service_name_mapper.hasOwnProperty(prev_route[1])) {
            service_name = service_name_mapper[prev_route[1]];
        }
        else{
            frappe.set_route("app", "citizen-services-hom");
        }
    }

	page.start = 0;
	page.current_page = 1;
	page.page_size = 10;

	page.clear_actions();
	page.clear_menu();
	page.clear_custom_actions();

	// Add body class
	$(page.body).addClass("page-layout-main-section");
	$('<h4 class="form-section-heading">Search Criteria</h4>').appendTo(page.body);

	// Filter Fields
	const filters = [
		{ fieldname: 'select_cityulb', label: __("ULB"), fieldtype: 'Link', options: 'ULB',reqd: 1 },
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
			ulb: page.select_cityulb.get_value(),
			application_no: page.application_no.get_value(),
			mobile_number: page.mobile_number.get_value(),
			email_id: page.email_id.get_value(),
			applicant_name: page.applicant_name.get_value()
		};

		if (!filters.ulb) {
			frappe.msgprint("Please select a ULB.");
			return;
		}

		frappe.call({
			method: "citizen_services.services_on_request.page.sor_cash_desk.sor_cash_desk.fetch_applications",
			args: { 
				filters,
				service_name: service_name,
			},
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
		page.select_cityulb.set_value("");
		page.application_no.set_value("");
		page.mobile_number.set_value("");
		page.email_id.set_value("");
		page.applicant_name.set_value("");
		$('#cash-desk-result').empty();
	});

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
					<th>Request Date</th>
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

		// Drawer on Application No click
		$('.app-link').on('click', function (e) {
			e.preventDefault();
			const appNo = $(this).data('app-no');
			show_application_details_drawer(appNo);
		});
	}

	// Drawer function

	function show_application_details_drawer(appNo) {
		if (!appNo) {
			frappe.msgprint("Missing application no.");
			return;
		}

		const SOURCE = service_name;
		const TARGET = "Services On Request Cash Desk";

		frappe.new_doc(TARGET, { 
			application_id: appNo,
			service_name: SOURCE
		});
	}
}