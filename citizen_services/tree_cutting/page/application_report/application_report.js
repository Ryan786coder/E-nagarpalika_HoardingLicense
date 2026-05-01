frappe.pages['application-report'].on_page_load = function(wrapper) {
	$(wrapper).empty();
	make_ulb_page(wrapper);
}

function make_ulb_page(wrapper) {
	const field_wrappers = {};
	let datatable;
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Application Count',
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
        fieldname: 'ulb_type',
        label: __('ULB Type'),
        fieldtype: 'Select',
		options:["Nigam", "Palika","Parishad"]
       
    },
	{
		fieldname: 'select_ulbcity',
		label: __('ULB'),
		fieldtype: 'Link',
		options: "ULB",
		placeholder: "Select"
	},
	{
        fieldname: 'ulb_name',
        label: __('ULB Name'),
        fieldtype: 'Data',
        read_only: 1
    },
	{
		fieldname: 'fiscal_year',
		label: __('Fiscal Year'),
		fieldtype: 'Link',
		options: "Fiscal Year",
		reqd: 1,
		placeholder: "Select"
	},
	{
		fieldname: 'division',
		label: __('Division'),
		fieldtype: 'Link',
		options: "Division",
		placeholder: "Select"
	},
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

		// 🔥 Apply filter dynamically on ULB Link
		if (filter.fieldname === "select_ulbcity") {

			field.get_query = function () {
				return {
					filters: {
						ulb_type: page.ulb_type ? page.ulb_type.get_value() : ""
					}
				};
			};
		}

		field.df.onchange = function () {

			// 🔹 If ULB Type Changes → Clear ULB + Details
			if (filter.fieldname === "ulb_type") {

				page.select_ulbcity.set_value("");
				page.ulb_name.set_value("");
			}

			// 🔹 If ULB Selected → Fetch Details
			if (filter.fieldname === "select_ulbcity") {

				let ulb_value = field.get_value();

				if (ulb_value) {

					frappe.db.get_value(
						"ULB",
						ulb_value,
						["ulb_name"]
					).then(r => {

						if (r.message) {
							page.ulb_name.set_value(r.message.ulb_name || "");
						}
					});

				} else {

					page.ulb_name.set_value("");
				}
			}

			// Remove old result section
			page.body.find('.result-container-tca').remove();
		};
	});
	// Buttons
	const button_group = $(`
		<div class="form-group row">
			<div class="col-sm-12 text-right">
				<button class="btn btn-outline-danger border border-danger clear-btn-tca btn-md px-5 mr-2" id="clear_btn_tca">${__('Clear')}</button>
				<button class="btn btn-primary search-btn-tca btn-md px-5" id="search_btn_tca">${__('Search')}</button>
			</div>
		</div>
	`).appendTo(page.body);

	// Search button
	$('#search_btn_tca').on('click', function () {
		// if (!validate_filters_tca(page)) return;

		const filters = gather_filters_tca(page);
		page.current_page = 1;
		search_properties_tca(filters, page);
	});

	// Clear button
	$('#clear_btn_tca').on('click', function () {
		clear_filters_tca(page, filter_definitions);
	});

	update_pagination_tca(page);


	$("<style>")
        .prop("type", "text/css")
        .html(`
            /* Section heading with underline */
            /* Style all DataTable header cells */
            .dt-header .dt-cell__content[class*="--header"] {
                background-color: #cce5ff !important;
                color: #000 !important;
                font-weight: bold !important;
                text-align: center !important;
            }

            
            .mt-4, .my-4 {
                margin-top: 20px !important;
            }

            .export-pdf-btn, .export-excel-btn {
                font-size: 12px !important;     
                padding: 4px 10px !important;   
                border: 1px solid #007bff !important;  
                background-color: #fff !important;     
                color: #007bff !important;             
                border-radius: 4px;                   
            }

            .export-pdf-btn i {
                color: #dc3545 !important; 
            }

            .export-excel-btn i {
                color: #28a745 !important; 
            }

            /* Hover effect */
            .export-pdf-btn:hover, .export-excel-btn:hover {
                background-color: #f0f8ff !important;
            }
        `)
        .appendTo("head");
}

function gather_filters_tca(page) {
	return {
		select_ulbcity: page.select_ulbcity.get_value(),
		ulb_type: page.ulb_type.get_value(),
		fiscal_year: page.fiscal_year.get_value(),
		division:page.division.get_value(),
		page: page.current_page,
		page_size: page.page_size
	};
}

function clear_filters_tca(page, filter_definitions) {
	filter_definitions.forEach(filter => {
		page[filter.fieldname].set_value('');
	});
}

