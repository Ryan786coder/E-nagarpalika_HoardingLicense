frappe.pages['septic-tank-&-sc-mis'].on_page_show = function(wrapper) {
    $(wrapper).empty();

    const page = frappe.ui.make_app_page({
        parent: wrapper,
        title: __('MIS Collection Report'),
        single_column: true
    });

    $(page.body).addClass("page-layout-main-section");

    $(`<h4 class="form-section-heading"><b>${__('Search Criteria')}</b></h4>`).appendTo(page.body);

    const filters = [
        {
            fieldname: "user_id",
            label: __("User ID"),
            fieldtype: "Data",
            reqd: false,
            default: frappe.session.user
        },
        {
            fieldname: "from_date",
            label: __("From Date"),
            fieldtype: "Date",
            reqd: true
        },
        {
            fieldname: "to_date",
            label: __("To Date"),
            fieldtype: "Date",
            reqd: true
        },
        {
            fieldname: "service_name",
            label: __("Service Name"),
            fieldtype: "Data",
            reqd: false,
            default: "Septic Sewerage Application"
        }
    ];

    const filter_group = $('<div class="row" style="margin-bottom: 20px;"></div>').appendTo(page.body);
    filters.forEach(filter => {
        const wrapper = $('<div class="col-md-4"></div>').appendTo(filter_group);
        const field = frappe.ui.form.make_control({
            df: filter,
            parent: wrapper,
            render_input: true
        });
        field.refresh();
        page[filter.fieldname] = field;

        if (filter.fieldname === "user_id") {
            field.set_value(frappe.session.user);
            field.df.read_only = 1;  
            field.refresh();
        }

        if (filter.fieldname === "service_name") {
            field.set_value("Septic Sewerage Application");
            field.df.read_only = 1;  
            field.refresh();
        }
    });

    // Search Button
    const button_row = $('<div class="row"></div>').appendTo(page.body);
    const btn_wrapper = $('<div class="col-md-12 text-right"></div>').appendTo(button_row);
    const search_btn = $(`<button class="btn btn-primary">${__('Search')}</button>`).appendTo(btn_wrapper);

    const results_container = $('<div class="results-section mt-4"></div>').appendTo(page.body);

    search_btn.on('click', function () {
        const from_date = page.from_date.get_value();
        const to_date = page.to_date.get_value();

        if (!from_date || !to_date) {
            frappe.msgprint(__('From Date and To Date are required.'));
            return;
        }

        if (from_date > to_date) {
            frappe.msgprint(__('From Date cannot be greater than To Date'));
            return;
        }

        frappe.call({
            method: 'citizen_services.sewerage_cleaning.page.septic_tank_&_sc_mis.septic_tank_&_sc_mis.get_payment_details',
            args: {
                user_id: page.user_id.get_value(),
                from_date,
                to_date,
                service_name: page.service_name.get_value()
            },
            freeze: true,
            freeze_message: __('Fetching data...'),
            callback: function (r) {
                results_container.empty(); 
                if (r.message && r.message.length) {
                    render_table(r.message, results_container);
                } else {
                    frappe.msgprint(__('No records found.'));
                }
            }
        });
    });

    
    $("<style>")
        .prop("type", "text/css")
        .html(`
            /* Sky blue header */
            .custom-table thead {
                background-color: #cce5ff !important;
                color: #000 !important;
                text-align: center;
            }

            /* Section heading with underline */
            .transaction-heading {
                font-weight: bold;
                font-size: 16px;
                margin-top: 0px;
                margin-bottom: -10px;
                border-bottom: 2px solid #007bff;
                display: inline-block;
                padding-bottom: 3px;
                text-align: center;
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
    
    // Render Table
    function render_table(data, container) {
        const table_container = $('<div class="transaction-tables" style="margin-top: 10px;"></div>').appendTo(container);

        const payment_modes = ["Cash", "Cheque", "POS", "UPI"];

        payment_modes.forEach(mode => {
            const filtered = data.filter(row => row.transaction_type === mode);

            if (filtered.length) {
                let heading = `${mode} Transaction`;

                const header_row = $(`
                    <div class="d-flex justify-content-between align-items-center mb-2">
                        <div class="transaction-heading">${heading}</div>
                        <div class="export-btns">
                            <button class="btn btn-outline-primary btn-sm mr-2 export-pdf-btn">
                                <i class="fa fa-file-pdf-o text-danger"></i> Download PDF
                            </button>
                            <button class="btn btn-outline-primary btn-sm export-excel-btn">
                                <i class="fa fa-file-excel-o text-success"></i> Export to Excel
                            </button>
                        </div>
                    </div>
                `).appendTo(table_container);

                const section = $('<div class="payment-section mb-5"></div>').appendTo(table_container);
                const table_div = $('<div class="transaction-table mb-2"></div>').appendTo(section);
                const pagination_div = $('<div class="pagination-controls text-center mt-2"></div>').appendTo(section);

                // Pdf Button handlers
                header_row.find(".export-pdf-btn").on("click", () => {
                    const args = {
                        user_id: page.user_id.get_value(),
                        from_date: page.from_date.get_value(),
                        to_date: page.to_date.get_value(),
                        service_name: page.service_name.get_value(),
                        transaction_type: mode
                    };

                    const url = `/api/method/citizen_services.sewerage_cleaning.page.septic_tank_&_sc_mis.septic_tank_&_sc_mis.download_payment_pdf?${$.param(args)}`;

                    window.open(url, "_blank");
                });

                // Excel Button handlers
                header_row.find(".export-excel-btn").on("click", () => {
                    const args = {
                        user_id: page.user_id.get_value(),
                        from_date: page.from_date.get_value(),
                        to_date: page.to_date.get_value(),
                        service_name: page.service_name.get_value(),
                        transaction_type: mode
                    };

                    const url = `/api/method/citizen_services.sewerage_cleaning.page.septic_tank_&_sc_mis.septic_tank_&_sc_mis.download_payment_excel?${$.param(args)}`;

                    window.open(url, "_blank");
                });


                const columnConfig = {
                    "Cash": [
                        { id: 'sr', name: __('S.No.') },
                        { id: 'applicant_name', name: __('Applicant Name') },
                        { id: 'transaction_id', name: __('Transaction ID') },
                        { id: 'transaction_date', name: __('Transaction Date') },
                        { id: 'application_no', name: __('Application No.') },
                        { id: 'mobile', name: __('Mobile No.') },
                        { id: 'amount', name: __('Amount') }
                    ],
                    "Cheque": [
                        { id: 'sr', name: __('S.No.') },
                        { id: 'application_no', name: __('Application No.') },
                        { id: 'transaction_date', name: __('Transaction Date') },
                        { id: 'cheque_number', name: __('Cheque Number') },
                        { id: 'cheque_drawer_name', name: __('Cheque Drawer Name') },
                        { id: 'cheque_bank_name', name: __('Cheque Bank Name') },
                        { id: 'mobile', name: __('Mobile No.') },
                        { id: 'amount', name: __('Amount') }
                    ],
                    "POS": [
                        { id: 'sr', name: __('S.No.') },
                        { id: 'application_no', name: __('Application No.') },
                        { id: 'transaction_date', name: __('Transaction Date') },
                        { id: 'pos_reference_number', name: __('POS Reference Number') },
                        { id: 'edc_bank_name', name: __('EDC Bank Name') },
                        { id: 'card_last_four_digits', name: __('Card Last Four Digits') },
                        { id: 'applicant_name', name: __('Applicant Name') },
                        { id: 'mobile', name: __('Mobile No.') },
                        { id: 'amount', name: __('Amount') }
                    ],
                    "UPI": [
                        { id: 'sr', name: __('S.No.') },
                        { id: 'application_no', name: __('Application No.') },
                        { id: 'transaction_date', name: __('Transaction Date') },
                        { id: 'epay_transaction_number', name: __('Epay Transaction Number') },
                        { id: 'epay_bank_name', name: __('Epay Bank Name') },
                        { id: 'enp_payment_gateway', name: __('ENP Payment Gateway') },
                        { id: 'epay_mobile_number', name: __('Epay Mobile Number') },
                        { id: 'amount', name: __('Amount') }
                    ]
                };

                const columns = columnConfig[mode]; 

                const formatted = filtered.map((row, i) => {
                    let obj = { sr: i + 1 };
                    columns.forEach(col => {
                        if (col.id !== "sr") {
                            obj[col.id] = row[col.id] || "";
                        }
                    });
                    return obj;
                });

                let currentPage = 1;
                const pageSize = 5;
                const totalPages = Math.ceil(formatted.length / pageSize);

                function renderPage(pageNo) {
                    const start = (pageNo - 1) * pageSize;
                    const end = start + pageSize;
                    const paginatedData = formatted.slice(start, end);

                    let table_html = `
                        <table class="table table-bordered custom-table">
                            <thead>
                                <tr>
                                    ${columns.map(col => `<th>${col.name}</th>`).join('')}
                                </tr>
                            </thead>
                            <tbody>
                                ${paginatedData.map(row => `
                                    <tr>
                                        ${columns.map(col => `<td>${row[col.id]}</td>`).join('')}
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    `;

                    table_div.html(table_html);

                    // Pagination controls
                    pagination_div.empty();
                    $(`<button class="btn btn-sm btn-secondary mr-2">Previous</button>`)
                        .prop("disabled", pageNo === 1)
                        .appendTo(pagination_div)
                        .on("click", () => {
                            if (currentPage > 1) {
                                currentPage--;
                                renderPage(currentPage);
                            }
                        });

                    $(`<span> Page ${pageNo} of ${totalPages} </span>`).appendTo(pagination_div);

                    $(`<button class="btn btn-sm btn-secondary ml-2">Next</button>`)
                        .prop("disabled", pageNo === totalPages)
                        .appendTo(pagination_div)
                        .on("click", () => {
                            if (currentPage < totalPages) {
                                currentPage++;
                                renderPage(currentPage);
                            }
                        });
                }

                renderPage(currentPage);
            }
        });
    }

};
