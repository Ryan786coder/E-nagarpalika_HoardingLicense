
frappe.pages['grievance-main-page'].on_page_load = function (wrapper) {
	let page = frappe.ui.make_app_page({
		parent: wrapper,
		single_column: true
	});

	// --- Custom Inline CSS ---
	const style = `
		<style>
			.page-content {
				background-color: #ffffff !important;
			}
			.grievance-page {
				background: #ffffff;
				padding: 25px;
				border-radius: 8px;
			}

			.search-filter-row {
				display: flex;
				flex-wrap: nowrap;
				align-items: center;
				gap: 12px;
				margin-bottom: 10px;
			}

			.search-button-row {
				display: flex;
				justify-content: flex-end;
				margin-bottom: 20px;
			}

			.search-filter-row .frappe-control {
				width: 400px !important;
				min-width: 200px !important;
				margin-bottom: 0 !important;
			}

			#search_btn {
				height: 38px !important;
				padding: 0 20px;
				border-radius: 6px !important;
			}

			.complaint-table-container {
				background: #fff;
				padding: 20px;
				border-radius: 8px;
				box-shadow: 0 0 10px rgba(0,0,0,0.05);
			}

			table {
				width: 100%;
				border-collapse: collapse;
			}

			thead.thead-blue th {
				background-color: #d9e6ff !important;
				color: #000 !important;
				font-weight: 600;
				border-bottom: 2px solid #c0d4ff;
				text-align: left;
				padding: 10px;
			}

			tbody td {
				padding: 8px 10px;
				border-top: 1px solid #eee;
			}
			tr:nth-child(even) {
				background-color: #fafbff;
			}
			h5 {
				font-weight: 600;
				margin-bottom: 10px;
			}

			/* 🔹 Side Drawer Styling */
			#drawer-overlay {
				position: fixed;
				top: 0;
				right: 0;
				width: 100%;
				height: 100%;
				background: rgba(0,0,0,0.3);
				display: none;
				z-index: 1050;
			}
			#side_drawer_popup {
				position: absolute;
				right: 0;
				top: 0;
				width: 700px;
				height: 100%;
				background: #fff;
				padding: 20px;
				box-shadow: -2px 0 8px rgba(0,0,0,0.2);
				overflow-y: auto;
			}
			.drawer-actions {
				display: flex;
				justify-content: center;
				gap: 10px;
				margin-top: 15px;
			}
			.badge-pending {
				background: #e0e7ff;
				color: #333;
				padding: 4px 20px;
				border-radius: 4px;
				font-size: 0.8rem;
				margin-left: 6px;
			}
			.h1 {
					line-height: 1;
					font-size: 1.500rem;
				}
			}			
		</style>
	`;

	$(page.wrapper).append(style);

	let root_element = $(`
		<div id="cg_task_summary_container" style="padding: 20px;">
			<div id="task_summary"></div>
		</div>
		<div id="drawer-overlay">
			<div id="side_drawer_popup"></div>
		</div>
	`);

	$(page.body).append(root_element);

	// Fetch task data
	frappe.call({
		method: "citizen_services.api.cg_get_combined_action_counts",
		callback: function (response) {
			if (response.message) {
				populateTaskSummary(response.message);
			} else {
				console.error("No task data found.");
				getEmptyState();
			}
		},
		error: function (xhr, status, error) {
			console.error("Error fetching task list:", error);
			getEmptyState();
		},
	});

	function populateTaskSummary(tasks) {
		if (tasks && Object.keys(tasks).length > 0) {
			getSummaryCardHtml(tasks);
		} else {
			getEmptyState();
		}
	}

	function getEmptyState() {
		$("#cg_task_summary_container").html(`
			<div style="text-align:center; padding:40px; font-size:16px; color:#666;">
				No Data Available
			</div>
		`);
	}

	function getSummaryCardHtml(tasks) {
		let summaryHTML = `
			<style>
				.card-row {
					display: flex;
					flex-wrap: wrap;
					gap: 15px;
					justify-content: flex-start;
				}
				.summary-card {
					background-color: #ffffff;
					padding: 20px;
					border-radius: 16px;
					border: 1px solid #ccc;
					box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
					text-align: center;
					cursor: pointer;
					transition: all 0.2s ease;
					width: 200px;
					height: 110px;
					display: flex;
					flex-direction: column;
					align-items: center;
					justify-content: center;
				}
				.summary-card:hover {
					transform: scale(1.05);
					box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
				}
				.card-title {
					font-size: 14px;
					font-weight: 600;
					color: #174897;
					margin-bottom: 5px;
				}
				.card-count {
					font-size: 36px;
					font-weight: bold;
					color: #174897;
				}

				.view-attach-link {
					color: #0056d2;
					text-decoration: underline;
					font-weight: 600;
					cursor: pointer;
				}
				.view-attach-link:hover {
					color: #003ca3;
				}

			</style>
			<div class="card-row">
		`;

		Object.entries(tasks).forEach(([workflow_state, count]) => {
			summaryHTML += `
				<div class="summary-card" data-state="${workflow_state}">
					<div class="card-title">${workflow_state}</div>
					<div class="card-count">${count}</div>
				</div>
			`;
		});

		summaryHTML += `</div>`;
		$("#cg_task_summary_container").html(summaryHTML);
	}

	// Redirect handler
	$(document).on("click", ".summary-card", function () {
		const state = $(this).data("state");
		redirectToFilteredList(state);
	});

	function redirectToFilteredList(state) {
		console.log(state, "Here is the state")
		if (state != "Total"){
			frappe.set_route("List", "Application for Citizen Grievance", {
				workflow_state: state
			});
		}
		else{
			frappe.call({
				method: "citizen_services.api.cg_get_filterable_states",
				callback: function (r) {
					if (r.message) {
						console.log(r.message, "here is the message")
						frappe.set_route("List", "Application for Citizen Grievance", {
							workflow_state: ["in", r.message]
						});
					} else {
						frappe.msgprint("Could not load filterable states.");
					}
				}
			});
		}
		
	}

	// window.redirectToFilteredList = function (workflow_state) {
	// 	if (workflow_state === "Total") {
	// 		frappe.call({
	// 			method: "citizen_services.api.cg_get_filterable_states",
	// 			callback: function (r) {
	// 				if (r.message) {
	// 					frappe.set_route("List", "Application for Citizen Grievance", {
	// 						workflow_state: ["in", r.message]
	// 					});
	// 				} else {
	// 					frappe.msgprint("Could not load filterable states.");
	// 				}
	// 			}
	// 		});
	// 	} else {
	// 		// Single state filter
	// 		frappe.set_route("List", "Application for Citizen Grievance", {
	// 			workflow_state: workflow_state
	// 		});
	// 	}
	// };

	// --- Main Container ---
	let $container = $(`<div class="grievance-page"></div>`);
	$(page.body).append($container);

	// --- Filters Row ---
	let $search_row = $(`<div class="search-filter-row"></div>`);
	$container.append($search_row);

	// --- Complaint No Field (with Label like Date Fields) ---
	let complaint_no_field = frappe.ui.form.make_control({
		parent: $search_row[0],
		df: {
			fieldname: "complaint_no",
			label: __("Complaint No."),
			fieldtype: "Data"
		},
		render_input: true
	});

	// --- Define Filter Fields ---
	const filters = [
		{
			fieldname: "from_date",
			label: __("From Date"),
			fieldtype: "Date"
		},
		{
			fieldname: "to_date",
			label: __("To Date"),
			fieldtype: "Date"
		},
		{
			fieldname: "complaint_type",
			label: __("Complaint Type"),
			fieldtype: "Link",
			options: "Grievance Complaint Type"
		},
		{
			fieldname: "status",
			label: __("Status"),
			fieldtype: "Select",
			options: "\nPending\nForwarded to CMO\nClosed\nRejected"
		},
	];

	let filter_controls = { complaint_no: complaint_no_field };
	filters.forEach(f => {
		let control = frappe.ui.form.make_control({
			parent: $search_row[0],
			df: f,
			render_input: true
		});
		filter_controls[f.fieldname] = control;
	});

	// --- Search Button ---
	let $search_button_row = $(`<div class="search-button-row"></div>`);
	let $search_btn = $(`<button class="btn btn-primary" id="search_btn">Search</button>`);
	$search_button_row.append($search_btn);
	$container.append($search_button_row);

	// --- Table Section ---
	let $table_container = $(`
		<div class="complaint-table-container mt-4">
			<h5><b>Total Count:</b> <span id="total_count">0</span></h5>
			<table class="table table-bordered mt-3">
				<thead class="thead-blue">
					<tr>
						<th>Complaint No.</th>
						<th>Complaint Type</th>
						<th>Complaint Sub-Type</th>
						<th>Complaint Date</th>
						<th>Status</th>
						<th>Remark</th>
					</tr>
				</thead>
				<tbody id="complaints_table_body"></tbody>
			</table>

			<!-- Pagination Controls -->
			<div id="pagination_controls" style="display:flex; justify-content:center; align-items:center; gap:10px; margin-top:15px;">
				<button id="prev_page" class="btn btn-sm btn-secondary">Prev</button>
				<span id="page_info"></span>
				<button id="next_page" class="btn btn-sm btn-secondary">Next</button>
			</div>
		</div>
	`);
	$container.append($table_container);

	let current_page = 1;
	const rows_per_page = 12;
	let total_records = 0;

	function load_complaints(filters = {}) {
		current_page = 1;
		fetch_page(filters);
	}

	function fetch_page(filters = {}) {
		frappe.call({
			method: "citizen_services.grievance.page.grievance_main_page.grievance_main_page.get_complaints",
			args: {
				...filters,
				page: current_page,
				page_size: rows_per_page
			},
			freeze: true,
			freeze_message: __("Loading complaints..."),
			callback: function (r) {
				const res = r.message || {};
				const data = res.data || [];
				total_records = res.total || 0;
				render_table(data);
				update_pagination();
			}
		});
	}

	function render_table(data) {
		$("#total_count").text(total_records);

		if (!data.length) {
			$("#complaints_table_body").html(`
				<tr>
					<td colspan="6" class="text-center text-muted">No complaints found</td>
				</tr>
			`);
			$("#page_info").text("");
			return;
		}

		let rows = "";
		data.forEach(c => {
			let app_date = frappe.datetime.str_to_obj(c.application_date);
			let today = new Date();
			let diff_days = Math.floor((today - app_date) / (1000 * 60 * 60 * 24));

			let bg_color = "";
			if (c.status === "Pending") {
				if (diff_days >= 15) bg_color = "background-color:#ffcccc;";
				else if (diff_days > 7) bg_color = "background-color:#fff3cd;";
			}

			rows += `
				<tr style="${bg_color}">
					<td>
						<a href="#" class="open-drawer"
							data-complaint="${c.complaint_no}"
							style="color:#007bff;text-decoration:underline;">
							${c.complaint_no}
						</a>
					</td>
					<td>${c.complaint_type}</td>
					<td>${c.sub_type}</td>
					<td>${frappe.datetime.str_to_user(c.application_date)}</td>
					<td style="color:${get_status_color(c.status)};">
						<b>${c.status}</b>
					</td>
					<td>${c.status === "Closed" ? (c.completion_remark || '-') : (c.reason || '-')}</td>
				</tr>
			`;
		});

		$("#complaints_table_body").html(rows);
	}

	function get_status_color(status) {
		switch (status) {
			case "Closed": return "green";
			case "Rejected": return "red";
			case "Pending": return "#0047ab";
			case "Forwarded to CMO": return "orange";
			default: return "black";
		}
	}

	function update_pagination() {
		const total_pages = Math.ceil(total_records / rows_per_page);
		$("#page_info").text(`Page ${current_page} of ${total_pages}`);
		$("#prev_page").prop("disabled", current_page === 1);
		$("#next_page").prop("disabled", current_page >= total_pages);
	}

	$("#prev_page").on("click", function () {
		if (current_page > 1) {
			current_page--;
			trigger_search();
		}
	});

	$("#next_page").on("click", function () {
		const total_pages = Math.ceil(total_records / rows_per_page);
		if (current_page < total_pages) {
			current_page++;
			trigger_search();
		}
	});

	function trigger_search() {
		fetch_page({
			complaint_no: filter_controls.complaint_no.get_value(),
			from_date: filter_controls.from_date.get_value(),
			to_date: filter_controls.to_date.get_value(),
			complaint_type: filter_controls.complaint_type.get_value(),
			status: filter_controls.status.get_value()
		});
	}

	$search_btn.on("click", function () {
		load_complaints({
			complaint_no: filter_controls.complaint_no.get_value(),
			from_date: filter_controls.from_date.get_value(),
			to_date: filter_controls.to_date.get_value(),
			complaint_type: filter_controls.complaint_type.get_value(),
			status: filter_controls.status.get_value()
		});
	});

	filter_controls.complaint_no.$input.on("input", function () {
		if (!this.value.trim()) {
			load_complaints({});
		}
	});

	load_complaints();


	// --- Handle Complaint Click for Drawer ---
	$(document).off("click", ".open-drawer").on("click", ".open-drawer", function (e) {
		e.preventDefault();
		const complaint_no = $(this).data("complaint");

		if (!complaint_no) return;

		frappe.call({
			method: "citizen_services.grievance.page.grievance_main_page.grievance_main_page.get_complaint_details",
			args: { complaint_no },
			freeze: true,
			freeze_message: __("Loading complaint details..."),
			callback: function (r) {
				if (r.message) {
					openSideDrawer(r.message);
				} else {
					mi
					frappe.msgprint("No details found for this complaint.");
				}
			}
		});
	});
};


