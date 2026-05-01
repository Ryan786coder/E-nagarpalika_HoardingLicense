frappe.pages['marriage-duplicate-r'].on_page_show = function (wrapper) {
    $(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Marriage Duplicate Receipts',
		single_column: true
	});


	let $container = $(`
		<div class="frappe-card" style="padding: 15px; margin-top: 15px;">
			<!-- Filters Row -->
			<div class="form-row" style="display: flex; gap: 15px; flex-wrap: wrap;">
				<div class="form-group" style="flex: 0 0 350px; max-width: 650px;" id="ulb_field"></div>
				<div class="form-group" style="flex: 0 0 350px; max-width: 650px;" id="name_field"></div>              
			</div>

			<!-- Buttons -->
			<div class="form-group row">
				<div class="col-sm-12 text-right mt-4">
					<button class="btn btn-outline-danger border border-danger btn-md px-5" id="clear_btn">${__('Clear')}</button>
					<button class="btn btn-primary search-btn btn-md px-5" id="search-btn" style="margin-right: 15px;">Search</button>          
				</div>
			</div>

			<!-- Results Table (inside same card) -->
			<div id="result-table" style="margin-top:20px;"></div>
		</div>
	`).appendTo(page.body);


	let ulb_control = frappe.ui.form.make_control({
		df: {
			fieldname: "select_cityulb",
			fieldtype: "Link",
			label: "ULB",
			options: "ULB",
			placeholder: "Select ULB",
			reqd: 1
		},
		parent: $container.find("#ulb_field"),
		render_input: true
	});
	ulb_control.refresh();

	let name_control = frappe.ui.form.make_control({
		df: {
			fieldname: "name",
			fieldtype: "Link",
			label: "Marriage Registration ID",
			options: "Marriage Certificate Registration",
			placeholder: "Select Marriage Registration ID",
			get_query: () => {
				return {
					filters: {
						ulb_city_code: ulb_control.get_value() || ""
					}
				};
			}
		},
		parent: $container.find("#name_field"),
		render_input: true
	});
	name_control.refresh();

	$('#clear_btn').on('click', function () {
		ulb_control.set_value('');
		name_control.set_value('');

		$("#result-table").empty();
	});

	$("#search-btn").on("click", function () {
		let marriage_id = name_control.get_value();
		let ulb_city_code = ulb_control.get_value();

		if (!ulb_city_code) {
			frappe.msgprint({
				title: __("Required"),
				indicator: "red",
				message: __("Please select a ULB before searching.")
			});
			return;
		}

		frappe.call({
			method: "citizen_services.marriage_certificate.doctype.marriage_certificate_cash_desk.marriage_certificate_cash_desk.get_duplicate_receipt_data",
			args: {
				marriage_id: marriage_id,
				ulb_city_code: ulb_city_code
			},
			callback: function (r) {
				if (r.message && r.message.length) {
					render_table(r.message);
				} else {
					$("#result-table").html("<p class='text-muted'>कोई रिकॉर्ड नहीं मिला</p>");
				}
			}
		});

		function render_table(data) {
			let html = `
			<table class="table table-bordered">
				<thead class="thead-light">
					<tr>
						<th>Registration Number</th>
						<th>Amount</th>
						<th>Payment Status</th>
						<th>User ID / Cashier Name</th>
						<th>Recipt Number</th>
					</tr>
				</thead>
				<tbody>
					${data.map(row => `
						<tr>
							<td>
								<a href="#"
									class="application-link text-primary"
									data-marriage-id="${row.application_id}" 
									data-app = "${row.name}"
									style="cursor:pointer; text-decoration:underline; color:#3b82f6 !important;">
									${row.application_id || ""}
								</a>
							</td>
							<td>${row.total_amount || ""}</td>
							<td>${row.payment_status || ""}</td>
							<td>${row.user_id || ""}</td>
							<td>
								${row.name || ""}
							</td>
						</tr>
					`).join("")}
				</tbody>
			</table>
		`;
			$("#result-table").html(html);


			$(document).on("click", ".application-link", function (e) {
				e.preventDefault();
				let appNo = $(this).data("app");
				let marriage_id = $(this).data("marriage-id")

				console.log(appNo, "here is the name")
				console.log(marriage_id)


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

				d.$wrapper.find("#print-english").on("click", function () {
					frappe.msgprint("Printing in English for: " + appNo);
					window.open(
						`/api/method/citizen_services.marriage_certificate.doctype.marriage_certificate_cash_desk.marriage_certificate_cash_desk.download_cash_desk_files?doc_name=${appNo}&marriage_id=${marriage_id}`,
						"_blank"
					);
					d.hide();
				});

				d.$wrapper.find("#print-hindi").on("click", function () {
					frappe.msgprint("Printing in Hindi for: " + appNo);
					window.open(
						`/api/method/citizen_services.marriage_certificate.doctype.marriage_certificate_cash_desk.marriage_certificate_cash_desk.download_cash_desk_files?doc_name=${appNo}&marriage_id=${marriage_id}&language=${"hi"}`,
						"_blank"
					);
					d.hide();
				});

				d.$wrapper.find("#close-dialog").on("click", function () {
					d.hide();
				});
			});
		}

	});
}