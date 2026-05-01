frappe.pages['sewerage-cleaning-ca'].on_page_show = function(wrapper) {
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

	// Add body class
	$(page.body).addClass("page-layout-main-section");
	$('<h4 class="form-section-heading">Search Criteria</h4>').appendTo(page.body);

	// Filter Fields
	const filters = [
		{ fieldname: 'select_cityulb', label: __("ULB"), fieldtype: 'Link', options: 'ULB' },
		{ fieldname: 'application_no', label: __("Application No."), fieldtype: 'Data' },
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
			method: "citizen_services.sewerage_cleaning.page.sewerage_cleaning_ca.sewerage_cleaning_cash.get_septic_applications",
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
		page.select_cityulb.set_value("");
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
					<th>Application No.</th>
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

		const SOURCE = "Septic Sewerage Application";
		const TARGET = "Services On Request Cash Desk";

		// First, check if a document already exists with this application_id
		frappe.db.get_list(TARGET, {
			filters: { application_id: appNo },
			limit: 1
		}).then(existing => {
			if (existing.length) {
				// Open existing document
				frappe.set_route("Form", TARGET, existing[0].name);
			} else {
				// Ensure target doctype meta is available
				frappe.model.with_doctype(TARGET, () => {
					frappe.call({
						method: "frappe.client.get",
						args: {
							doctype: SOURCE,
							name: appNo
						},
						callback: function (r) {
							const data = r.message;
							if (!data) {
								frappe.msgprint(`Application ${appNo} not found`);
								return;
							}

							// Collect target fieldnames (so we only copy what's common)
							const target_meta = frappe.get_meta(TARGET);
							const target_fields = new Set((target_meta.fields || []).map(df => df.fieldname));

							// Build payload with intersection of fieldnames
							let new_doc_data = {};
							Object.keys(data).forEach((key) => {
								if (target_fields.has(key) && !Array.isArray(data[key]) && key[0] !== "_") {
									new_doc_data[key] = data[key];
								}
							});

							new_doc_data["service_name"] = "Septic Sewerage Application";
							new_doc_data["service_required_date"] = data["service_required_date"];
							new_doc_data["applicant_name"] = `${data["first_name"]}  ${data["last_name"]}`;
							new_doc_data["application_id"] = appNo;
							new_doc_data["user_id"] = frappe.session.user;

							// Open a new pre-filled doc
							frappe.new_doc(TARGET, new_doc_data);

							frappe.after_ajax(() => {
								setTimeout(() => {
									if (typeof cur_frm !== "undefined" && cur_frm.doc.doctype === TARGET) {
										const date_fields = (target_meta.fields || [])
											.filter(df => df.fieldtype === "Date" || df.fieldtype === "Datetime")
											.map(df => df.fieldname);

										if (date_fields.length) cur_frm.refresh_fields(date_fields);

										cur_frm.set_value("service_required_date", data["service_required_date"]);
										cur_frm.set_value("static_amount", data["total_service_charge"]);
										cur_frm.set_value("total_amount", data["total_service_charge"]);
										cur_frm.refresh_field(["service_required_date", "static_amount", "total_amount"]);
									}
								}, 250);
							});
						}
					});
				});
			}
		});
	}

};