// --------------------------------------------------- SIDE DRAWER FUNCTION ---------------------------------------------------------------------
function openSideDrawer(data) {
	let actionButtons = '';
	let remarksField = '';
	const status = data.service_status;
	
	// --- Status Based UI Handling ---
	if (status === 'Pending') {
		actionButtons = `
			<div class="drawer-actions">
				<button class="btn btn-danger" id="reject-btn">Reject</button>
				<button class="btn btn-primary" id="approve-btn">Forward to CMO</button>
			</div>
		`;

		remarksField = `
			<p>Remarks <span style="color: red;">*</span></p>
			<textarea id="remarks_input" class="form-control" placeholder="Enter remarks" style="height: 50px;" required></textarea>
		`;
	}

	else if (status === 'Forwarded to CMO') {
		let isClerk = frappe.user_roles.includes("Grievance Clerk");

		actionButtons = `
			<div class="drawer-actions">
				<button class="btn btn-primary" id="approve-btn" ${isClerk ? "disabled" : ""}>Close Application</button>
				<button class="btn btn-danger" id="reject-btn" ${isClerk ? "disabled" : ""}>Reject</button>
			</div>
		`;

		remarksField = `
			<p>Completion Remarks <span style="color: red;">*</span></p>
			<textarea id="completion_remarks_input" class="form-control" placeholder="Enter completion remarks" style="height: 50px;" required></textarea>
		`;
	}
	else if (status === 'Closed') {
		actionButtons = ``;

		remarksField = `
			<p>Remarks</p>
			<textarea id="remarks_input" class="form-control" 
				style="height: 50px; background-color: #f9f9f9; text-align: left;" readonly>${data.remark || 'No remarks available'}</textarea>

			<p style="margin-top: 1rem;">Completion Remarks</p>
			<textarea id="completion_remarks_input" class="form-control" 
				style="height: 50px; background-color: #f9f9f9; text-align: left;" readonly>${data.completion_remark || 'No completion remarks available'}</textarea>
		`;

	}

	else {
		actionButtons = ``;

		remarksField = `
			<p>Remarks</p>
			<textarea id="remarks_input" class="form-control" style="height: 50px; background-color: #f9f9f9;" readonly>
				${data.remark || 'No remarks available'}
			</textarea>
		`;
	}

	let approvalHistorySection = '';
	if (status !== 'Pending') {
		approvalHistorySection = `
			<p style="font-weight: bold; font-size: 1.0rem;">Approval & Notes</p>
			<hr class="my-3"/>

			<div id="approval_history_container" style="margin-bottom:15px;">
				<p style="color:#555;">Loading approval history...</p>
			</div>
		`;
	}


	const drawerHtml = `
		<div id="sidebar-drawer">
				<div style="display: flex; justify-content: space-between; align-items: center;">
					<div>
						<p class="text-sm text-gray-500">Complaint No.</p>
						<h2 data-app="${data.name}">
							<span style="color: black; font-weight: bold;">${data.name}</span>
							<span class="badge-pending">${data.service_status}</span>
						</h2>
					</div>
					<button id="close-drawer" style="border: none; background: transparent;">
						<i class="fa fa-times"></i>
					</button>
				</div>
				
				<div style="display: flex; gap: 6rem; align-items: center; margin-top: -0.5rem;">
					<p style="margin: 0;">
						<span class="label">City/ULB :</span> 
						<b>${data.ulb_city_code || ''}</b>
					</p>
					<p style="margin: 0;">
						<span class="label">Applicant Name :</span> 
						<b>${data.applicant_name}</b>
					</p>
				</div>
				<br>

				<p style="font-weight: bold; font-size: 1.0rem;">Complaint Information</p>
				<hr class="my-3 margin-top: -10px !important;" />
				<div style="display: flex; gap: 6rem; margin-top: 0.5rem;">
					<div style="flex: 1;">
						<p style="margin: 0;">Complaint Type<br><b>${data.complaint_type || ''}</b></p>
					</div>
					<div style="flex: 1;">
						<p style="margin: 0;">Complaint Sub-Type<br><b>${data.complaint_subtype || ''}</b></p>
					</div>
				</div>
				<div style="display: flex; gap: 5rem; margin-top: 0.5rem;">
					<div style="flex: 1;">
						<p style="margin: 0;">Complaint Description<br><b>${data.complaint_description || ''}</b></p>
					</div>
				</div>	

				<br>
				<p style="font-weight: bold; font-size: 1.0rem;">Location of the Issue</p>
				<hr class="my-3 margin-top: -10px !important;" />
				<div style="display: flex; gap: 6rem; margin-top: 1rem;">
					<div style="flex: 1;">
						<p style="margin: 0;">Address<br><b>${data.full_address || ''}</b></p>
					</div>
					<div style="flex: 1;">
						<p>Ward No.<br><b>${data.ward || ''}</b></p>
					</div>
					<div style="flex: 1;">
						<p>Zone<br><b>${data.zone || ''}</b></p>
					</div>					
				</div>

				<div style="display: flex; gap: 5rem; margin-top: 1rem;">					
					<div style="flex: 1;">
						<p>Town/City<br><b>${data.towncity || ''}</b></p>
					</div>
					<div style="flex: 1;">
						<p>Pin Code<br><b>${data.pincode || ''}</b></p>
					</div>
					<div style="flex: 1;">
						<p style="margin: 0;">Remark<br><b>${data.remark1 || ''}</b></p>
					</div>
				</div>

				<br>
				<p style="font-weight: bold; font-size: 1.0rem;">Complainant Information</p>
				<hr class="my-3"/>
				<div style="display: flex; gap: 6rem; margin-top: 0.5rem;">
					<div style="flex: 1;">
						<p style="margin: 0;">Mobile No.<br><b>${data.mobile_number || ''}</b></p>
					</div>
					<div style="flex: 1;">
						<p>Email Address<br><b>${data.email_address || ''}</b></p>
					</div>
				</div>

				<div style="display: flex; gap: 6rem; margin-top: 0.5rem;">
					<div style="flex: 1;">
						<p style="margin: 0;">Alternate Mobile Number<br><b>${data.alternate_mobile_number || ''}</b></p>
					</div>
					<div style="flex: 1;">
						<p>Telephone (Office)<br><b>${data.telephone_office || ''}</b></p>
					</div>
				</div>
				<div style="display: flex; gap: 6rem; margin-top: 1rem;">
					<div style="flex: 1;">
						<p style="margin: 0;">Address<br><b>${data.full_address1 || ''}</b></p>
					</div>
															
				</div>
				<br>
				
				${data.attach_smpn ? `
					<a href="${data.attach_smpn}" target="_blank" 
					style="color:#0b5ed7; font-weight:700; cursor:pointer;">
						📎 View Attachment
					</a>
				` : ''}<br>

				<br>
				${approvalHistorySection}

				${remarksField}
				<br>
				${actionButtons}

			</div>
	`;

	$('#side_drawer_popup').html(drawerHtml);
	$('#drawer-overlay').fadeIn();

	// Fetch approval history after opening drawer
	if (status !== 'Pending') {
		frappe.call({
			method: "citizen_services.grievance.page.grievance_main_page.grievance_main_page.get_complaint_details",
			args: { complaint_no: data.name },
			callback: function (r) {
				if (r.message && r.message.workflow_history) {
					const html = getApprovalHistoryTable(r.message.workflow_history);
					$("#approval_history_container").html(html);
				} else {
					$("#approval_history_container").html(`<p style="color:#777;">No approval history available.</p>`);
				}
			}
		});
	}

		// Close drawer
		$(document).off("click", "#close-drawer").on("click", "#close-drawer", function () {
			$('#drawer-overlay').fadeOut();
		});
	}


