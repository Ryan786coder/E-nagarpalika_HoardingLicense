frappe.pages['auditorium-duplicate'].on_page_show = function(wrapper) {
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
                    <button class="btn btn-primary btn-md px-5" id="search-btn" style="margin-right: 15px;">Search</button>   
                    <button class="btn btn-secondary btn-md px-4" id="clear-btn">Clear</button>       
                </div>
            </div>

            <!-- Results Table -->
            <div id="result-table" style="margin-top:20px;"></div>

            <!-- Pagination -->
            <div id="pagination-controls" class="text-center mt-3"></div>
        </div>
    `).appendTo(page.body);

    // ---- FILTERS ----
    const filters = [
        { fieldname: 'select_cityulb', label: __("ULB"), fieldtype: 'Link', options: 'ULB', placeholder: 'Select ULB' },
        { fieldname: 'application_no', label: __("Receipt No."), fieldtype: 'Data', placeholder: 'Enter Application No.' },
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

    // ---- PAGINATION STATE ----
    let allData = [];
    let currentPage = 1;
    const rowsPerPage = 10;

    // ---- RENDER TABLE (FOR CURRENT PAGE) ----
    function render_table_page(pageNum) {
        if (!Array.isArray(allData) || allData.length === 0) {
            $("#result-table").html("<p class='text-muted'>No records found</p>");
            $("#pagination-controls").empty();
            return;
        }

        const totalPages = Math.ceil(allData.length / rowsPerPage);
        pageNum = Math.max(1, Math.min(pageNum, totalPages));
        currentPage = pageNum;

        const start = (pageNum - 1) * rowsPerPage;
        const pageSlice = allData.slice(start, start + rowsPerPage);

        let html = `
            <table class="table table-bordered">
                <thead class="thead-light">
                    <tr>
                        <th>Receipt Number</th>
                        <th>Application Id</th>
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
                                <a href="#" 
                                   class="application-link text-primary" 
                                   data-app="${row.name}" 
                                   style="cursor:pointer; text-decoration:underline;">
                                   ${row.name || ""}
                                </a>                            
                            </td>
                            <td>${row.application_id || ""}</td>
                            <td>${row.applicant_name || ""}</td>
                            <td>${row.total_amount || ""}</td>
                            <td>${row.payment_status || ""}</td>                            
                            <td>${frappe.session.user_fullname}</td>
                        </tr>
                    `).join("")}
                </tbody>
            </table>
        `;
        $("#result-table").html(html);
        render_pagination_controls(totalPages);
    }

    // ---- PAGINATION CONTROLS ----
    function render_pagination_controls(totalPages) {
        if (totalPages <= 1) {
            $("#pagination-controls").empty();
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

    // ---- SEARCH ----
    $("#search-btn").on("click", function() {
        let ulb = page.select_cityulb.get_value() || ""; 
        let appNo = page.application_no.get_value() || "";
        let mobile = page.mobile_no.get_value() || "";

        frappe.call({
            method: "frappe.client.get_list",
            args: {
                doctype: "Auditorium Cash Desk",
                filters: {
                    ...(ulb ? { ulb_city_code: ulb } : {}),
                    ...(appNo ? { name: appNo } : {}),
                    ...(mobile ? { mobile_number: mobile } : {})
                },
                fields: ["name","application_id","applicant_name", "total_amount", "payment_status"],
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
            }
        });
    });

    // ---- CLEAR ----
    $("#clear-btn").on("click", function() {
        page.select_cityulb.set_value("");
        page.application_no.set_value("");
        page.mobile_no.set_value("");
        allData = [];
        currentPage = 1;
        $("#result-table").empty();
        $("#pagination-controls").empty();
    });

    // ---- PAGINATION NAVIGATION ----
    $(document).off("click", "#prev-page").on("click", "#prev-page", function(e) {
        e.preventDefault();
        if (currentPage > 1) render_table_page(currentPage - 1);
    });

    $(document).off("click", "#next-page").on("click", "#next-page", function(e) {
        e.preventDefault();
        const totalPages = Math.ceil(allData.length / rowsPerPage);
        if (currentPage < totalPages) render_table_page(currentPage + 1);
    });

    // ---- PRINT DIALOG ----
    $(document).off("click", ".application-link").on("click", ".application-link", function(e) {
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
                `/api/method/citizen_services.auditorium.page.auditorium_duplicate.auditorium_duplicate.download_duplicate_receipt?name=${appNo}`,
                "_blank"
            );              
            d.hide();
        });

        d.$wrapper.find("#print-hindi").on("click", function() {             
            frappe.msgprint("Printing in Hindi for: " + appNo);
            window.open(
                `/api/method/citizen_services.auditorium.page.auditorium_duplicate.auditorium_duplicate.download_Hindi_duplicate_receipt?name=${appNo}`,
                "_blank"
            );              
            d.hide();
        });
    });
};
