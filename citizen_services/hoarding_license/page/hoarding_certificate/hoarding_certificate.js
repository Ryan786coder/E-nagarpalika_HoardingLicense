frappe.pages['hoarding-certificate'].on_page_show = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Download Certificate',
		single_column: true
	});

	page.start = 0;
	page.clear_actions();
	page.clear_menu();
	page.clear_custom_actions();

	$(page.body).addClass("page-layout-main-section");

	$(`<h4 class="dc-form-section-heading">${__('Search Criteria')}</h4>`).appendTo(page.body);

	const ulb = [
		{
			fieldname: "ulb",
			label: __("ULB"),
			fieldtype: "Link",
			options: "ULB",
			placeholder: __("ULB(auto fill per user authorization)"),
			reqd: true,
		},
	];
	const ulb_group = $('<div class="row"></div>').appendTo(page.body);
	ulb.forEach((filter) => {
		const field_wrapper = $('<div class="col-md-3"></div>').appendTo(ulb_group);
		const field = frappe.ui.form.make_control({
			df: filter,
			parent: field_wrapper,
			render_input: true,
		});
		field.refresh();
		page[filter.fieldname] = field;
	});

	$('<hr><h4 class="dc-form-section-heading"></h4>').appendTo(page.body);

	const filters = [
		{ fieldname: "registration_id", label: __("Registration ID"), fieldtype: "Data", placeholder: __("Enter") },
		{ fieldname: "application_no", label: __("Application ID"), fieldtype: "Data", placeholder: __("Enter") },
		{ fieldname: "mobile_number", label: __("Mobile No."), fieldtype: "Data", placeholder: __("Enter") },
	];

	const filter_group = $('<div class="row"></div>').appendTo(page.body);
	filters.forEach((filter) => {
		const field_wrapper = $('<div class="col-md-3"></div>').appendTo(filter_group);
		const field = frappe.ui.form.make_control({
			df: filter,
			parent: field_wrapper,
			render_input: true,
		});
		field.refresh();
		page[filter.fieldname] = field;
		field.$input.on("change", function () {
			page.body.find(".dc-result-container").remove();
		});

		if (filter.fieldname === "mobile_number") {
			page.mobile_number.$input.on('blur', function () {
				const mobileNo = page.mobile_number.get_value();
				if (mobileNo && !/^\d{10}$/.test(mobileNo)) {
					frappe.msgprint({
						title: __('Invalid Mobile Number'),
						indicator: 'red',
						message: __('Please enter a valid 10-digit mobile number.')
					});
					page.mobile_number.set_value('');
				}
			});
		}
	});


	let permitted_ulb = frappe.defaults.get_user_permissions();
	const ulb_city_code = permitted_ulb.ULB && permitted_ulb.ULB.length > 0 ? permitted_ulb.ULB[0].doc : null;
	page.ulb.set_value(ulb_city_code);

	const button_group = $(`
        <div class="dc-form-group row">
            <div class="col-sm-12 text-right">
                <button class="btn btn-outline-danger border border-danger dc-clear-btn btn-md px-5 mr-2" id="clear_btn">${__('Clear')}</button>
                <button class="btn btn-primary dc-search-btn btn-md px-5" id="search_btn">${__('Search')}</button>
            </div>
        </div>
    `).appendTo(page.body);

	$("#search_btn").on("click", function () {
		const filters = {
			ulb: page.ulb.get_value(),
			registration_id: page.registration_id.get_value(),
			application_no: page.application_no.get_value(),
			category: "Hoarding License Registration",
			mobile_number: page.mobile_number.get_value()
		};
		search_data(filters, page);
	});

	$("#clear_btn").on("click", function () {
		page.body.find(".dc-result-container").remove();
		filters.forEach((filter) => {
			page[filter.fieldname].set_value("");
		});
	});
}


function search_data(filters, page) {
	page.body.find(".dc-result-container").remove();
	frappe.call({
		method: "citizen_services.hoarding_license.page.hoarding_certificate.hoarding_certificate.search_applications",
		args: filters,
		freeze: true, 
    	freeze_message: "Fetching data...", 
		callback: function (r) {
			if (r.message) {
				display_results(r.message, page);
			} else {
				display_no_results_message(page);
			}
		},
	});
}