// Remarks Validation Helper
function getRemarksIfEditable() {
	const remarksField = $('#remarks_input');
	if (remarksField.prop('readonly')) return remarksField.val();
	const val = remarksField.val().trim();
	if (!val) {
		frappe.msgprint("Please enter remarks.");
		throw new Error("Remarks required");
	}
	return val;
}


// ---------- FORWARD TO HOD (for Pending) ----------
$(document).on("click", "#approve-btn", function () {
	try {
		const remarks = $("#remarks_input").val().trim();
		const appNo = $("#sidebar-drawer h2").data('app');

		const btnLabel = $(this).text().trim();

		if (btnLabel === "Forward to CMO") {
			if (!remarks) {
				frappe.msgprint("Please enter remarks before forwarding.");
				return;
			}

			frappe.call({
				method: "citizen_services.grievance.page.grievance_main_page.grievance_main_page.update_application_status",
				args: {
					application_no: appNo,
					new_status: "Forwarded to CMO",
					remarks: remarks,
					action:  "Forwarded to CMO"             
				},
				callback: function (r) {
					if (r.message.status === "success") {
						const forward_dialog = new frappe.ui.Dialog({
							title: '',
							size: 'small',
							fields: [
								{
									fieldname: 'html_content',
									fieldtype: 'HTML',
									options: `
										<div style="text-align: center; padding: 1.5rem;">
											<div style="margin-bottom: 1rem;">
												<div style="display: inline-flex; align-items: center; justify-content: center; width: 60px; height: 60px; background-color: #1d4ed8; border-radius: 9999px; margin: 0 auto;">
													<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="white" style="width: 32px; height: 32px;">
														<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
													</svg>
												</div>
											</div>
											<h3 style="color: #1d4ed8; font-size: 1.25rem; margin-bottom: 0.5rem;">Forwarded to CMO</h3>
											<p style="font-weight: 600;">Complaint No. ${appNo}</p>
											<p>Complaint has been successfully Forwarded to CMO.</p>
											<a href="#" 
												onclick="frappe.set_route('grievance-main-page'); setTimeout(() => location.reload(), 500);" 
												style="text-decoration: underline; color: #0645AD;">
												Return to Home
											</a>

										</div>
									`
								}
							]
						});
						forward_dialog.show();

						$('#side_drawer_popup').empty();
						$('#drawer-overlay').fadeOut();
					}
				}
			});
		}
	} catch (err) {
		console.error("Error forwarding to HOD:", err);
	}
});


