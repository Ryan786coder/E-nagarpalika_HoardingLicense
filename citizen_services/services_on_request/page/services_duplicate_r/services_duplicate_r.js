frappe.pages['services-duplicate-r'].on_page_show = function(wrapper) {
    $(wrapper).empty();
    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Duplicate Receipt',
        single_column: true
    });

    // --- Service mapper (route name -> doctype/service key) ---
    const service_name_mapper = {
        "Mobile Toilet": "Request For Mobile Toilet",
        "Septic tank and Sewerage Cleaning": "Septic Sewerage Application",
        "Water Tanker": "Request for Water Tanker Supply",
        "Litter Collection": "Request for Litter Collection",
        "Debris Collection": "Request for Debris Collection",
        "Fire Extinguisher": "Request For Fire Extinguisher",
        "Funeral Van (Hearse)": "Funeral Van"
    };

    // Determine service_name from previous route (robust)
    let service_name = null;
    try {
        let rh = frappe.route_history || [];
        if (rh.length > 1) {
            let prev = rh[rh.length - 2];
            let prev_route_name = (prev && prev[1]) ? prev[1].trim() : null;
            if (prev_route_name && service_name_mapper.hasOwnProperty(prev_route_name)) {
                service_name = service_name_mapper[prev_route_name];
            } else {
                frappe.msgprint("Cannot determine the current service. Redirecting to Citizen Services.");
                frappe.set_route("app", "citizen-services");
                return;
            }
        } else {
            frappe.set_route("app", "citizen-services");
            return;
        }
    } catch (e) {
        console.error("Error while detecting previous route:", e);
        frappe.set_route("app", "citizen-services");
        return;
    }

    page.service_name = service_name;

    // Page HTML container
    let $container = $(`
        <div class="frappe-card" style="padding: 15px; margin-top: 15px;">
            <div id="filters-row" class="form-row" style="display: flex; gap: 15px; flex-wrap: wrap;"></div>
            <div class="form-group row" style="width:100%;">
                <div class="col-sm-12 text-right mt-4">
                    <button class="btn btn-primary search-btn btn-md px-5" id="search-btn" style="margin-right: 15px;">Search</button>          
                    <button class="btn btn-secondary btn-md px-4" id="clear-btn">Clear</button>
                </div>
            </div>
            <div id="result-table" style="margin-top:20px;"></div>
            <div id="pagination-controls" class="text-center mt-3"></div>
        </div>
    `).appendTo(page.body);

    // Filters definitions
    const filters = [
        { fieldname: 'select_cityulb', label: __("ULB"), fieldtype: 'Link', options: 'ULB', placeholder: 'Select ULB' },
        { fieldname: 'application_no', label: __("Receipt No."), fieldtype: 'Data', placeholder: 'Enter Receipt No.' },
        { fieldname: 'mobile_no', label: __("Mobile No."), fieldtype: 'Data', placeholder: 'Enter Mobile No.' }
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
        page[filter.fieldname] = field;
    });

    // Pagination state (shared)
    let allData = [];              // stores result array
    let currentPage = 1;
    const rowsPerPage = 10;

    // --- Utility: render table for given page using allData ---
    function render_table_page(pageNum) {
        if (!Array.isArray(allData) || allData.length === 0) {
            $("#result-table").html("<p class='text-muted'>No records found</p>");
            $("#pagination-controls").empty();
            return;
        }

        const totalPages = Math.ceil(allData.length / rowsPerPage);
        // clamp page
        pageNum = Math.max(1, Math.min(pageNum, totalPages));
        currentPage = pageNum;

        const start = (pageNum - 1) * rowsPerPage;
        const pageSlice = allData.slice(start, start + rowsPerPage);

        let html = `
            <table class="table table-bordered">
                <thead class="thead-light">
                    <tr>
                        <th>Receipt Number</th>
                        <th>Request Id</th>                        
                        <th>Owner Name</th>
                        <th>Amount</th>
                        <th>Closure Status</th>
                        <th>User ID / Cashier Name</th>
                    </tr>
                </thead>
                <tbody>
                    ${pageSlice.map(row => `
                        <tr>
                            <td>
                                <a href="#" class="application-link text-primary" data-app="${row.name}">
                                    ${row.name || ""}
                                </a>                            
                            </td>
                            <td>${row.application_id || ""}</td>
                            <td>${row.applicant_name || ""}</td>
                            <td>${row.total_amount || ""}</td>
                            <td>${row.payment_status || ""}</td>
                            <td>${row.user_id || frappe.session.user_fullname || frappe.session.user || ""}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        `;

        $("#result-table").html(html);

        // render pagination controls
        render_pagination_controls(totalPages);
    }

    function render_pagination_controls(totalPages) {
        if (totalPages <= 1) {
            $("#pagination-controls").html("");
            return;
        }

        $("#pagination-controls").html(`
            <ul class="pagination justify-content-center">
                <li class="page-item ${currentPage === 1 ? "disabled" : ""}">
                    <a class="page-link" href="#" id="prev-page">Previous</a>
                </li>
                <li class="page-item disabled">
                    <a class="page-link" href="#">Page ${currentPage} of ${totalPages}</a>
                </li>
                <li class="page-item ${currentPage === totalPages ? "disabled" : ""}">
                    <a class="page-link" href="#" id="next-page">Next</a>
                </li>
            </ul>
        `);
    }

    // Search handler
    $("#search-btn").on("click", function() {
        let ulb = page.select_cityulb.get_value() || "";
        let appNo = page.application_no.get_value() || "";
        let mobile = page.mobile_no.get_value() || "";

        // Build filters object (only include when provided)
        const filters_obj = {
            service_name: service_name,
            payment_status: ["in", ["Completed", "In Progress"]]
        };
        if (ulb) filters_obj.ulb_city_code = ulb;
        if (appNo) filters_obj.name = appNo;
        if (mobile) filters_obj.mobile_number = mobile;

        frappe.call({
            method: "frappe.client.get_list",
            args: {
                doctype: "Services On Request Cash Desk",
                filters: filters_obj,
                fields: ["name","application_id", "applicant_name", "total_amount", "payment_status", "user_id"],
                limit_page_length: 1000
            },
            callback: function(r) {
                if (r.message && r.message.length) {
                    allData = r.message;
                    currentPage = 1;
                    render_table_page(currentPage);
                } else {
                    allData = [];
                    $("#result-table").html("<p class='text-muted'>No records found</p>");
                    $("#pagination-controls").empty();
                }
            },
            error: function(err) {
                console.error("Error fetching receipts:", err);
                frappe.msgprint("Failed to fetch records. See console for details.");
            }
        });
    });

    // Clear handler
    $("#clear-btn").on("click", function() {
        page.select_cityulb.set_value("");
        page.application_no.set_value("");
        page.mobile_no.set_value("");
        allData = [];
        currentPage = 1;
        $("#result-table").empty();
        $("#pagination-controls").empty();
    });

    // Delegated pagination handlers
    $(document).off("click", "#prev-page").on("click", "#prev-page", function(e) {
        e.preventDefault();
        if (currentPage > 1) {
            render_table_page(currentPage - 1);
        }
    });

    $(document).off("click", "#next-page").on("click", "#next-page", function(e) {
        e.preventDefault();
        const totalPages = Math.ceil(allData.length / rowsPerPage);
        if (currentPage < totalPages) {
            render_table_page(currentPage + 1);
        }
    });

    // Delegated click for receipt link -> Print Dialog
    // This handler works for dynamically-rendered rows
    $(document).off("click", ".application-link").on("click", ".application-link", function(e) {
        e.preventDefault();
        const appNo = $(this).data("app");
        const serviceName = page.service_name;

        // open dialog with language options
        const d = new frappe.ui.Dialog({
            title: "Print Options",
            fields: [
                {
                    fieldtype: "HTML",
                    fieldname: "buttons_area",
                    options: `
                        <div style="text-align:center;">
                            <button class="btn btn-primary" id="print-english" style="margin:5px;">Print In English</button>
                            <button class="btn btn-primary" id="print-hindi" style="margin:5px;">Print In Hindi</button>
                        </div>
                    `
                }
            ]
        });

        d.show();

        d.$wrapper.find("#print-english").on("click", function() {
            // open new tab for english receipt
            window.open(`/api/method/citizen_services.services_on_request.page.services_duplicate_r.services_duplicate_r.download_duplicate_receipt?name=${encodeURIComponent(appNo)}&service_name=${encodeURIComponent(serviceName)}`, "_blank");
            d.hide();
        });

        d.$wrapper.find("#print-hindi").on("click", function() {
            // open new tab for hindi receipt
            window.open(`/api/method/citizen_services.services_on_request.page.services_duplicate_r.services_duplicate_r.download_Hindi_duplicate_receipt?name=${encodeURIComponent(appNo)}&service_name=${encodeURIComponent(serviceName)}`, "_blank");
            d.hide();
        });
    });

    // Example function if you want to auto-load latest receipts (not required)
    function load_latest_receipts() {
        frappe.call({
            method: "frappe.client.get_list",
            args: {
                doctype: "Services On Request Cash Desk",
                filters: {
                    service_name: service_name,
                    payment_status: ["in", ["Completed", "In Progress"]]
                },
                fields: ["name","application_id", "applicant_name", "total_amount", "payment_status", "user_id"],
                limit_page_length: 1000
            },
            callback: function(r) {
                if (r.message && r.message.length) {
                    allData = r.message;
                    currentPage = 1;
                    render_table_page(currentPage);
                }
            }
        });
    }

}; 