// function validate_filters_tca(page) {
// 	if (!page.select_ulbcity.get_value()) {
// 		frappe.msgprint({
// 			title: __('ULB Missing'),
// 			indicator: 'red',
// 			message: __('Please select the ULB before searching.')
// 		});
// 		return false;
// 	}
// 	return true;
// }
// let data = [];
function search_properties_tca(filters, page) {
	const required_filters = ['select_ulbcity'];
	let has_extra_filters = Object.keys(filters).some(key => {
		return !required_filters.includes(key) && filters[key];
	});
	// if (!has_extra_filters) {
	// 	frappe.msgprint({
	// 		title: __('Missing Filters'),
	// 		indicator: 'red',
	// 		message: __('Please apply at least one filter from search criteria.')
	// 	});
	// 	return;
	// }

	page.body.find('.result-container-tca').remove();
	frappe.call({
		method: 'citizen_services.tree_cutting.page.application_report.application_count',
		args: { filters: {...filters} },
		freeze: true,
		freeze_message: __("Searching Results..."),
		callback: function (r) {
			if (r.message) {
				page.total_results = r.message.total_results;
				update_pagination_tca(page);
				display_results_tca(r.message.results, page);
				//  populate_transaction_tables(r.message.results,page);
			}
		}
	});
}

function update_results_tca(page) {
	const filters = gather_filters_tca(page);
	search_properties_tca(filters, page);
}