// ---------- Close Application (for Forwarded to CMO) ----------
$(document).on("click", "#approve-btn", function () {
	try {
		const completionRemarks = $("#completion_remarks_input").val().trim();
		const appNo = $("#sidebar-drawer h2").data('app');

		if (!completionRemarks) {
			frappe.msgprint("Please enter completion remarks.");
			return;
		}

		frappe.call({
			method: "citizen_services.grievance.page.grievance_main_page.grievance_main_page.update_application_status",
			args: {
				application_no: appNo,
				new_status: "Closed",
				complete_remarks: completionRemarks,
				action:  "Closed"
				
			},
			callback: function (r) {
				if (r.message.status === "success") {
					const success_dialog = new frappe.ui.Dialog({
						title: '',
						size: 'small',
						fields: [
							{
								fieldname: 'html_content',
								fieldtype: 'HTML',
								options: `
									<div style="text-align: center; padding: 1.5rem;">
										<div style="margin-bottom: 1rem;">
											<div style="display: inline-flex; align-items: center; justify-content: center; width: 60px; height: 60px; background-color: #174897; border-radius: 9999px; margin: 0 auto;">
												<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="white" style="width: 32px; height: 32px;">
													<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
												</svg>
											</div>
										</div>
										<h3 style="color: #174897; font-size: 1.25rem; margin-bottom: 0.5rem;">Close Application</h3>
										<p style="font-weight: 600;">Complaint No. ${appNo}</p>
										<p>Complaint has been successfully closed.</p>
										<a href="#" 
											onclick="frappe.set_route('grievance-main-page'); setTimeout(() => location.reload(), 500);" 
											style="text-decoration: underline; color: #0645AD;">
											Return to Home
										</a>

									</div>
								`
							}
						]
					});
					success_dialog.show();

					$('#side_drawer_popup').empty();
					$('#drawer-overlay').fadeOut();
				}
			}
		});
	} catch { }
});

