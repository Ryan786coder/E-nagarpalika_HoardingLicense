frappe.pages['hoarding-duplicate-r'].on_page_show = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Duplicate Receipt',
		single_column: true
	});

	page.current_page = 1;
    page.page_size = 50;
    page.total_results = 0;
	page.clear_actions();
    page.clear_menu();
    page.clear_custom_actions();

	$(page.body).addClass("page-layout-main-section");

	$(`<h4 class="hdr-form-section-heading">${__('Search Criteria')}</h4>`).appendTo(page.body);

	 

	const search_filters = [
		{ fieldname: "ulb", label: __("ULB Code"), fieldtype: "Link", options: "ULB", reqd: true, placeholder: __("ULB(auto fill per user authorization)") },
		{ fieldname: "category", label: __("Category"), fieldtype: "Select", options: ['Hoarding Company','Hoarding License Registration'],placeholder: __("Select"), reqd: true },
		{ fieldname: "year", label: __("Year"), fieldtype: "Link", options: "Fiscal Year", reqd: true, placeholder: __("Select") },
		{
			fieldname: "month",
			label: __("Month"),
			fieldtype: "Select",
			reqd: true,
			options: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], placeholder: __("Select")
		},
		{ fieldname: "registration", label: __("Registration Number"), fieldtype: "Data", placeholder: __("Enter") },
		{ fieldname: "receipt_number", label: __("Receipt No"), fieldtype: "Data", placeholder: __("Enter") },
		{ fieldname: "application_number", label: __("Application Number"), fieldtype: "Data", placeholder: __("Enter") },
		{ fieldname: "mobile_number", label: __("Mobile Number"), fieldtype: "Data", placeholder: __("Enter") },
	];

	const filter_group = $('<div class="row"></div>').appendTo(page.body);
	search_filters.forEach((filter) => {
		const field_wrapper = $('<div class="col-md-3"></div>').appendTo(filter_group);
		const field = frappe.ui.form.make_control({
			df: filter,
			parent: field_wrapper,
			render_input: true,
		});
		field.refresh();
		page[filter.fieldname] = field;

	
		//based on current date fetch fiscal year automatically
		const today = frappe.datetime.get_today();
		frappe.call({
			method: "erpnext.accounts.utils.get_fiscal_year",
			args: {
				date: today
			},
			callback: function(response) {
				if (response.message) {
					let fiscal_year = response.message[0];
					page.year.set_value(fiscal_year);		
				}
			}
		});
		field.$input.on("change", function () {
			selectedApplication = null;
			//selectedReceiptType = null;
			page.body.find(".hdr-result-container").remove();
			page.body.find(".download_receipt_button").remove();
			page.body.find(".hdr-download-button-receipt").remove();  
			page.body.find('.pagination-container').remove();
		});
	});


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


	const button_group = $(
		`<div class="hdr-form-group row mt-5">
            <div class="col-sm-12 text-right">
                <button class="btn btn-outline-danger border border-danger hdr-clear-btn btn-md px-5 mr-2" id="clear_btn">${__('Clear')}</button>
                <button class="btn btn-primary hdr-search-btn btn-md px-5" id="search_btn">${__('Search')}</button>
            </div>
        </div>`
	).appendTo(page.body);

	$(".hdr-search-btn").on("click", function () {
		const filters = {};
		search_filters.forEach((filter) => {
			filters[filter.fieldname] = page[filter.fieldname].get_value();
		});
		search_receiptapplications(filters, page);
	});

	$(".hdr-clear-btn").on("click", function () {
		page.body.find(".hdr-result-container").remove();
		page.body.find(".hdr-download-button-receipt").remove();
		page.body.find('.pagination-container').remove();
		search_filters.forEach((filter) => {
			page[filter.fieldname].set_value("");
		});
	});
}

function search_receiptapplications(filters, page) {
	const category_value = page.category.get_value();
	if (!category_value) {
		frappe.msgprint({
			title: __('Warning'),
			indicator: 'orange',
			message: __('Please select a Category before searching.')
		});
		return;  
	}
	page.body.find(".hdr-result-container").remove();
	page.body.find(".download_receipt_button").remove();
	page.body.find('.pagination-container').remove();
		frappe.call({
			method:"citizen_services.hoarding_license.page.hoarding_duplicate_r.hoarding_duplicate_r.search_applications_non_company",
			args: { ...filters, page: page.current_page, page_size: page.page_size },
			freeze: true,
			freeze_message: __("Searching..."),
			callback: function (r) {
				if (r.message.results.length!=0) {
					page.total_results = r.message.total_results;
					display_receiptresults_non_company(r.message.results, page);
					create_pagination_controls(filters, page);
				} else {
					display_no_receipt_message(page);
				}
			},
		});
}

