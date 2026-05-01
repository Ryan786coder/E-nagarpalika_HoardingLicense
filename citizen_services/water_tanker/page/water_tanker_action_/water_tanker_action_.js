frappe.pages['water-tanker-action-'].on_page_show = function (wrapper) {
	$(wrapper).empty();
	const page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Action Item',
		single_column: true
	});

	page.body.empty();

	// Check if current user is HOD
	const isHOD = frappe.user_roles.includes("Septic Sewerage HOD");

	// Inject custom drawer styling
	$("<style>").prop("type", "text/css").html(`
	#sidebar-drawer {
		position: fixed;
		top: 0;
		right: 0;
		height: 100%;
		width: 30rem;
		background: #fff;
		z-index: 1050;
		box-shadow: -2px 0 8px rgba(0, 0, 0, 0.1);
		padding: 1.5rem;
		border-left: 1px solid #ddd;
		overflow-y: auto;
		transform: translateX(0);
		transition: transform 0.3s ease-in-out;
	}
	#sidebar-drawer h1 {
		font-size: 1.3rem;
		font-weight: 600;
		letter-spacing: 0.5px;
	}
	#sidebar-drawer label, #sidebar-drawer p {
		font-size: 0.9rem;
		margin-bottom: 0.5rem;
	}
	#sidebar-drawer .section-title {
		font-weight: 600;
		font-size: 1rem;
		margin-top: 1.2rem;
		margin-bottom: 0.5rem;
		color: #555;
		text-transform: uppercase;
	}
	#sidebar-drawer .drawer-actions {
		display: flex;
		justify-content: center;
		gap: 1rem; /* space between buttons */
		margin-top: 1.5rem;
	}

	#sidebar-drawer .drawer-actions button {
		width: 40%;
	}

	/* Status Badge Styles */
	.status-pending {
		color: #c9a600; /* Yellow */
		font-weight: bold;
	}
	.status-approved {
		color: green;
		font-weight: bold;
	}
	.status-rejected {
		color: red;
		font-weight: bold;
	}
	.status-blue {
		color: #0047ab; /* Blue */
		font-weight: bold;
	}
	.status-progress {
		color: #2f9e44; /* Greenish */
		font-weight: bold;
	}
	.status-default {
		color: #333;
	}

	.badge-pending {
		background: #fef3c7;
		color: #92400e;
		padding: 2px 10px;
		border-radius: 9999px;
		font-size: 0.75rem;
		margin-left: 2.5rem;
	}

	#drawer-overlay {
		position: fixed;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		background: rgba(0, 0, 0, 0.4);
		z-index: 1049;
		display: none;
	}

	.pagination {
		display: flex;
		justify-content: center;
		align-items: center;
		margin-top: 15px;
		gap: 15px;
	}

	.pagination button {
		border: 1px solid #ddd;
		padding: 5px 12px;
		background: #fff;
		cursor: pointer;
		border-radius: 4px;
	}

	.pagination button:disabled {
		color: #aaa;
		cursor: not-allowed;
	}
`).appendTo("head");


	const html = `
		<div class="bg-white p-5 rounded shadow-sm max-w-6xl mx-auto">
			<h4 class="font-semibold text-lg mb-4">Search Criteria</h4>
			<div class="row mb-4">
				<div class="col-md-4">
					<label>Request No.</label>
					<input type="text" id="application_no" class="form-control" placeholder="Enter Request No." />
				</div>

				<div class="col-md-4">
					<label>Applicant Name</label>
					<input type="text" id="applicant_name" class="form-control" placeholder="Enter Applicant Name" />
				</div>

				<div class="col-md-4">
					<label>Mobile Number</label>
					<input type="text" id="mobile_number" class="form-control" placeholder="Enter Mobile Number" maxlength="10" />
				</div>
			</div>

			<div class="form-group row">
				<div class="col-sm-12 text-right mt-4">
					<button class="btn btn-primary btn-md px-5" id="search_btn" style="margin-right: 15px;">Search</button>
					<button class="btn btn-outline-danger border border-danger btn-md px-5" id="clear_btn">Clear</button>
				</div>
			</div>
			<div id="search_result_container" class="mt-4"></div>
			<div id="latest_result_section">
				<div id="latest_result_container" class="mt-4"></div>
				<div id="pagination_controls" class="mt-3"></div>  <!-- ADD THIS LINE -->
			</div>

			<div id="side_drawer_popup"></div>
			<div id="drawer-overlay"></div>
		</div>
	`;

	$(page.body).html(html);

	// Pagination vars
	let allData = [];
	let currentPage = 1;
	const rowsPerPage = 10;

	function renderTable(containerId, data, isSearchTable = false) {
		const tableId = isSearchTable ? 'search_result_table' : 'latest_result_table';
		const container = $(`#${containerId}`);
		let rows = '';

		(data || []).forEach(doc => {
			const status = doc.service_status || 'Pending';
			const statusClass = getStatusColorClass(status);
			
			rows += `
				<tr>
					<td>
						<a href="#" class="application-link" data-app="${doc.name}" style="color: #3b82f6; text-decoration: underline;">
							${doc.name}
						</a>
					</td>
					<td>${doc.applicant_name}</td>
					<td>${doc.mobile_number}</td>
					<td>${doc.address || ''}</td>
					<td>${doc.city}</td>
					<td>${doc.application_date || ''}</td>
					<td>${doc.service_required_date || ''}</td>
					<td class="${statusClass}">${status}</td>
				</tr>
			`;
		});

		container.html(`
			<table class="table table-bordered" id="${tableId}">
				<thead style="background-color: #eef2ff;">
					<tr>
						<th>Request No.</th>
						<th>Applicant Name</th>
						<th> Mobile Number</th>						
						<th>Address</th>
						<th>City/ULB</th>
						<th>Request Date</th>
						<th>Service Date</th>
						<th>Status</th>
					</tr>
				</thead>
				<tbody>${rows}</tbody>
			</table>
		`);
	}

	function renderPagination() {
		const totalPages = Math.ceil(allData.length / rowsPerPage);
		if (totalPages <= 1) {
			$('#pagination_controls').html('');
			return;
		}
		$('#pagination_controls').html(`
			<div class="pagination">
				<button id="prev_page" ${currentPage === 1 ? 'disabled' : ''}>Previous</button>
				<span>Page ${currentPage} of ${totalPages}</span>
				<button id="next_page" ${currentPage === totalPages ? 'disabled' : ''}>Next</button>
			</div>
		`);
	}

	function showPage(page) {
		currentPage = page;
		const start = (currentPage - 1) * rowsPerPage;
		const end = start + rowsPerPage;
		renderTable('latest_result_container', allData.slice(start, end));
		renderPagination();
	}

	// Pagination click
	$(document).on('click', '#prev_page', function () {
		if (currentPage > 1) showPage(currentPage - 1);
	});
	$(document).on('click', '#next_page', function () {
		const totalPages = Math.ceil(allData.length / rowsPerPage);
		if (currentPage < totalPages) showPage(currentPage + 1);
	});


	function openSideDrawer(data) {
		let actionButtons = '';
		let remarksField = '';
		const status = data.service_status;

		if (status === 'Pending') {
			let isHOD = frappe.user_roles.includes("Septic Sewerage HOD");
			let isClerk = frappe.user_roles.includes("Septic Sewerage Clerk");

			actionButtons = `
				<div class="drawer-actions">
					<button class="btn btn-danger" id="reject-btn" ${isHOD ? "disabled" : ""}>Reject</button>
					<button class="btn btn-primary" id="approve-btn" ${isHOD ? "disabled" : ""}>Approve</button>
				</div>
			`;

			remarksField = `
				<p>Remarks <span style="color: red;">*</span></p>
				<textarea id="remarks_input" class="form-control" placeholder="Enter remarks" style="height: 50px;" required ${isHOD ? "disabled" : ""}></textarea>
			`;
		}
		else if (status === 'Approved') {
			actionButtons = `
				<div class="drawer-actions">
					<button class="btn btn-success" id="go-to-payment-btn">Go to Payment Desk</button>
				</div>
			`;

			remarksField = `
				<p>Remarks</p>
				<textarea id="remarks_input" class="form-control" style="height: 50px; background-color: #f9f9f9;" readonly>${data.remark || 'No remarks available'}</textarea>
			`;
		}
		else {
			const isInProgress = status === 'In Progress';
			if (isInProgress) {
				actionButtons = `
					<div class="drawer-actions">
						<button class="btn btn-success" id="complete-btn">Mark as Completed</button>
					</div>
				`;

				remarksField = `
					<p>Completion Remarks <span style="color: red;">*</span></p>
					<textarea id="completion_remarks_input" class="form-control" placeholder="Enter completion remarks" style="height: 50px;" required></textarea>
				`;
			} else {
				remarksField = `
					<p>Remarks</p>
					<textarea id="remarks_input" class="form-control" style="height: 50px; background-color: #f9f9f9;" readonly>${data.remark || 'No remarks available'}</textarea>
				`;
			}
			
		}

		const drawerHtml = `
			<div id="sidebar-drawer">
				<div style="display: flex; justify-content: space-between; align-items: center;">
					<div>
						<p class="text-sm text-gray-500">Request No.</p>
						<h1 data-app="${data.name}">
							<span style="color: black; font-weight: bold;">${data.name}</span>
							<span class="badge-pending">${data.service_status}</span>
						</h1>
					</div>
					<button id="close-drawer" style="border: none; background: transparent;">
						<i class="fa fa-times"></i>
					</button>
				</div>
				<hr class="my-3"/>
				<p><span class="label">City/ULB :-</span> <b>${(data.ulb_code ?? '') +(" ") + (data.city_ulb ?? '')}</b></p>
				<p><span class="label">Applicant Name :</span> <b style="font-size: 1.1rem;">${data.applicant_name}</b></p>

				<div style="display: flex; gap: 2rem; margin-top: 0.5rem;">
					<div style="flex: 1;">
						<p style="margin: 0;">Mobile No.<br><b>${data.mobile_no || ''}</b></p>
					</div>
					<div style="flex: 1;">
						<p style="margin: 0;">Alternate No.<br><b>${data.alternate_number || ''}</b></p>
					</div>
				</div>

				<div style="display: flex; gap: 2rem; margin-top: 1rem;">
					<div style="flex: 1;">
						<p style="margin: 0;">Address<br><b>${data.address || ''}</b></p>
					</div>
					<div style="flex: 1;">
						<p style="margin: 0;">Landmark<br><b>${data.landmark || ''}</b></p>
					</div>
				</div>

				<div style="display: flex; gap: 2rem; margin-top: 1rem;">
					<div style="flex: 1;">
						<p style="margin: 0;">Email<br><b>${data.email_address || ''}</b></p>
					</div>
					<div style="flex: 1;">
						<p style="margin: 0;">Pin Code<br><b>${data.pin_code || ''}</b></p>
					</div>
				</div>

				<div style="display: flex; gap: 2rem; margin-top: 1rem;">
					<div style="flex: 1;">
						<p style="margin: 0;">Ward No.<br><b>${data.ward || ''}</b></p>
					</div>
				</div>

				<hr class="my-3"/>
				<p style="font-weight: bold; font-size: 1.1rem;">Applied For</p>

				<div style="display: flex; gap: 2rem;">
					<div style="flex: 1;">
						<p>Service<br><b>${data.service || ''}</b></p>
					</div>
					<div style="flex: 1;">
						<p>Sub Service<br><b>${data.type_of_service || ''}</b></p>
					</div>
				</div>

				<div style="display: flex; gap: 2rem;">
					<div style="flex: 1;">
						<p>Service Required Date<br><b>${data.service_required_date || ''}</b></p>
					</div>
				</div>

				<p>Service Reason<br><b>${data.service_reason || ''}</b></p><br>

				${remarksField}

				<hr class="my-3"/>
				<p>Total Service Charge: <b>₹ ${data.total_service_charges || 0}</b></p>
				<hr class="my-3"/>
				${actionButtons}
			</div>
		`;

		$('#side_drawer_popup').html(drawerHtml);
		$('#drawer-overlay').fadeIn();

		// Handle Payment Desk button click
		$(document).on('click', '#go-to-payment-btn', function () {
			const appNo = $("#sidebar-drawer h1").data('app'); 
			if (!appNo) {
				frappe.msgprint("Request number is missing.");
				return;
			}

			const TARGET = "Services On Request Cash Desk";

			cashDeskData = {
				application_id: appNo,
				service_name: "Request for Water Tanker Supply",
			}

			frappe.new_doc(TARGET, cashDeskData);

			// // Fetch the application document
			// frappe.db.get_doc("Request for Water Tanker Supply", appNo) 
			// 	.then(appDoc => {
			// 		const cashDeskData = {
			// 			application_id: appNo,
			// 			application_datetime: appDoc.creation,
			// 			type_of_service: appDoc.type_of_service,
			// 			service_name: appDoc.doctype, 
			// 			applicant_name: appDoc.applicant_name,
			// 			mobile_number: appDoc.mobile_number,
			// 			user_id: appDoc.user_id,
			// 			service_required_date: appDoc.service_required_date,
			// 			address: appDoc.address,
			// 			static_amount: appDoc.static_amount,
			// 			total_amount: appDoc.total_amount
			// 		};

			// 		frappe.db.get_list(TARGET, {
			// 			filters: { application_id: appNo },
			// 			fields: ["name"],
			// 			limit: 1
			// 		}).then(res => {
			// 			if (res.length) {
			// 				frappe.set_route("Form", TARGET, res[0].name);
			// 			} else {
			// 				frappe.new_doc(TARGET, cashDeskData);
			// 			}
			// 		}).catch(err => {
			// 			console.error("Error checking Cash Desk record:", err);
			// 			frappe.msgprint("Something went wrong while opening Payment Desk.");
			// 		});

			// 	}).catch(err => {
			// 		console.error("Error fetching application doc:", err);
			// 		frappe.msgprint("Request No. found.");
			// 	});
		});
	}

	// Application click handler
	$(document).on('click', '.application-link', function (e) {
		const appNo = $(this).data('app');
		const rowStatus = $(this).closest('tr').find('td:last').text().trim();


		e.preventDefault();
		frappe.call({
			method: "citizen_services.water_tanker.page.water_tanker_action_.water_tanker_action_.wt_get_application_details_sidebar",
			args: { application_no: appNo },
			callback: function (r) {
				if (r.message) openSideDrawer(r.message);
				else frappe.msgprint("Request No. found.");
			}
		});
	});

	// Close drawer
	$(document).on('click', '#close-drawer', function () {
		$('#side_drawer_popup').empty();
		$('#drawer-overlay').fadeOut();
	});

	// Approve / Reject logic
	function getRemarksIfEditable() {
		const remarksField = $('#remarks_input');
		if (remarksField.prop('readonly')) return remarksField.val(); // allow empty
		const val = remarksField.val().trim();
		if (!val) {
			frappe.msgprint("Please enter remarks.");
			throw new Error("Remarks required");
		}
		return val;
	}

	// Approved
	$(document).on("click", "#approve-btn", function () {
		try {
			const remarks = getRemarksIfEditable();
			const appNo = $("#sidebar-drawer h1").data('app');
			frappe.call({
				method: "citizen_services.water_tanker.page.water_tanker_action_.water_tanker_action_.wt_update_application_status",
				args: {
					application_no: appNo,
					new_status: "Approved",
					remarks: remarks
				},
				callback: function (r) {
					if (r.message.status === "success") {
						const success_dialog = new frappe.ui.Dialog({
							title: '',
							size: 'small',
							primary_action_label: '',
							fields: [
								{
									fieldname: 'html_content',
									fieldtype: 'HTML',
									options: `
										<div style="text-align: center; padding: 1.5rem;">
											<div style="margin-bottom: 1rem;">
												<div style="display: inline-flex; align-items: center; justify-content: center; width: 60px; height: 60px; background-color: #22c55e; border-radius: 9999px; margin: 0 auto;">
													<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="white" style="width: 32px; height: 32px;">
														<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
													</svg>
												</div>
											</div>
											<h3 style="color: #22c55e; font-size: 1.25rem; margin-bottom: 0.5rem;">Approved</h3>
											<p style="font-weight: 600;">Request No. ${appNo}</p>
											<p>Request has been accepted and is currently awaiting payment.</p>
											<div style="margin-top: 10px;">
												<a href="/app/water-tanker" style="text-decoration: underline; color: #0645AD;">Return to Home</a>
											</div>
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
		} catch {}
	});


	// Rejeted
	$(document).on("click", "#reject-btn", function () {
		try {
			const remarks = getRemarksIfEditable();
			const appNo = $("#sidebar-drawer h1").data('app');
			frappe.call({
				method: "citizen_services.water_tanker.page.water_tanker_action_.water_tanker_action_.wt_update_application_status",
				args: {
					application_no: appNo,
					new_status: "Rejected",
					remarks: remarks
				},
				callback: function (r) {
					if (r.message.status === "success") {
						const rejection_dialog = new frappe.ui.Dialog({
							title: '', 
							size: 'small',
							primary_action_label: '', 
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
											<p style="font-weight: 600;">Request No.${appNo}</p>
											<p>Request has been rejected</p>
											<div style="margin-top: 10px;">
												<a href="/app/water-tanker" style="text-decoration: underline; color: #1d4ed8;">Return to Home</a>
											</div>
										</div>
									`
								}
							]
						});
						setTimeout(() => {
							rejection_dialog.$wrapper.find('.modal-header').hide();
						}, 100);

						// Show the dialog
						rejection_dialog.show();


						$('#side_drawer_popup').empty();
						$('#drawer-overlay').fadeOut();
					}
				}
			});
		} catch {}
	});


	// Completed
	$(document).on("click", "#complete-btn", function () {
		try {
			const completionRemarks = $("#completion_remarks_input").val().trim();
			const appNo = $("#sidebar-drawer h1").data('app');

			if (!completionRemarks) {
				frappe.msgprint("Please enter completion remarks.");
				return;
			}

			frappe.call({
				method: "citizen_services.water_tanker.page.water_tanker_action_.water_tanker_action_.wt_update_application_status",
				args: {
					application_no: appNo,
					new_status: "Completed",
					complete_remark: completionRemarks   
				},

				callback: function (r) {
					if (r.message.status === "success") {
						const success_dialog = new frappe.ui.Dialog({
							title: '',
							size: 'small',
							primary_action_label: '',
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
											<h3 style="color: #174897; font-size: 1.25rem; margin-bottom: 0.5rem;">Completed</h3>
											<p style="font-weight: 600;">Request No. ${appNo}</p>
											<p>Request has been successfully completed.</p>
											<div style="margin-top: 10px;">
												<a href="/app/water-tanker" style="text-decoration: underline; color: #0645AD;">Return to Home</a>
											</div>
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
		} catch {}
	});


	// Search
	$('#search_btn').on('click', function () {
		const app_no = $('#application_no').val().trim();
		const applicant_name = $('#applicant_name').val().trim();
		const mobile_number = $('#mobile_number').val().trim();

		if (!app_no && !applicant_name && !mobile_number) {
			return frappe.msgprint("Please enter at least one search criteria.");
		}

		frappe.call({
			method: "citizen_services.water_tanker.page.water_tanker_action_.water_tanker_action_.wt_get_action_item_details",
			args: {
				application_no: app_no || null,
				applicant_name: applicant_name || null,
				mobile_number: mobile_number || null
			},
			callback: function (r) {
				if (!r.message || r.message.length === 0) {
					return frappe.msgprint("No data found.");
				}

				renderTable('search_result_container', r.message, true);
				$('#latest_result_section').hide();
			}
		});
	});


	// Clear
	$('#clear_btn').on('click', function () {
		$('#application_no').val('');
		$('#applicant_name').val('');
		$('#mobile_number').val('');

		$('#search_result_container').empty();
		$('#latest_result_section').show();
	});

	// Load latest applications
	frappe.call({
		method: "citizen_services.water_tanker.page.water_tanker_action_.water_tanker_action_.wt_get_latest_action_items",
		callback: function (r) {
			if (r.message && r.message.length > 0) {
				allData = r.message;   
				showPage(1);           
			}
		}
	});



	function getStatusColorClass(status) {
		const colorMap = {
			"Pending": "status-pending",
			"Payment Due": "status-pending",
			"Approved": "status-approved",
			"Rejected": "status-rejected",
			"Payment Received": "status-blue",
			"Payment Done": "status-blue",
			"In Progress": "status-progress",
			"Completed": "status-blue"
		};
		return colorMap[status] || "status-default";
	}
	



};