function display_results_tca(results, page) {

	const filters = gather_filters_tca(page);

	$(page.body).find('.result-container-tca').remove();

	const table_container = $(`
		<div class="transaction-table-tca result-container-tca" style="margin-top: 20px;"></div>
	`).appendTo(page.body);

	// Buttons
	const btnDiv = $('<div style="margin-bottom:10px;"></div>').appendTo(table_container);


	$(`<button class="btn btn-outline-primary btn-sm mr-2 export-pdf-btn">
                    <i class="fa fa-file-pdf-o text-danger"></i> Download PDF
                </button>`)
		.appendTo(btnDiv)
		.on('click', function () {
			generateReport(filters.ulb_type, filters.select_ulbcity, filters.fiscal_year,filters.division, results);
		});

	$(`<button class="btn btn-outline-primary btn-sm export-excel-btn">
                    <i class="fa fa-file-excel-o text-success"></i> Export to Excel
                </button>`)
		.appendTo(btnDiv)
		.on('click', function () {
			download_excel(results);
		});

	// 👇 Separate div for table
	const tableDiv = $('<div></div>').appendTo(table_container);

	const columns = [
		{ id: 'ulb', name: `<b>${__('ULB')}</b>`, width: 350, align: 'center' },
		{ id: 'ulb_name', name: `<b>${__('ULB Name')}</b>`, width: 350, align: 'center' },
		{ id: 'ulb_type', name: `<b>${__('ULB Type')}</b>`, width: 350, align: 'center' },
		{ id: 'division', name: `<b>${__('Division')}</b>`, width: 350, align: 'center' },
		{ id: "district", name: `<b>${__('District')}</b>`, width: 350, align: 'center' },
		{ id: "pending", name: `<b>${__('Pending')}</b>`, width: 200, align: 'center' },
		{ id: "payment_success", name: `<b>${__('Payment Success')}</b>`, width: 200, align: 'center' },
		{ id: "approved_by_clerk", name: `<b>${__('Approved by Clerk')}</b>`, width: 200, align: 'center' },
		{ id: "returned_by_clerk", name: `<b>${__('Returned by Clerk')}</b>`, width: 200, align: 'center' },
		{ id: "site_inspected", name: `<b>${__('Site Inspected')}</b>`, width: 200, align: 'center' },
		{ id: "reinspected", name: `<b>${__('Reinspected')}</b>`, width: 200, align: 'center' },
		{ id: "resubmitted", name: `<b>${__('Resubmitted')}</b>`, width: 200, align: 'center' },
		{ id: "approved_by_er", name: `<b>${__('Approved by ER')}</b>`, width: 200, align: 'center' },
		{ id: "returned_by_er", name: `<b>${__('Returned by ER')}</b>`, width: 200, align: 'center' },
		{ id: "approved_by_hod", name: `<b>${__('Approved by HOD')}</b>`, width: 200, align: 'center' },
		{ id: "rejected_by_hod", name: `<b>${__('Rejected by HOD')}</b>`, width: 200, align: 'center' },
		{ id: "payment_pending", name: `<b>${__('Payment Pending')}</b>`, width: 200, align: 'center' },
		{ id: "payment_received", name: `<b>${__('Payment Received')}</b>`, width: 200, align: 'center' },
		{ id: "completed", name: `<b>${__('Completed')}</b>`, width: 200, align: 'center' },
		{ id: "total", name: `<b>${__('Total Applications FY 25-26')}</b>`, width: 200, align: 'center' }
	];

	new frappe.DataTable(tableDiv[0], {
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
		display_results_tca(results, page)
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

	update_pagination_tca(page)

	

	const pagination_controls = $(`
		<div class="form-group row result-container-tca align-items-center" style="margin-top: 15px;">
			<div class="col text-center">
				<button id="prev_btn_tca" class="btn btn-secondary" ${page.current_page === 1 ? 'disabled' : ''}>${__('Previous')}</button>
				<span id="page_info_tca" style="margin: 0 10px;">Page ${page.current_page}</span>
				<button id="next_btn_tca" class="btn btn-secondary" ${page.current_page * page.page_size >= page.total_results ? 'disabled' : ''}>${__('Next')}</button>
			</div>
		</div>
	`).appendTo(table_container);

	// Event listeners for pagination buttons
	$('#prev_btn_tca').on('click', function () {
		if (page.current_page > 1) {
			page.current_page--;
			update_results_tca(page);
		}
	});

	$('#next_btn_tca').on('click', function () {
		if (page.current_page * page.page_size < page.total_results) {
			page.current_page++;
			update_results_tca(page);
		}
	});

	update_pagination_tca(page);

}

function update_pagination_tca(page) {
	$('#page_info_tca').text(`Page ${page.current_page}`);
	$('#prev_btn_tca').prop('disabled', page.current_page === 1);
	$('#next_btn_tca').prop('disabled', page.current_page * page.page_size >= page.total_results);
}


function download_excel(results) {

	let workbook = `<?xml version="1.0" encoding="UTF-8"?>
	<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
		xmlns:o="urn:schemas-microsoft-com:office:office"
		xmlns:x="urn:schemas-microsoft-com:office:excel"
		xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
	<Worksheet ss:Name="Application Count Report">
	<Table>
	<Row>
		<Cell><Data ss:Type="String">ULB</Data></Cell>
		<Cell><Data ss:Type="String">ULB Name</Data></Cell>
		<Cell><Data ss:Type="String">ULB Type</Data></Cell>
		<Cell><Data ss:Type="String">Division</Data></Cell>
		<Cell><Data ss:Type="String">District</Data></Cell>
		<Cell><Data ss:Type="String">Pending</Data></Cell>
		<Cell><Data ss:Type="String">Payment Success</Data></Cell>
		<Cell><Data ss:Type="String">Approved by Clerk</Data></Cell>
		<Cell><Data ss:Type="String">Returned by Clerk</Data></Cell>
		<Cell><Data ss:Type="String">Site Inspected</Data></Cell>
		<Cell><Data ss:Type="String">Reinspected</Data></Cell>
		<Cell><Data ss:Type="String">Resubmitted</Data></Cell>
		<Cell><Data ss:Type="String">Approved by ER</Data></Cell>
		<Cell><Data ss:Type="String">Returned by ER</Data></Cell>
		<Cell><Data ss:Type="String">Approved by HOD</Data></Cell>
		<Cell><Data ss:Type="String">Rejected by HOD</Data></Cell>
		<Cell><Data ss:Type="String">Payment Pending</Data></Cell>
		<Cell><Data ss:Type="String">Payment Received</Data></Cell>
		<Cell><Data ss:Type="String">Completed</Data></Cell>
		<Cell><Data ss:Type="String">Total</Data></Cell>
	</Row>`;

	// Grand totals
	let totals = {
		pending: 0, payment_success: 0, approved_by_clerk: 0,
		returned_by_clerk: 0, site_inspected: 0, reinspected: 0,
		resubmitted: 0, approved_by_er: 0, returned_by_er: 0,
		approved_by_hod: 0, rejected_by_hod: 0,
		payment_pending: 0, payment_received: 0,
		completed: 0, total: 0
	};

	results.forEach(row => {

		// accumulate totals
		Object.keys(totals).forEach(key => {
			totals[key] += Number(row[key] || 0);
		});

		workbook += `
		<Row>
			<Cell><Data ss:Type="String">${row.ulb || ''}</Data></Cell>
			<Cell><Data ss:Type="String">${row.ulb_name || ''}</Data></Cell>
			<Cell><Data ss:Type="String">${row.ulb_type || ''}</Data></Cell>
			<Cell><Data ss:Type="String">${row.division || ''}</Data></Cell>
			<Cell><Data ss:Type="String">${row.district || ''}</Data></Cell>
			<Cell><Data ss:Type="Number">${row.pending || 0}</Data></Cell>
			<Cell><Data ss:Type="Number">${row.payment_success || 0}</Data></Cell>
			<Cell><Data ss:Type="Number">${row.approved_by_clerk || 0}</Data></Cell>
			<Cell><Data ss:Type="Number">${row.returned_by_clerk || 0}</Data></Cell>
			<Cell><Data ss:Type="Number">${row.site_inspected || 0}</Data></Cell>
			<Cell><Data ss:Type="Number">${row.reinspected || 0}</Data></Cell>
			<Cell><Data ss:Type="Number">${row.resubmitted || 0}</Data></Cell>
			<Cell><Data ss:Type="Number">${row.approved_by_er || 0}</Data></Cell>
			<Cell><Data ss:Type="Number">${row.returned_by_er || 0}</Data></Cell>
			<Cell><Data ss:Type="Number">${row.approved_by_hod || 0}</Data></Cell>
			<Cell><Data ss:Type="Number">${row.rejected_by_hod || 0}</Data></Cell>
			<Cell><Data ss:Type="Number">${row.payment_pending || 0}</Data></Cell>
			<Cell><Data ss:Type="Number">${row.payment_received || 0}</Data></Cell>
			<Cell><Data ss:Type="Number">${row.completed || 0}</Data></Cell>
			<Cell><Data ss:Type="Number">${row.total || 0}</Data></Cell>
		</Row>`;
	});

	// Grand Total Row
	workbook += `
	<Row>
		<Cell ss:MergeAcross="4"><Data ss:Type="String">Grand Total</Data></Cell>
		<Cell><Data ss:Type="Number">${totals.pending}</Data></Cell>
		<Cell><Data ss:Type="Number">${totals.payment_success}</Data></Cell>
		<Cell><Data ss:Type="Number">${totals.approved_by_clerk}</Data></Cell>
		<Cell><Data ss:Type="Number">${totals.returned_by_clerk}</Data></Cell>
		<Cell><Data ss:Type="Number">${totals.site_inspected}</Data></Cell>
		<Cell><Data ss:Type="Number">${totals.reinspected}</Data></Cell>
		<Cell><Data ss:Type="Number">${totals.resubmitted}</Data></Cell>
		<Cell><Data ss:Type="Number">${totals.approved_by_er}</Data></Cell>
		<Cell><Data ss:Type="Number">${totals.returned_by_er}</Data></Cell>
		<Cell><Data ss:Type="Number">${totals.approved_by_hod}</Data></Cell>
		<Cell><Data ss:Type="Number">${totals.rejected_by_hod}</Data></Cell>
		<Cell><Data ss:Type="Number">${totals.payment_pending}</Data></Cell>
		<Cell><Data ss:Type="Number">${totals.payment_received}</Data></Cell>
		<Cell><Data ss:Type="Number">${totals.completed}</Data></Cell>
		<Cell><Data ss:Type="Number">${totals.total}</Data></Cell>
	</Row>`;

	workbook += `
	</Table>
	</Worksheet>
	</Workbook>`;

	const blob = new Blob([workbook], { type: 'application/vnd.ms-excel' });
	const link = document.createElement('a');
	link.href = URL.createObjectURL(blob);
	link.download = 'Application_Count_Report.xls';
	document.body.appendChild(link);
	link.click();
	document.body.removeChild(link);
}

function generateReport(ulb_type, ulb, fiscal_year,division, results) {

	frappe.dom.freeze(__("Generating PDF, please wait..."));

	const url = frappe.urllib.get_full_url(
		"/api/method/citizen_services.tree_cutting.page.application_report.download_pdf_files"
	);

	fetch(url, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			"X-Frappe-CSRF-Token": frappe.csrf_token
		},
		body: JSON.stringify({
			ulb_type: ulb_type,
			ulb: ulb,
			fiscal_year: fiscal_year,
			division:division,
			results: results   
		})
	})
	.then(response => {
		if (!response.ok) {
			throw new Error("Failed to generate PDF");
		}
		return response.blob();
	})
	.then(blob => {
		const file_name = "Application_Count_Report.pdf";
		const link = document.createElement("a");
		link.href = window.URL.createObjectURL(blob);
		link.download = file_name;
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
	})
	.catch(error => {
		console.error("Error generating PDF:", error);
		frappe.msgprint("Failed to generate PDF.");
	})
	.finally(() => {
		frappe.dom.unfreeze();
	});
}