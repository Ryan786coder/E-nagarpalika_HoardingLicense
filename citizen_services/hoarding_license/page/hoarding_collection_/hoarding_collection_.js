frappe.pages['hoarding-collection-'].on_page_show = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Collection Report',
		single_column: true
	});

	page.current_page = 1;
	page.page_size = 50;
	page.total_results = 0;

	page.clear_actions();
	page.clear_menu();
	page.clear_custom_actions();
	$(page.body).addClass("page-layout-main-section");

	$(`<h4 class="cr-mis-form-section-heading"></h4>`).appendTo(page.body);

	const search_filters = [
		{
			fieldname: "ulb",
			label: "ULB",
			fieldtype: "Link",
			options: "ULB",
			placeholder: "ULB(auto fill per user authorization)",
			reqd:true
		  },
		  { fieldname: "category", 
			label: __("Category"), 
			fieldtype: "Select", 
			options: ['Hoarding Company','Hoarding License Registration'],
			placeholder: __("Select"), 
			reqd: true 
		  },
		  {
			fieldname: 'from_date',
			label: __('From Date'),
			fieldtype: 'Date',
			placeholder: "Select from date",
			reqd:true
		},
		{
			fieldname: 'to_date',
			label: __('To Date'),
			fieldtype: 'Date',
			placeholder: "Select to date",
			reqd:true
		},
		{
			fieldname: "user_id",
			label: "Collected By",
			fieldtype: "Link",
			options: "User",
			placeholder: "User ID",
			reqd: false,
		},
	];

	const filter_group = $('<div class="row"></div>').appendTo(page.body);
	search_filters.forEach(filter => {
		const field_wrapper = $('<div class="col-md-3"></div>').appendTo(filter_group);
		const field = frappe.ui.form.make_control({
			df: {
				...filter
			},
			parent: field_wrapper,
			render_input: true
		});
		field.refresh();
		page[filter.fieldname] = field;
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
	});

	const button_group = $(`
		<div class="form-group row">
			<div class="col-sm-12 text-right">
				<button class="btn btn-outline-danger border border-danger clear-btn btn-md px-5 mr-2" id="cr_mis_clear_btn">${__('Clear')}</button>
				<button class="btn btn-primary search-btn btn-md px-5" id="cr_mis_search_btn">${__('Search')}</button>
			</div>
		</div>
	`).appendTo(page.body);

	$('#cr_mis_search_btn').on('click', function () {
		if (!validate_filters(page)) return;
		page.current_page = 1;
		search_consumer(gather_filters(page), page);
	});

	$('#cr_mis_clear_btn').on('click', function() {
        // Clear all search filters
        search_filters.forEach(filter => {
            page[filter.fieldname].set_value('');
        });
		$(page.body).find('.total-amount-fields').remove();
		$(page.body).find('.transaction-table').remove();
    });    

	function validate_filters(page) {
		const from_date = page.from_date.get_value();
		const to_date = page.to_date.get_value();
		if (from_date > to_date) {
			frappe.msgprint(__('From Date cannot be greater than To Date'));
			return false;
		}
		return true;
	}

	function gather_filters(page) {
		const filters = {};
		search_filters.forEach(filter => {
			if (page[filter.fieldname].get_value()){
				filters[filter.fieldname] = page[filter.fieldname].get_value();
			}
		});
		return filters;
	}

	function search_consumer(filters, page) {
		const category_value = page.category.get_value();
		if (!category_value) {
			frappe.msgprint({
				title: __('Warning'),
				indicator: 'orange',
				message: __('Please select a Category before searching.')
			});
			return;  
		}
		page.body.find('.result-container').remove();
		page.body.find('.pagination-container').remove();
		page.body.find('#downloadPdfBtnGroup').remove();
		page.body.find('.cr-mis-form-section-heading').remove();

		frappe.call({
			method: 'citizen_services.hoarding_license.page.hoarding_collection_.hoarding_collection_.get_transactions',
			args: { ...filters, page: page.current_page, page_size: page.page_size },
			freeze: true,
			freeze_message: __("Searching..."),
			callback: function (r) {
				if (r.message && r.message.results) {
					page.total_results = r.message.total_results;

					display_total_table(r.message.results, r.message.total_by_mode);
					populate_transaction_tables(r.message.results, r.message.total_by_mode,category_value);
				} else {
					display_no_results_message(page);
				}
			}
		});

	}

	function display_total_table(data, total) {
		$(page.body).find('.total-amount-fields').remove();

		const totalFields = $(`
			<div class="total-amount-fields" style="margin-bottom: 30px;">
				<h4 style="color:#164897; margin-bottom: 20px;" class="form-section-heading"><u>${__('Total Collection')}</u></h4>
				<div class="form-row">
					<div class="form-group col-md-3">
						<label>${__('Cash Total')}</label>
						<input type="text" class="form-control" readonly value="${total['Cash']['amount'].toFixed(2) || 0}">
					</div>
					<div class="form-group col-md-3">
						<label>${__('Cheque Total')}</label>
						<input type="text" class="form-control" readonly value="${total['Cheque']['amount'].toFixed(2) || 0}">
					</div>
					<div class="form-group col-md-3">
						<label>${__('POS Collection')}</label>
						<input type="text" class="form-control" readonly value="${total['POS']['amount'].toFixed(2) || 0}">
					</div>
					<div class="form-group col-md-3">
						<label>${__('NetBanking Collection')}</label>
						<input type="text" class="form-control" readonly value="${total['NetBanking']['amount'].toFixed(2) || 0}">
					</div>
	
				</div>
			</div>
		`).appendTo(page.body);
	}


	function populate_transaction_tables(data, amount_total_by_mode,category_value) {
		$(page.body).find('.transaction-table').remove();

		let totalTransactionSum = {
			Cash: 0,
			Cheque: 0,
			POS: 0,
			UPI: 0
		};
	
		function createTable(type, transactions) {
			const table_container = $(`<div class="transaction-table" style="margin-bottom: 50px;"></div>`).appendTo(page.body);
			const headerWrapper = $('<div class="transaction-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;"></div>').appendTo(table_container);

			$(`<h4 style="color:#164897; margin-bottom: 20px;" class="form-section-heading">
				<u>${__(type)} ${__('Transactions')}</u>
			</h4>`).appendTo(headerWrapper);

			const downloadButtonsWrapper = $('<div></div>').appendTo(headerWrapper);

			const downloadExcelButton = $(`<button class="btn btn-sm btn-primary" style="margin-right: 10px;"><i class="fa fa-file-excel-o" aria-hidden="true"></i> ${__('Excel')}</button>`).appendTo(downloadButtonsWrapper);
			const downloadPdfButton = $(`<button class="btn btn-sm btn-primary"><i class="fa fa-file-pdf-o" aria-hidden="true"></i> ${__('PDF')}</button>`).appendTo(downloadButtonsWrapper);

			const tableDiv = $('<div class="datatable-container"></div>').appendTo(table_container);

			const columns = [
				{ id: 'ulb', name: `<b>${__('ULB Code')}</b>`, align: 'center', width: 100, editable: false },
				{ id: 'ulb_name', name: `<b>${__('ULB Name')}</b>`, align: 'center', width: 200, editable: false },
				{ id: 'name', name: `<b>${__('Receipt No.')}</b>`, align: 'center', width: 200, editable: false },
				{ id: 'creation', name: `<b>${__('Receipt Date')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'application_no', name: `<b>${__('Application No.')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'registration_number', name: `<b>${__('Registration No.')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'consumer_name', name: `<b>${__('Consumer Name')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'mobile_number', name: `<b>${__('Mobile Number')}</b>`, align: 'center', width: 100, editable: false },
				{
					id: 'tax_amount',
					name: `<b>${__('Collected Amount')}</b>`,
					format: val => frappe.format(val, { fieldtype: 'Currency' }) || '',
					align: 'right',
					editable: false,
					width: 150
				},
				//{ id: 'mode_of_collection', name: `<b>${__('Mode of Collection')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'collection_type', name: `<b>${__("Collection Type")}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'payment_status', name: `<b>${__("Payment Status")}</b>`, align: 'center', width: 200, editable: false },
				{ id: 'creation', name: `<b>${__('Collection Date')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'owner', name: `<b>${__('Collected By')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'remarks', name: `<b>${__('Remarks')}</b>`, align: 'center', width: 300, editable: false }
			];
		

			const upi_columns = [
				{ id: 'ulb', name: `<b>${__('ULB Code')}</b>`, align: 'center', width: 100, editable: false },
				{ id: 'ulb_name', name: `<b>${__('ULB Name')}</b>`, align: 'center', width: 200, editable: false },
				{ id: 'name', name: `<b>${__('Receipt No.')}</b>`, align: 'center', width: 200, editable: false },
				{ id: 'creation', name: `<b>${__('Receipt Date')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'application_no', name: `<b>${__('Application No.')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'registration_number', name: `<b>${__('Registration No.')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'consumer_name', name: `<b>${__('Consumer Name')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'mobile_number', name: `<b>${__('Mobile Number')}</b>`, align: 'center', width: 100, editable: false },
				{
					id: 'tax_amount',
					name: `<b>${__('Collected Amount')}</b>`,
					format: val => frappe.format(val, { fieldtype: 'Currency' }) || '',
					align: 'right',
					editable: false,
					width: 150
				},
				//{ id: 'mode_of_collection', name: `<b>${__('Mode of Collection')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'collection_type', name: `<b>${__("Collection Type")}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'payment_status', name: `<b>${__("Payment Status")}</b>`, align: 'center', width: 200, editable: false },
				{ id: 'creation', name: `<b>${__('Collection Date')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'owner', name: `<b>${__('Collected By')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'remarks', name: `<b>${__('Remarks')}</b>`, align: 'center', width: 300, editable: false }
			];
		

			const cheque_columns = [
				{ id: 'ulb', name: `<b>${__('ULB Code')}</b>`, align: 'center', width: 100, editable: false },
				{ id: 'ulb_name', name: `<b>${__('ULB Name')}</b>`, align: 'center', width: 200, editable: false },
				{ id: 'name', name: `<b>${__('Receipt No.')}</b>`, align: 'center', width: 200, editable: false },
				{ id: 'creation', name: `<b>${__('Receipt Date')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'application_no', name: `<b>${__('Application No.')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'registration_number', name: `<b>${__('Registration No.')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'consumer_name', name: `<b>${__('Consumer Name')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'mobile_number', name: `<b>${__('Mobile Number')}</b>`, align: 'center', width: 100, editable: false },
				{
					id: 'tax_amount',
					name: `<b>${__('Collected Amount')}</b>`,
					format: val => frappe.format(val, { fieldtype: 'Currency' }) || '',
					align: 'right',
					editable: false,
					width: 150
				},
				//{ id: 'mode_of_collection', name: `<b>${__('Mode of Collection')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'collection_type', name: `<b>${__("Collection Type")}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'payment_status', name: `<b>${__("Payment Status")}</b>`, align: 'center', width: 200, editable: false },
				{ id: 'creation', name: `<b>${__('Collection Date')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'owner', name: `<b>${__('Collected By')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'remarks', name: `<b>${__('Remarks')}</b>`, align: 'center', width: 300, editable: false }
			];
		


			const pos_columns = [
				{ id: 'ulb', name: `<b>${__('ULB Code')}</b>`, align: 'center', width: 100, editable: false },
				{ id: 'ulb_name', name: `<b>${__('ULB Name')}</b>`, align: 'center', width: 200, editable: false },
				{ id: 'name', name: `<b>${__('Receipt No.')}</b>`, align: 'center', width: 200, editable: false },
				{ id: 'creation', name: `<b>${__('Receipt Date')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'application_no', name: `<b>${__('Application No.')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'registration_number', name: `<b>${__('Registration No.')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'consumer_name', name: `<b>${__('Consumer Name')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'mobile_number', name: `<b>${__('Mobile Number')}</b>`, align: 'center', width: 100, editable: false },
				{
					id: 'tax_amount',
					name: `<b>${__('Collected Amount')}</b>`,
					format: val => frappe.format(val, { fieldtype: 'Currency' }) || '',
					align: 'right',
					editable: false,
					width: 150
				},
				//{ id: 'mode_of_collection', name: `<b>${__('Mode of Collection')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'collection_type', name: `<b>${__("Collection Type")}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'payment_status', name: `<b>${__("Payment Status")}</b>`, align: 'center', width: 200, editable: false },
				{ id: 'creation', name: `<b>${__('Collection Date')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'owner', name: `<b>${__('Collected By')}</b>`, align: 'center', width: 150, editable: false },
				{ id: 'remarks', name: `<b>${__('Remarks')}</b>`, align: 'center', width: 300, editable: false }
			];
			
			
			

			transactions = transactions.map(transaction => ({
				...transaction,
				transaction_date: frappe.format(transaction.posting_date, { fieldtype: 'Date' }) || '',
				transaction_time: frappe.format(transaction.creation, { fieldtype: 'Time' }) || '',
				day_closure_date: frappe.format(transaction.day_closure_date, { fieldtype: 'Date' }) || ''
			}));

			let selectedColumns;
				if (type === 'Cash') {
					selectedColumns = columns;
				} else if (type === 'NetBanking') {
					selectedColumns = upi_columns;
				} else if (type === 'Cheque') {
					selectedColumns = cheque_columns;
				}else if (type === 'POS') {
					selectedColumns = pos_columns;
				} else {
					selectedColumns = columns;
				}

			const dataTable = new frappe.DataTable(tableDiv[0], {
				columns : selectedColumns,
				// data : data?.transactions || [],
				data: transactions,
				layout: 'fixed',
				noDataMessage: __("No records found"),
				cellHeight: 40,
			});
			const currentTransactionSum = transactions.reduce((acc, transaction) => acc + (transaction.amount || 0), 0);
			totalTransactionSum[type] += currentTransactionSum;

			downloadExcelButton.on('click', function () {
				download_excel(transactions, type, amount_total_by_mode,category_value);
			});

			downloadPdfButton.on('click', function () {
				const from_date = page.from_date.get_value();
				const to_date = page.to_date.get_value();
				const ulb = page.ulb.get_value();
				user_id = page.user_id.get_value();
	
				const nonZeroTransactions = transactions.filter(transaction => 
					(transaction.amount > 0)
				);
	
				if (nonZeroTransactions.length === 0) {
					alert("No transactions to display in the PDF report.");
					return;
				}
	
				generateReport(user_id, from_date, to_date, nonZeroTransactions, type, totalTransactionSum[type], ulb, amount_total_by_mode,category_value);
			});
		}
		const cash_transactions = data.filter(transaction => transaction.payment_mode === 'Cash');
		const cheque_transactions = data.filter(transaction => transaction.payment_mode === 'Cheque');
		const pos_transactions = data.filter(transaction => transaction.payment_mode === 'POS');
		const upi_transactions =data.filter(transaction => transaction.payment_mode === 'NetBanking');
		
		if (cash_transactions.length > 0) createTable('Cash', cash_transactions);
		if (cheque_transactions.length > 0) createTable('Cheque', cheque_transactions);
		if (pos_transactions.length > 0) createTable('POS', pos_transactions);
		if (upi_transactions.length > 0) createTable('NetBanking', upi_transactions);
	
	}

	function download_excel(results, type, amount_total_by_mode,category_value) {

		if (category_value=="Hoarding Company") {
			category = "Hoarding Charges";
		}else{
			category = "Hoarding Company Charges";
		}
		
		const typeMapping = {
			'Cash': 'Cash',
			'Cheque': 'Cheque',
			'POS': 'POS',
			'NetBanking': 'NetBanking'
		};

		// Get the collection_type code for the selected type
		const collectionTypeCode = typeMapping[type];

		let workbook = `<?xml version="1.0" encoding="UTF-8"?>
		<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
				  xmlns:o="urn:schemas-microsoft-com:office:office"
				  xmlns:x="urn:schemas-microsoft-com:office:excel"
				  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
		  <Worksheet ss:Name="Transactions">
			<Table>
			  <Row>
				<Cell><Data ss:Type="String">ULB Code</Data></Cell>
				<Cell><Data ss:Type="String">ULB Name</Data></Cell>
				<Cell><Data ss:Type="String">Receipt No.</Data></Cell>
				<Cell><Data ss:Type="String">Receipt Date</Data></Cell>
				<Cell><Data ss:Type="String">Application No.</Data></Cell>
				<Cell><Data ss:Type="String">Registration No.</Data></Cell>
				<Cell><Data ss:Type="String">Consumer Name</Data></Cell>
				<Cell><Data ss:Type="String">Mobile Number</Data></Cell>
				<Cell><Data ss:Type="String">Total Payable</Data></Cell>
				<Cell><Data ss:Type="String">Collection Type</Data></Cell>
				<Cell><Data ss:Type="String">Payment Status</Data></Cell>
				<Cell><Data ss:Type="String">Collection Date</Data></Cell>
				<Cell><Data ss:Type="String">Collected By</Data></Cell>
				<Cell><Data ss:Type="String">Remarks</Data></Cell>`;
				
	

		
		
		workbook += `
				
			  </Row>`;

		results.forEach(transaction => {
			if (transaction.payment_mode === collectionTypeCode) {
				
				workbook += `
				<Row>
				  <Cell><Data ss:Type="String">${transaction.ulb || ''}</Data></Cell>
				  <Cell><Data ss:Type="String">${transaction.ulb_name || ''}</Data></Cell>
				  <Cell><Data ss:Type="String">${transaction.name || ''}</Data></Cell>
				  <Cell><Data ss:Type="String">${transaction.creation || ''}</Data></Cell>
				  <Cell><Data ss:Type="String">${transaction.application_no || ''}</Data></Cell>
				  <Cell><Data ss:Type="String">${transaction.registration_number || ''}</Data></Cell>
				  <Cell><Data ss:Type="String">${transaction.consumer_name || ''}</Data></Cell>
				  <Cell><Data ss:Type="Number">${transaction.mobile_number || ''}</Data></Cell>
				  <Cell><Data ss:Type="Number">${transaction.tax_amount || ''}</Data></Cell>
				  <Cell><Data ss:Type="String">${transaction.collection_type || ''}</Data></Cell>
				  <Cell><Data ss:Type="String">${transaction.payment_status || ''}</Data></Cell>
				  <Cell><Data ss:Type="String">${transaction.creation || ''}</Data></Cell>
				  <Cell><Data ss:Type="String">${transaction.owner || ''}</Data></Cell>
				  <Cell><Data ss:Type="String">${transaction.remarks || ''}</Data></Cell>`;
	
				
				workbook += `
				</Row>`;
			}
			
		});
		
	
		workbook += 
			`</Table>
		  </Worksheet>
		</Workbook>`;

		const blob = new Blob([workbook], { type: 'application/vnd.ms-excel' });
		const link = document.createElement('a');
		link.href = URL.createObjectURL(blob);
		link.download = type + '_' + category + '_Collection_Report.xls';
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
	}

	function generateReport(user_id, from_date, to_date, transactions, type, total_sum, ulb, amount_total_by_mode,category_value) {
		frappe.dom.freeze(__("Generating PDF, please wait..."));

		if (category_value=="Hoarding Company") {
			is_non_company = 0;
		}else{
			is_non_company = 1;
		}

		const url =  frappe.urllib.get_full_url("/api/method/citizen_services.hoarding_license.page.hoarding_collection_.hoarding_collection_.download_pdf_files");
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
				total_sum:total_sum,
				type: type,
				ulb: ulb,
				amount_total_by_mode: amount_total_by_mode,
				is_non_company: is_non_company
				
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
				// Remove the freeze message
				frappe.dom.unfreeze();
			});
	}

	

	function display_no_results_message(page) {
		const result_container = $('<div class="result-container"></div>').appendTo(page.body);
		result_container.append(`<p class="text-center">${__('No results found for the given filters.')}</p>`);
	}


	function downloadFile(filters, for_download) {
		const api_url = '/api/method/citizen_services.hoarding_license.page.hoarding_collection_.hoarding_collection_.get_transactions';
		const data = { ...filters };

		if (for_download === 'excel') {
			data.for_excel = true;
		} else if (for_download === 'pdf') {
			data.for_pdf = true;
		}
		const queryString = new URLSearchParams(data).toString();
		window.open(api_url + "?" + queryString, "_blank");
	}

}