function display_receiptresults_non_company(results, page) {
	const result_container = $('<div class="transaction-table hdr-result-container"></div>').appendTo(page.body);
		if (results.length === 0) {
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

                 <th><input type="checkbox" id="select-all" title="Select All" style="cursor: pointer;"></th>				      
                      <th>${__('Registration No.')}</th>
                      <th>${__('Receipt No.')}</th>
					  <th>${__('Application No.')}</th>
					  <th>${__('Consumer Name')}</th>
					  <th>${__('Mobile Number')}</th>
					  <th>${__('Total Charge')}</th>
					  <th>${__('Receipt Date')}</th>
                      
                  </tr>
              </thead>
              <tbody></tbody>
          </table>
      `).appendTo(result_container);

	results.forEach((result) => {
		const row = $(`
              <tr>
			      <td><input type="checkbox" class="select-checkbox" data-id="${result.receipt_number}" style="cursor: pointer;"></td>
                  <td>${result.registration_number || ""}</td>
                  <td>${result.receipt_number || ""}</td>
                  <td>${result.application_number || ""}</td>
				  <td>${result.applicant_name || ""}</td>
                  <td>${result.mobile_number || ""}</td>
                  <td>${result.total_payable || ""}</td>
                  <td>${result.creation || ""}</td>
                  `).appendTo(table.find("tbody"));

		$("#select-all").on("change", function () {
			const isChecked = $(this).is(":checked");
			$(".select-checkbox").prop("checked", isChecked);
		});

		row.find(".open-dialog-icon").on("click", function () {
			let dialog = new frappe.ui.Dialog({
				title: __('Consumer Detail'),
				fields: [
					{
						fieldtype: 'HTML',
						fieldname: 'html_field'
					}
				]
			});
			dialog.$wrapper.find('.modal-dialog').css({
				"max-width": "55%",
				"height": "35vh",
			});show_water_charges_bill
			dialog.fields_dict.html_field.$wrapper.html(frappe.render_template("sc_duplicate_receipt", { data: result }));
			dialog.show()
		});
	});

	const download_all_button = $(`
    <style>
        .dc-download-button-container {
            position: fixed;
            bottom: 20px; /* Adjust this value as needed */
            right: 20px;  /* Adjust this value as needed */
            z-index: 999; /* Ensures the button is above other elements */
        }
    </style>
    <div class="dc-download-button-container">
        <button class="btn btn-primary" id="download_all">Download Duplicate Receipts</button>
    </div>
`).appendTo(page.body);
	$("#download_all").on("click", function () {
		const selectedIds = $(".select-checkbox:checked").map(function () {
			return $(this).data("id");
		}).get();

		if (selectedIds.length === 0) {
			frappe.msgprint(__("Please select at least one application to download."));
			return;
		}

		frappe.confirm(__('Are you sure you want to download?'), () => {
			downloadAllCertificates(selectedIds);
		}, () => {
			return false;
		});
	});

	result_container.append(download_all_button);
}


function downloadAllCertificates(selectedIds) {
	if (!selectedIds.length) {
		frappe.msgprint(__("Please select at least one application to download."));
		return;
	}
	selectedReceiptType = "Hoarding Cash Desk"
	let url = frappe.urllib.get_full_url("/api/method/citizen_services.hoarding_license.page.hoarding_duplicate_r.hoarding_duplicate_r.duplicate_receipt_pdf");

	fetch(url, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			'X-Frappe-CSRF-Token': frappe.csrf_token
		},
		body: JSON.stringify({
			document_ids: selectedIds,
			receipt_type: selectedReceiptType,
			office_copy: true
		})
	})
		.then(response => {
			if (!response.ok) {
				throw new Error("Network response was not ok: " + response.statusText);
			}
			return response.blob();
		})
		.then(blob => {
			let filename = selectedIds.length > 1
				? `${selectedReceiptType}_Receipts.zip`
				: `${selectedReceiptType}_Receipts.pdf`;

			let link = document.createElement('a');
			link.href = window.URL.createObjectURL(blob);
			link.download = filename;
			link.click();
		})
		.catch(error => {
			console.error("Error generating certificates:", error);
			frappe.msgprint(__("An error occurred while generating the certificates. Please try again."));
		});
}


function create_pagination_controls(filters, page) {
	const total_pages = Math.ceil(page.total_results / page.page_size);
	if (total_pages === 0) return;

	const pagination_container = $('<div class="pagination-container text-center" style="margin-top: 20px;"></div>').appendTo(page.body);

	$('<button id="prev_btn" class="btn btn-secondary">Previous</button>')
		.appendTo(pagination_container)
		.prop('disabled', page.current_page === 1)
		.on('click', function () {
			if (page.current_page > 1) {
				page.current_page--;
				search_receiptapplications(filters, page);
			}
		});

	$('<span class="mx-2">')
		.text(__('Page {0} of {1}', [page.current_page, total_pages]))
		.appendTo(pagination_container);

	$('<button id="next_btn" class="btn btn-secondary">Next</button>')
		.appendTo(pagination_container)
		.prop('disabled', page.current_page === total_pages)
		.on('click', function () {
			if (page.current_page < total_pages) {
				page.current_page++;
				search_receiptapplications(filters, page);
			}
		});
}

function display_no_receipt_message(page) {
	page.body.find(".hdr-result-container").remove();
	page.body.find(".hdr-download-button-receipt").remove();
	const result_container = $('<div class="hdr-result-container"></div>').appendTo(
		page.body
	);
	const message = $("<div>No  Data found based on the Search.</div>")
		.css({
			"margin-top": "5px",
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

