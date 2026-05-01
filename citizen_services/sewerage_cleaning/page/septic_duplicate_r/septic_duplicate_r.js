frappe.pages['septic-duplicate-r'].on_page_show = function(wrapper) {
    $(wrapper).empty();
    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Duplicate Receipt',
        single_column: true
    });

    let $container = $(`
        <div class="frappe-card" style="padding: 15px; margin-top: 15px;">
            <div id="filters-row" class="form-row" style="display: flex; gap: 15px; flex-wrap: wrap;"></div>

            <!-- Buttons -->
            <div class="form-group row" style="width:100%;">
                <div class="col-sm-12 text-right mt-4">
                    <button class="btn btn-primary search-btn btn-md px-5" id="search-btn" style="margin-right: 15px;">Search</button>          
                </div>
            </div>

            <!-- Results Table (inside same card) -->
            <div id="result-table" style="margin-top:20px;"></div>
        </div>
    `).appendTo(page.body);

    // Filters
    const filters = [
        { fieldname: 'select_cityulb', label: __("ULB"), fieldtype: 'Link', options: 'ULB', placeholder: 'Select ULB' },
        { fieldname: 'application_no', label: __("Application No."), fieldtype: 'Data', placeholder: 'Enter Application No.' },
        { fieldname: 'mobile_no', label: __("Mobile No."), fieldtype: 'Data', placeholder: 'Enter Mobile No.' },
        { fieldname: 'service_name', label: __("Service Name"), fieldtype: 'Data', placeholder: 'Enter Service Name', default: 'Septic Sewerage Application' }
    ];

    const $filters_row = $container.find("#filters-row");
    filters.forEach(filter => {
        const field_wrapper = $(`<div class="col-md-3 mb-3" style="min-width:220px;"></div>`).appendTo($filters_row);

        const field = frappe.ui.form.make_control({
            df: filter,
            parent: field_wrapper,
            render_input: true
        });
        field.refresh();

        // Set default value if defined
        if (filter.default) {
            field.set_value(filter.default);
        }

        page[filter.fieldname] = field;
    });

    // Search button click
    $("#search-btn").on("click", function() {
        let ulb = page.select_cityulb.get_value && page.select_cityulb.get_value() || ""; 
        let appNo = page.application_no.get_value && page.application_no.get_value() || "";
        let mobile = page.mobile_no.get_value && page.mobile_no.get_value() || "";
        let serviceName = page.service_name.get_value && page.service_name.get_value() || "Septic Sewerage Application";

        frappe.call({
            method: "frappe.client.get_list",
            args: {
                doctype: "Services On Request Collection",
                filters: {
                    ...(ulb ? { ulb_city_code: ulb } : {}),
                    ...(appNo ? { name: appNo } : {}),
                    ...(mobile ? { mobile_number: mobile } : {}),
                    service_name: serviceName
                },
                fields: ["name","application_id", "applicant_name", "total_amount", "payment_mode", "payment_status"]
            },
            callback: function(r) {
                if (r.message && r.message.length) {
                    render_table(r.message);
                } else {
                    $("#result-table").html("<p class='text-muted'>No records found</p>");
                }
            }
        });
    });

    // Render results table
    function render_table(data) {
        let html = `
            <table class="table table-bordered">
                <thead class="thead-light">
                    <tr>
                        <th>Receipt Number</th>
                        <th>Application Id</th>                        
                        <th>Owner Name</th>
                        <th>Amount</th>
                        <th>Payment Mode</th>
                        <th>Cheque Status</th>
                        <th>Closure Status</th>
                        <th>User ID / Cashier Name</th>
                    </tr>
                </thead>
                <tbody>
                    ${data.map(row => `
                        <tr>
                            <td>
                                <a href="#" 
                                    class="application-link text-primary" 
                                    data-app="${row.name}" 
                                    style="cursor:pointer; text-decoration:underline; color:#3b82f6 !important;">
                                    ${row.name || ""}
                                </a>                            
                            </td>
                            <td>${row.application_id || ""}</td>
                            <td>${row.applicant_name || ""}</td>
                            <td>${row.total_amount || ""}</td>
                            <td>${row.payment_mode || ""}</td>
                            <td></td>
                            <td>${row.payment_status || ""}</td>
                            <td>${frappe.session.user_fullname}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        `;
        $("#result-table").html(html);

        // Print options dialog
        $(document).on("click", ".application-link", function(e) {
            e.preventDefault();
            let appNo = $(this).data("app");

            let d = new frappe.ui.Dialog({
                title: "Print Options",
                fields: [
                    {
                        fieldtype: "HTML",
                        fieldname: "buttons_area",
                        options: `
                            <div style="text-align:center; margin-top:10px;">
                                <button class="btn btn-primary" id="print-english" style="margin:5px;">Print In English</button>
                                <button class="btn btn-primary" id="print-hindi" style="margin:5px;">Print In Hindi</button>
                            </div>
                        `
                    }
                ]
            });

            d.show();

            d.$wrapper.find("#print-english").on("click", function() {
                frappe.msgprint("Printing in English for: " + appNo);
                window.open(
                    `/api/method/citizen_services.sewerage_cleaning.page.septic_duplicate_r.septic_duplicate_r.download_duplicate_receipt?name=${appNo}`,
                    "_blank"
                );              
                d.hide();
            });

            d.$wrapper.find("#print-hindi").on("click", function() {             
                frappe.msgprint("Printing in Hindi for: " + appNo);
                window.open(
                    `/api/method/citizen_services.sewerage_cleaning.page.septic_duplicate_r.septic_duplicate_r.download_Hindi_duplicate_receipt?name=${appNo}`,
                    "_blank"
                );              
                d.hide();
            });
        });
    }
};
