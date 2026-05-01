frappe.pages['hoard-generate-certi'].on_page_show = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Digital Signature',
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

	const columns = [
            { id: 'registration_id', name: __('Registration No'), width: 250 },
            { id: 'application_number', name: __('Application No'), width: 200 },
            { id: 'applicant_name', name: __('Applicant Name'), width: 250 },
            { id: 'mobile_number', name: __('Mobile No'), width: 200 },
			{ id: 'email_id', name: __('Email ID'), width: 200 },
			{ id: 'connection_date', name: __('Connection Date'), width: 200 },
            { id: 'digital_signature', name: __('Digital Signature'), format: () => `<button class="signature-button btn btn-sm btn-info">${__('Digital Signature')}</button>`, width: 200 },
        ];

	const dataTable = new frappe.DataTable(result_container[0], {
		columns: columns,
		serialNoColumn: true,
		data: results,
		layout: "fixed",
		noDataMessage: __("No data found"),
	});


	const table = $('.dc-result-container');  // FIXED

	$(table).on('click', '.signature-button', function (event) {
		event.preventDefault();
		const rowIndex = $(this).closest('.dt-row').attr('data-row-index');
		const rowData = results[rowIndex];

		if (rowData) {
			signature_button(rowData);
			// $(button_wrapper).hide();
			$(".filter_group").hide();
		}
	});

}


async function signature_button(rowData) {
	 // Declare variables upfront so they're accessible in catch block
        let esigner_url = '', digi_id = '', hoarding_id = '';

        try {
            // Call the backend to initiate digital signature
            const result = await frappe.call({
                method: 'citizen_services.hoarding_license.doctype.application_for_hoarding_registration.application_for_hoarding_registration.digi_sign_method',
                args: { name: rowData.registration_id },
            });

            // Check if response exists
            if (!result.message) {
                frappe.msgprint(__('No response from digital signature service.'));
                console.error('digi_sign_method returned empty message:', result);
                return;
            }

            // Destructure safely
            [esigner_url, digi_id] = result.message;
            console.log("Digital Signature Response:", result.message);

            // Call external Emudra status check
            const res = await enp_integration.emudra.emudra_status_check(digi_id, esigner_url);

            if (res.status === 'Completed') {
                // Update signature info in Frappe
                await frappe.call({
                    method: 'citizen_services.hoarding_license.doctype.application_for_hoarding_registration.application_for_hoarding_registration.update_digi_sign',
                    args: {
                        digi_id,
                        e_sig_url: res.file_url,
                        application_number: rowData.application_number,
                    },
                    callback: () => {
                        frappe.msgprint(__(`Certificate is digitally signed for ${digi_id}`));
                        window.location.reload();
                    },
                });
            } else {
                frappe.msgprint(__('Digital signature not completed yet.'));
            }
        } catch (err) {
            frappe.msgprint(__('Failed to fetch signature status.'));
            console.error("Signature Check Error:", err, { esigner_url, digi_id });

            // Log error in backend
            await frappe.call({
                method: 'citizen_services.hoarding_license.doctype.application_for_hoarding_registration.application_for_hoarding_registration.error_log_digital_signature',
                args: {
                    hoarding_id: digi_id || '',
                    error_message: err.message || "Unknown error",
                    error_stack: err.stack || "",
                },
            });
        }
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