// ---------- APPLICATION REJECTED (for Forwarded to CMO) ----------
$(document).on("click", "#reject-btn", function () {
	try {
		const completionRemarks = $("#completion_remarks_input").val().trim();
		const appNo = $("#sidebar-drawer h2").data('app');

		if (!completionRemarks) {
			frappe.msgprint("Please enter completion remarks before rejecting.");
			return;
		}

		frappe.call({
			method: "citizen_services.grievance.page.grievance_main_page.grievance_main_page.update_application_status",
			args: {
				application_no: appNo,
				new_status: "Rejected",
				complete_remarks: completionRemarks,
				action:  "Rejected"
			},
			callback: function (r) {
				if (r.message.status === "success") {
					const reject_dialog = new frappe.ui.Dialog({
						title: '',
						size: 'small',
						fields: [
							{
								fieldname: 'html_content',
								fieldtype: 'HTML',
								options: `
									<div style="text-align: center; padding: 1.5rem;">
										<div style="margin-bottom: 1rem;">
											<div style="display: inline-flex; align-items: center; justify-content: center; width: 60px; height: 60px; background-color: #D93025; border-radius: 9999px; margin: 0 auto;">
												<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="white" style="width: 32px; height: 32px;">
													<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
												</svg>
											</div>
										</div>
										<h3 style="color: #D93025; font-size: 1.25rem; margin-bottom: 0.5rem;">Application Rejected</h3>
										<p style="font-weight: 600;">Complaint No. ${appNo}</p>
										<p>Application has been marked as rejected successfully.</p>
										<a href="#" 
											onclick="frappe.set_route('grievance-main-page'); setTimeout(() => location.reload(), 500);" 
											style="text-decoration: underline; color: #0645AD;">
											Return to Home
										</a>

									</div>
								`
							}
						]
					});
					reject_dialog.show();

					$('#side_drawer_popup').empty();
					$('#drawer-overlay').fadeOut();
				}
			}
		});
	} catch (err) {
		console.error("Error rejecting application:", err);
	}
});



