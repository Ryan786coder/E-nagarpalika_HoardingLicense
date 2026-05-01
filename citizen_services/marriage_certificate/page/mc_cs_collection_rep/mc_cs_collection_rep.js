frappe.pages['mc_cs_collection-rep'].on_page_show = function (wrapper) {
    $(wrapper).empty();
    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Collection Report',
        single_column: true
    });

    let currentPage = 1;
    let pageSize = 20; // records per page
    let totalPages = 1;
    let lastFilters = {};

    // Custom buttons
    setTimeout(() => {
        let $actions_area = $(wrapper).find('.page-head-content .page-actions .standard-actions');

        $actions_area.prepend(`
            <div class="custom-btn-group flex gap-2 mr-3">
                <button class="btn btn-primary btn-sm" id="cash-desk">💸 Cash Desk</button>
                <button class="btn btn-primary btn-sm" id="action-item">📝 Action Items</button>
                <button class="btn btn-primary btn-sm" id="new-registration">➕ New Registration</button>
            </div>
        `);

        $(wrapper).find('#action-item').on('click', function () {
            frappe.set_route("app", "mc-cs-action-item")
            window.location.reload();
        });

        $(wrapper).find('#cash-desk').on('click', function () {
            frappe.set_route("app", "cs-mc-cash-desk");
            window.location.reload();
        });

        $(wrapper).find('#new-registration').on('click', function () {
            frappe.set_route("app", "marriage-certificate-registration", "new-marriage-certificate");
        });
    }, 100);

    // Filters
    $(`<h4 class="form-section-heading"><b>${__('Search Criteria')}</b></h4>`).appendTo(page.body);

    const filters = [
        { fieldname: "user_id", label: __("User ID"), fieldtype: "Data" },
        { fieldname: "from_date", label: __("From Date"), fieldtype: "Date", reqd: true },
        { fieldname: "to_date", label: __("To Date"), fieldtype: "Date", reqd: true }
    ];

    const filter_group = $('<div class="form-row" style="margin-bottom: 20px;"></div>').appendTo(page.body);
    $(page.body).addClass("page-layout-main-section");

    filters.forEach((filter) => {
        const field_wrapper = $('<div class="form-group col-md-4"></div>').appendTo(filter_group);
        const field = frappe.ui.form.make_control({
            df: filter,
            parent: field_wrapper,
            render_input: true,
        });
        field.refresh();
        page[filter.fieldname] = field;
    });

    const button_wrapper = $('<div class="form-group col-md-12" style="text-align: right;"></div>').appendTo(filter_group);

    $(`<button class="btn btn-primary search-btn btn-md px-5" id="search_btn">${__('Search')}</button>`)
        .appendTo(button_wrapper)
        .on('click', function () {
            const from_date = page.from_date.get_value();
            const to_date = page.to_date.get_value();
            const user_id = page.user_id.get_value();

            if (!from_date || !to_date) {
                frappe.msgprint(__('Please fill all the required fields'));
                return;
            }
            if (from_date > to_date) {
                frappe.msgprint(__('From Date cannot be greater than To Date'));
                return;
            }

            // Save filters for pagination
            lastFilters = { from_date, to_date, user_id };

            currentPage = 1;
            loadTransactions();
        });

    // Load transactions with pagination
    function loadTransactions() {
        const { from_date, to_date, user_id } = lastFilters;

        frappe.call({
            method: "citizen_services.marriage_certificate.page.mc_cs_collection_rep.mc_cs_collection_rep.get_collection_transactions",
            args: {
                from_date,
                to_date,
                user: user_id,
                limit: pageSize,
                offset: (currentPage - 1) * pageSize
            },
            freeze: true,
            freeze_message: __("Fetching Transactions..."),
            callback: function (r) {
                if (r.message) {
                    const { records, total_count } = r.message;

                    filter_group.hide();
                    $(page.body).find('.form-section-heading').hide();

                    const data = processData(records);

                    totalPages = Math.ceil(total_count / pageSize);

                    populate_transaction_tables(data);
                    renderPagination();
                } else {
                    frappe.msgprint(__('No transactions found for the selected criteria.'));
                }
            }
        });
    }

    function renderPagination() {
        $(page.body).find(".pagination-wrapper").remove();

        if (totalPages <= 1) return;

        const paginationWrapper = $(`
            <div class="pagination-wrapper" style="text-align:center; margin:20px 0;">
                <button class="btn btn-sm btn-secondary prev-page" ${currentPage === 1 ? "disabled" : ""}>Prev</button>
                <span style="margin: 0 15px;">Page ${currentPage} of ${totalPages}</span>
                <button class="btn btn-sm btn-secondary next-page" ${currentPage === totalPages ? "disabled" : ""}>Next</button>
            </div>
        `).appendTo(page.body);

        paginationWrapper.find(".prev-page").on("click", () => {
            if (currentPage > 1) {
                currentPage--;
                loadTransactions();
            }
        });

        paginationWrapper.find(".next-page").on("click", () => {
            if (currentPage < totalPages) {
                currentPage++;
                loadTransactions();
            }
        });
    }

    function populate_transaction_tables(data) {
        $(page.body).find('.transaction-table').remove();

        function createTable(type, transactions) {
            const table_container = $(`<div class="transaction-table" style="margin-bottom: 50px;"></div>`).appendTo(page.body);
            const headerWrapper = $('<div class="transaction-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;"></div>').appendTo(table_container);

            $(`<h4 style="color:#164897; margin-bottom: 20px;" class="form-section-heading"><u>${__(type)} ${__('Transactions')}</u></h4>`)
                .appendTo(headerWrapper);

            const downloadButtonsWrapper = $('<div></div>').appendTo(headerWrapper);

            const downloadPdfButton = $(`
                <button class="btn btn-outline-primary btn-sm mr-2 export-pdf-btn">
                    <i class="fa fa-file-pdf-o text-danger"></i> Download PDF
                </button>
            `).appendTo(downloadButtonsWrapper);

            const downloadExcelButton = $(`
                <button class="btn btn-outline-primary btn-sm export-excel-btn">
                    <i class="fa fa-file-excel-o text-success"></i> Export to Excel
                </button>
            `).appendTo(downloadButtonsWrapper);

            const tableDiv = $('<div class="datatable-container"></div>').appendTo(table_container);

            const columns = [
                { id: 'name', name: __('Transaction ID'), editable: false, width: 220 },
                { id: 'transaction_date', name: __('Transaction Date'), editable: false, width: 180 },
                { id: 'payment_mode', name: __('Transaction Type'), editable: false, width: 180 },
                { id: 'application_id', name: __('Marriage Certificate ID'), editable: false, width: 180 },
                { id: 'bride_name', name: __('Bride Name'), editable: false, width: 180 },
                { id: 'groom_name', name: __('Groom Name'), editable: false, width: 180 },
                { id: 'bride_mobile_no', name: __('Bride Mobile No.'), editable: false, width: 180 },
                { id: 'groom_mobile_no', name: __('Groom Mobile No.'), editable: false, width: 180 },
                { id: 'total_amount', name: __('Amount'), editable: false, width: 180 },
            ];

            const dataTable = new frappe.DataTable(tableDiv[0], {
                columns: columns,
                data: transactions,
                layout: 'fixed',
                noDataMessage: __("No records found"),
                cellHeight: 40,
            });

            downloadExcelButton.on('click', function () {
                download_excel(transactions, type);
            });
            downloadPdfButton.on('click', function () {
                const { from_date, to_date, user_id } = lastFilters;
                generateReport(user_id, from_date, to_date, transactions, type);
            });
        }

        const cash_transactions = data.filter(transaction => transaction.payment_mode === 'Cash');
        const cheque_transactions = data.filter(transaction => transaction.payment_mode === 'Cheque');
        const pos_transactions = data.filter(transaction => transaction.payment_mode === 'POS');
        const upi_transactions = data.filter(transaction => transaction.payment_mode === 'UPI');

        if (cash_transactions.length > 0) createTable('Cash', cash_transactions);
        if (cheque_transactions.length > 0) createTable('Cheque', cheque_transactions);
        if (pos_transactions.length > 0) createTable('POS', pos_transactions);
        if (upi_transactions.length > 0) createTable('UPI', upi_transactions);
    }
    function download_excel(results, type) {
		let workbook = `<?xml version="1.0" encoding="UTF-8"?>
			<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
				  xmlns:o="urn:schemas-microsoft-com:office:office"
				  xmlns:x="urn:schemas-microsoft-com:office:excel"
				  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
		  	<Worksheet ss:Name="Transactions">
			<Table>
			  <Row>
				<Cell><Data ss:Type="String">Transaction ID</Data></Cell>
				<Cell><Data ss:Type="String">Transaction Date</Data></Cell>
				<Cell><Data ss:Type="String">Application No.</Data></Cell>
				<Cell><Data ss:Type="String">Bride Name</Data></Cell>
				<Cell><Data ss:Type="String">Groom Name</Data></Cell>
				<Cell><Data ss:Type="String">Bride Mobile No.</Data></Cell>
				<Cell><Data ss:Type="String">Groom Mobile No.</Data></Cell>
				<Cell><Data ss:Type="String">Total Amount</Data></Cell>`;

		if (type === 'Cheque') {
			workbook += `
				<Cell><Data ss:Type="String">Cheque Date</Data></Cell>
				<Cell><Data ss:Type="String">Cheque Number</Data></Cell>
				<Cell><Data ss:Type="String">Cheque Drawer Name</Data></Cell>
				<Cell><Data ss:Type="String">Cheque Bank Name</Data></Cell>`;
		}

		if (type === 'POS') {
			workbook += `
				<Cell><Data ss:Type="String">POS Reference Number</Data></Cell>
				<Cell><Data ss:Type="String">EDC Bank Name</Data></Cell>
				<Cell><Data ss:Type="String">Bank Card Name</Data></Cell>
				<Cell><Data ss:Type="String">Card Last Four Digits</Data></Cell>`;
		}

		if (type === 'UPI') {
			workbook += `
				<Cell><Data ss:Type="String">Epay Transaction Number</Data></Cell>
				<Cell><Data ss:Type="String">Epay Bank Name</Data></Cell>
				<Cell><Data ss:Type="String">Epay Bank Date</Data></Cell>
				<Cell><Data ss:Type="String">Organization Name</Data></Cell>
				<Cell><Data ss:Type="String">ENP Payment Gateway</Data></Cell>
				<Cell><Data ss:Type="String">Epay Mobile Number</Data></Cell>`;
		}

		workbook += `
			<Cell><Data ss:Type="String">Remarks</Data></Cell>
			</Row>`;

		results.forEach(transaction => {
			if (transaction.payment_mode === type) {

				workbook += `
				<Row>
				  <Cell><Data ss:Type="String">${transaction.name || ''}</Data></Cell>
				  <Cell><Data ss:Type="String">${transaction.transaction_date ? frappe.format(transaction.transaction_date, { fieldtype: 'Date' }) : ''}</Data></Cell>
				  <Cell><Data ss:Type="String">${transaction.application_id || ''}</Data></Cell>
				  <Cell><Data ss:Type="String">${transaction.bride_name || ''}</Data></Cell>
				  <Cell><Data ss:Type="String">${transaction.groom_name || ''}</Data></Cell>
				  <Cell><Data ss:Type="String">${transaction.bride_mobile_no || 0}</Data></Cell>
				  <Cell><Data ss:Type="Number">${transaction.groom_mobile_no || 0}</Data></Cell>
				  <Cell><Data ss:Type="Number">${transaction.total_amount || 0}</Data></Cell>`

				if (type === 'Cheque') {
					workbook += `
					<Cell><Data ss:Type="String">${transaction.cheque_date || ''}</Data></Cell>
					<Cell><Data ss:Type="String">${transaction.cheque_number || ''}</Data></Cell>
					<Cell><Data ss:Type="String">${transaction.cheque_drawer_name || ''}</Data></Cell>
					<Cell><Data ss:Type="String">${transaction.cheque_bank_name || ''}</Data></Cell>`
				}

				if (type === 'POS') {
					workbook += `
					<Cell><Data ss:Type="String">${transaction.pos_reference_number || ''}</Data></Cell>
					<Cell><Data ss:Type="String">${transaction.edc_bank_name || ''}</Data></Cell>
					<Cell><Data ss:Type="String">${transaction.bank_card_name || ''}</Data></Cell>
					<Cell><Data ss:Type="String">${transaction.card_last_four_digits || ''}</Data></Cell>`
				}

				if (type === 'UPI') {
					workbook += `
					<Cell><Data ss:Type="String">${transaction.epay_transaction_number || ''}</Data></Cell>
					<Cell><Data ss:Type="String">${transaction.epay_bank_name || ''}</Data></Cell>
					<Cell><Data ss:Type="String">${transaction.epay_bank_date || ''}</Data></Cell>
					<Cell><Data ss:Type="String">${transaction.organization_name || ''}</Data></Cell>
					<Cell><Data ss:Type="String">${transaction.enp_payment_gateway || ''}</Data></Cell>
					<Cell><Data ss:Type="String">${transaction.epay_mobile_number || ''}</Data></Cell>`
				}

				workbook += `
				  <Cell><Data ss:Type="String">${transaction.remarks || ''}</Data></Cell>
				</Row>`;
			}
		});

		workbook += `
			</Table>
		  </Worksheet>
		</Workbook>`;

		const blob = new Blob([workbook], { type: 'application/vnd.ms-excel' });
		const link = document.createElement('a');
		link.href = URL.createObjectURL(blob);
		link.download = type + '_Collection_Report.xls';
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
	}

	function generateReport(user_id, from_date, to_date, transactions, type) {
		frappe.dom.freeze(__("Generating PDF, please wait..."));

		const url = frappe.urllib.get_full_url("/api/method/citizen_services.marriage_certificate.page.mc_cs_collection_rep.mc_cs_collection_rep.download_pdf_files");
		fetch(url, {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				'X-Frappe-CSRF-Token': frappe.csrf_token
			},
			body: JSON.stringify({
				user_id: user_id,
				from_date: from_date,
				to_date: to_date,
				transactions: transactions,
				type: type
			})
		})
			.then(response => response.blob())
			.then(blob => {
				const file_name = `${type}_Collection_Report.pdf`;
				const link = document.createElement('a');
				link.href = window.URL.createObjectURL(blob);
				link.download = file_name;
				link.click();
			})
			.catch(error => {
				console.error("Error generating PDF:", error);
			})
			.finally(() => {
				frappe.dom.unfreeze();
			});
	}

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

function processData(data) {
    return data.map(item => {
        return {
            name: item.name,
            transaction_date: item.creation.split(" ")[0],
            payment_mode: item.payment_mode,
            application_id: item.application_id,
            bride_name: (item.bride_first_name || "") + " " + (item.bride_last_name || ""),
            groom_name: (item.groom_first_name || "") + " " + (item.groom_last_name || ""),
            bride_mobile_no: item.bride_mobile_no,
            groom_mobile_no: item.groom_mobile_no,
            total_amount: item.total_amount,
			cheque_date: item.cheque_date,
			cheque_number: item.cheque_number,
			cheque_drawer_name: item.cheque_drawer_name,
			cheque_bank_name: item.cheque_bank_name,
			pos_reference_number: item.pos_reference_number,
			edc_bank_name: item.edc_bank_name,
			bank_card_name: item.bank_card_name,
			card_last_four_digits: item.card_last_four_digits,
			epay_transaction_number: item.epay_transaction_number,
			epay_bank_name: item.epay_bank_name,
			epay_bank_date: item.epay_bank_date,
			organization_name: item.organization_name,
			enp_payment_gateway: item.enp_payment_gateway,
			epay_mobile_number: item.epay_mobile_number,
			remarks: item.remarks
        };
    });
}