function display_results(results, page) {
	const result_container = $('<div class="dc-result-container"></div>').appendTo(page.body);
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
              <caption style="caption-side: top; text-align: left; font-weight: bold; font-size: 18px; margin-bottom: 10px;">
                  Consumer Found
              </caption>
              <thead>
                  <tr>

                 <th><input type="checkbox" id="select-all" title="Select All" style="cursor: pointer;"></th>				      
                      <th>${__('Registration No.')}</th>
                      <th>${__('Application No.')}</th>
					  <th>${__('Consumer Name')}</th>
                      <th>${__('Mobile Number')}</th>
                  </tr>
              </thead>
              <tbody></tbody>
          </table>
      `).appendTo(result_container);

	results.forEach((result) => {
		const row = $(`
              <tr>
			      <td><input type="checkbox" class="select-checkbox" data-id="${result.registration_id}" style="cursor: pointer;"></td>
                  <td>${result.registration_id || ""}</td>
                  <td>${result.application_number || ""}</td>
                  <td>${result.applicant_name || ""}</td>
				  <td>${result.mobile_number || ""}</td>`).appendTo(table.find("tbody"));

		$("#select-all").on("change", function () {
			const isChecked = $(this).is(":checked");
			$(".select-checkbox").prop("checked", isChecked);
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
        <button class="btn btn-primary" id="download_all">Download Duplicate Certificate</button>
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

		let buttons = `
			<div style="display: flex; flex-direction: column; align-items: center; gap: 10px; margin-top: 10px;">
				<button type="button" class="legacy-certificate-preview btn btn-primary btn-md" data-action="preview">
				View Legacy Certificate
				</button>
				<button type="button" class="unsigned-certificate-preview btn btn-primary btn-md" data-action="preview">
				View Unsigned Certificate
				</button>
				<button type="button" class="signed-certificate-preview btn btn-primary btn-md" data-action="preview">
				View Signed Certificate
				</button>
			</div>
			`;

		const dialog = new frappe.ui.Dialog({
			title: 'Certificate Options',
			fields: [
				{
					fieldname: 'button_html',
					fieldtype: 'HTML',
					options: `<div style="margin-top:10px;">${buttons}</div>`
				}
			],
			primary_action_label: 'Close',
			primary_action() {
				dialog.hide();
			}
		});

		dialog.show();
		

		dialog.$wrapper.on("click", ".unsigned-certificate-preview", () => {
			dialog.hide();
			frappe.confirm(__('Are you sure you want to download?'), () => {
				downloadAllCertificates(selectedIds);
			}, () => {
				return false;
			});
			});

		dialog.$wrapper.on("click", ".signed-certificate-preview", () => {
			dialog.hide();
			downloadESignedCertificates(selectedIds);
			});
		
		dialog.$wrapper.on("click", ".legacy-certificate-preview", () => {
			dialog.hide();
			frappe.confirm(__('Are you sure you want to download?'), () => {
				downloadLegacyCertificates(selectedIds);
			}, () => {
				return false;
			});
			});

		
	});

	result_container.append(download_all_button);
}

function downloadLegacyCertificates(selectedIds) {
	
	window.location.href = 
		"/api/method/citizen_services.hoarding_license.page.hoarding_certificate.hoarding_certificate.search_download_certificate?reg_id=" + selectedIds;
			
}


function downloadAllCertificates(selectedIds) {
	if (!selectedIds.length) {
		frappe.msgprint(__("Please select at least one application to download."));
		return;
	}

	let url = frappe.urllib.get_full_url("/api/method/citizen_services.hoarding_license.page.hoarding_certificate.hoarding_certificate.download_custom_pdf");

	fetch(url, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			'X-Frappe-CSRF-Token': frappe.csrf_token
		},
		body: JSON.stringify({
			document_ids: selectedIds,
			certificate_type: "Hoarding License Registration",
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
				? `Hoarding_Certificates.zip`
				: `Hoarding_Certificates.pdf`;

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

function downloadESignedCertificates(data) {
    if (!Array.isArray(data) || data.length === 0) {
        console.error("Invalid or empty data array.");
        return;
    }

    data.forEach(function(name) {
        if (!name) return;

		frappe.call({
		method: "citizen_services.hoarding_license.page.hoarding_certificate.hoarding_certificate.get_esigned_certificate_url",
		args: { name: name },
		callback: function(r) {
			if (r.message && r.message.url) {
					frappe.confirm(__('Are you sure you want to download?'), () => {
						window.open(r.message.url, '_blank');
				}, () => {
					return false;
				});
				
			} else {
				
			}
		}
	});
});

}


function display_no_results_message(page) {
	const result_container = $('<div class="dc-result-container"></div>').appendTo(page.body);
	$("<div>No data found based on the selected filter.</div>")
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