// ---------- REJECTED ----------
$(document).on("click", "#reject-btn", function () {
	try {
		const remarks = getRemarksIfEditable();
		const appNo = $("#sidebar-drawer h2").data('app');

		frappe.call({
			method: "citizen_services.grievance.page.grievance_main_page.grievance_main_page.update_application_status",
			args: {
				application_no: appNo,
				new_status: "Rejected",
				remarks: remarks,
				action:  "Rejected"
			},
			callback: function (r) {
				if (r.message.status === "success") {
					const rejection_dialog = new frappe.ui.Dialog({
						title: '',
						size: 'small',
						fields: [
							{
								fieldname: 'html_content',
								fieldtype: 'HTML',
								options: `
									<div style="text-align: center; padding: 1.5rem;">
										<div style="margin-bottom: 1rem;">
											<div style="display: inline-flex; align-items: center; justify-content: center; width: 60px; height: 60px; background-color: #ef4444; border-radius: 9999px; margin: 0 auto;">
												<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="white" style="width: 32px; height: 32px;">
													<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01M12 5a7 7 0 100 14a7 7 0 000-14z" />
												</svg>
											</div>
										</div>
										<h3 style="color: #ef4444; font-size: 1.25rem; margin-bottom: 0.5rem;">Rejected</h3>
										<p style="font-weight: 600;">Complaint No. ${appNo}</p>
										<p>Application has been rejected and closed.</p>
										<a href="#" 
											onclick="frappe.set_route('grievance-main-page'); setTimeout(() => location.reload(), 500);" 
											style="text-decoration: underline; color: #0645AD;">
											Return to Home
										</a>

									</div>
								`
							}
						]
					});

					setTimeout(() => {
						rejection_dialog.$wrapper.find('.modal-header').hide();
					}, 100);

					rejection_dialog.show();

					$('#side_drawer_popup').empty();
					$('#drawer-overlay').fadeOut();
				}
			}
		});
	} catch { }
});

// // ---------- CLOSED ----------
// $(document).on("click", "#complete-btn", function () {
// 	try {
// 		const completionRemarks = $("#completion_remarks_input").val().trim();
// 		const appNo = $("#sidebar-drawer h2").data('app');

// 		if (!completionRemarks) {
// 			frappe.msgprint("Please enter completion remarks.");
// 			return;
// 		}

// 		frappe.call({
// 			method: "citizen_services.grievance.page.grievance_main_page.grievance_main_page.update_application_status",
// 			args: {
// 				application_no: appNo,
// 				new_status: "Closed",
// 				complete_remarks: completionRemarks,
// 				action:  "Closed"
// 			},
// 			callback: function (r) {
// 				if (r.message.status === "success") {
// 					const success_dialog = new frappe.ui.Dialog({
// 						title: '',
// 						size: 'small',
// 						fields: [
// 							{
// 								fieldname: 'html_content',
// 								fieldtype: 'HTML',
// 								options: `
// 									<div style="text-align: center; padding: 1.5rem;">
// 										<div style="margin-bottom: 1rem;">
// 											<div style="display: inline-flex; align-items: center; justify-content: center; width: 60px; height: 60px; background-color: #174897; border-radius: 9999px; margin: 0 auto;">
// 												<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="white" style="width: 32px; height: 32px;">
// 													<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
// 												</svg>
// 											</div>
// 										</div>
// 										<h3 style="color: #174897; font-size: 1.25rem; margin-bottom: 0.5rem;">Closed</h3>
// 										<p style="font-weight: 600;">Complaint No. ${appNo}</p>
// 										<p>Application has been successfully closed.</p>
// 										<div style="margin-top: 10px;">
// 											<a href="/app/grievance-main-page" style="text-decoration: underline; color: #0645AD;">Return to Home</a>
// 										</div>
// 									</div>
// 								`
// 							}
// 						]
// 					});

// 					success_dialog.show();

// 					$('#side_drawer_popup').empty();
// 					$('#drawer-overlay').fadeOut();
// 				}
// 			}
// 		});
// 	} catch { }
// });


function getApprovalHistoryTable(approvals) {
    if (!approvals || !approvals.length) {
        return `<p style="color:#666;">No approval history available.</p>`;
    }

    let table = `
        <table style="width:100%; border-collapse: collapse; margin-top:10px;">
            <thead style="background-color:#f0f4ff;">
                <tr>
                    <th style="padding:8px; border:1px solid #ddd;">Level</th>
                    <th style="padding:8px; border:1px solid #ddd;">Status</th>
                    <th style="padding:8px; border:1px solid #ddd;">Approver ID</th>
                    <th style="padding:8px; border:1px solid #ddd;">DateTime</th>
                </tr>
            </thead>
            <tbody>
    `;

    approvals.forEach(row => {
        table += `
            <tr>
                <td style="padding:8px; border:1px solid #ddd;">${row.level || '-'}</td>
                <td style="padding:8px; border:1px solid #ddd; color:#174897;"><b>${row.status || '-'}</b></td>
                <td style="padding:8px; border:1px solid #ddd;">${row.approver_id || '-'}</td>
                <td style="padding:8px; border:1px solid #ddd;">${row.DateTime || '-'}</td>
            </tr>
        `;
    });

    table += `</tbody></table>`;
    return table;
}