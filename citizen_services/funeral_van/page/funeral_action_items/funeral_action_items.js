frappe.pages['funeral-action-items'].on_page_load = function (wrapper) {
    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Funeral Action Items',
        single_column: true
    });

    setTimeout(() => {
        let $actions_area = $(wrapper).find('.page-head-content .page-actions .standard-actions');

        $actions_area.prepend(`
            <div class="custom-btn-group flex gap-2 mr-3">
                <button class="btn btn-primary btn-sm" id="cash-desk">
                    💸 Cash Desk
                </button>
                <button class="btn btn-primary btn-sm" id="new-registration">
                    ➕ New Request
                </button>
            </div>
        `);

        $(wrapper).find('#cash-desk').on('click', function() {
            frappe.set_route("app", "sor-cash-desk");
            window.location.reload();
        });

        $(wrapper).find('#new-registration').on('click', function() {
            frappe.set_route("app", "funeral-van", "new-funeral-van");
        });
    }, 100);

    $(page.body).append(`
        <div id="search_container" style="margin-bottom: 20px;">
            <h5>Search Criteria</h5>
            <div style="display:flex; gap:10px; align-items:center;">
                <input type="text" id="search_application_no" 
                       class="form-control" 
                       placeholder="Enter Application No." 
                       style="max-width: 250px;" />
                <button class="btn btn-primary" id="btn_search">Search</button>
                <button class="btn btn-danger" id="btn_clear">Clear</button>
            </div>
        </div>
        <div id="task_table_container">
            <table class="table table-bordered table-condensed" id="task_table"></table>
        </div>
    `);

    $("<style>").html(`
        /* Overlay */
        .fv-overlay { 
            position: fixed; 
            top:0; left:0; 
            width: calc(100% - 500px); 
            height:100%; 
            background:rgba(0,0,0,0.5); 
            z-index:1499; 
        }
        /* Drawer */
        .fv-drawer { 
            position: fixed; 
            right:-500px; 
            top:0; height:100%; width:500px; 
            background:#fff; 
            box-shadow:-2px 0 10px rgba(0,0,0,0.1); 
            z-index:1500; overflow-y:auto; 
            padding:20px; transition: right 0.3s ease; 
        }
        .fv-drawer.open { right:0; }
        .fv-drawer-header { display:flex; justify-content:space-between; align-items:center; margin-bottom:15px; }
        .fv-close { cursor:pointer; font-size:20px; }
        .fv-app-no { font-size:14px; color:#555; }
        .fv-app-no-value { font-size:30px; font-weight:700; margin-right:10px; display:inline-block; }
        .fv-badge { font-size:13px; padding:4px 12px; border-radius:20px; font-weight:600; vertical-align:middle; }
        .status-pending { background:#fef3c7; color:#b45309; }
        .status-approved { background:#dcfce7; color:#15803d; }
        .status-completed { background:#dbeafe; color:#1d4ed8; }
        .fv-section { margin-bottom:15px; }
        .fv-gridd { display:flex; margin-bottom:6px; }
        .fv-gridd .fv-field { display:flex; align-items:baseline; gap:6px; font-weight:400 !important; }
        .fv-gridd .fv-field strong { display:inline !important; margin:0; font-weight:600; color:#444; }
        .fv-gridd .fv-field span { display:inline; font-weight:700; color:#111; }
        .fv-grid { display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:10px; }
        .fv-field strong { display:block; font-weight:600; margin-bottom:3px; font-size:13px; color:#444; }
        .fv-field { font-size:14px; color:#111; font-weight:bold }
        hr { border:0; border-top:1px solid #eee; margin:15px 0; }
        h4 { font-size:16px; font-weight:600; margin-bottom:10px; color:#222; }
        .fv-remarks label { font-size:14px; font-weight:600; color:#ff6347; margin-bottom:5px; display:block; }
        .fv-remarks textarea { width:100%; padding:8px; border:1px solid #ccc; border-radius:6px; resize:vertical; }
        .fv-remarks .readonly-remarks { background:#f9f9f9; padding:10px; border-radius:6px; border:1px solid #eee; color:#333; }
        .fv-actions { display:flex; gap:10px; margin-top:20px; }
        .fv-btn { padding:8px 16px; border:none; border-radius:6px; cursor:pointer; font-weight:600; }
        .fv-btn-payment { background-color:#007bff; color:#fff; }
        .fv-btn-payment:hover { background-color:#0069d9; }
        .fv-btn-complete { background-color:#28a745; color:#fff; }
        .fv-btn-complete:hover { background-color:#218838; }
        .fv-btn-approve { background-color:#218838; color:#fff; }
        .fv-btn-approve:hover { background-color:#1f7a34; }
        .fv-btn-default { background-color:#ef4444; color:#fff; }
        .fv-btn-default:hover { background-color:#dc2626; }
        /* popup styles */
        .fv-popup-overlay {
            position: fixed;
            top: 0; left: 0;
            width: 100%; height: 100%;
            background: rgba(0, 0, 0, 0.4);
            display: flex;
            justify-content: center;
            align-items: center;
            z-index: 3000;
        }
        .fv-popup-box {
            background: #fff;
            border-radius: 10px;
            padding: 30px 40px;
            width: 380px;
            text-align: center;
            box-shadow: 0 5px 20px rgba(0,0,0,0.2);
            animation: fadeIn 0.25s ease-in-out;
            position: relative;
        }
        .fv-popup-close {
            position: absolute;
            top: 10px;
            right: 15px;
            font-size: 20px;
            color: #555;
            cursor: pointer;
            font-weight: bold;
        }
        .fv-popup-icon {
            background: #1d4ed8;
            width: 60px;
            height: 60px;
            border-radius: 50%;
            display: flex;
            justify-content: center;
            align-items: center;
            margin: 0 auto 15px;
        }
        .fv-popup-icon svg { width: 30px; height: 30px; stroke: #fff; stroke-width: 2; fill: none; }
        .fv-popup-title { color: #1d4ed8; font-size: 20px; font-weight: 700; margin-bottom: 10px; }
        .fv-popup-request { font-size: 14px; font-weight: 600; color: #333; margin-bottom: 8px; }
        .fv-popup-message { font-size: 13px; color: #444; margin-bottom: 15px; }
        .fv-popup-link { color: #1d4ed8; text-decoration: underline; font-weight: 500; cursor: pointer; font-size: 13px; }
        @keyframes fadeIn {
            from { opacity: 0; transform: scale(0.9); }
            to { opacity: 1; transform: scale(1); }
        }
    `).appendTo("head");

    window._applications = [];
    fetchApplications();

    function fetchApplications() {
        frappe.call({
            method: "citizen_services.funeral_van.page.funeral_action_items.fv_get_all_action",
            callback: function (response) {
                if (response.message && response.message.success && Array.isArray(response.message.data)) {
                    window._applications = response.message.data;
                    populateTaskTable(response.message.data);
                } else {
                    showNoData();
                }
            },
            error: function () { showNoData(); }
        });
    }

    function showNoData() {
        $("#task_table").html("<p>No Pending applications found.</p>");
    }

    function formatToReadableDate(dateStr) {
        var date = new Date(dateStr);
        return isNaN(date) ? "-" : date.toLocaleDateString('en-US', { year:'numeric', month:'long', day:'numeric' });
    }

    function getWorkflowBadgeClass(state) {
        if (!state) return "status-pending";
        state = state.toLowerCase();
        if (state === "approved" || state === "in progress") return "status-approved";
        if (state === "payment received" || state === "completed") return "status-completed";
        return "status-pending";
    }

    function populateTaskTable(applications) {
        var html = `
            <table>
                <thead>
                    <tr>
                        <th>Application No.</th>
                        <th>Applicant Name</th>
                        <th>Mobile Number</th>
                        <th>City</th>
                        <th>Address</th>
                        <th>Application Date</th>
                        <th>Service Date</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
        `;

        $.each(applications, function (_, app) {
            html += `
                <tr>
                    <td><a href="#" class="open-doc-link" data-doctype="Funeral Van" data-name="${app.name}">${app.name}</a></td>
                    <td>${app.full_name || '-'}</td>
                    <td>${app.mobile_number || '-'}</td>
                    <td>${app.city || '-'}</td>
                    <td>${app.address || '-'}</td>
                    <td>${formatToReadableDate(app.application_date)}</td>
                    <td>${formatToReadableDate(app.service_date)}</td>
                    <td><span class="fv-badge ${getWorkflowBadgeClass(app.workflow_state)}">${app.workflow_state || "-"}</span></td>
                </tr>
            `;
        });

        html += `</tbody></table>`;
        $("#task_table").html(html);

        $(".open-doc-link").on("click", function (e) {
            e.preventDefault();
            var doctype = $(this).data("doctype");
            var docname = $(this).data("name");

            frappe.db.get_doc(doctype, docname).then(function (doc) {
                showApplicationDrawer(doc);
            });
        });
    }

    function showApplicationDrawer(doc) {
        $(".fv-drawer, .fv-overlay").remove();

        var drawerHTML = `
            <div class="fv-overlay"></div>
            <div class="fv-drawer">
                <div class="fv-drawer-header">
                    <div>
                        <div class="fv-app-no">Application No.</div>
                        <div class="fv-app-no-value">${doc.name}</div>
                        <span class="fv-badge ${getWorkflowBadgeClass(doc.workflow_state)}">${doc.workflow_state}</span>
                    </div>
                    <span class="fv-close">&times;</span>
                </div>
                <div class="fv-content">
                    <div class="fv-section">
                        <div class="fv-gridd">
                            <div class="fv-field" id="ulb-field">
                                <strong>City/ULB :- </strong><span>...Loading</span>
                            </div>
                        </div>
                        <div class="fv-gridd">
                            <div class="fv-field">
                                <strong>Applicant Name :- </strong>
                                <span>${doc.first_name || ""} ${doc.last_name || ""}</span>
                            </div>
                        </div>
                    </div>
                    <div class="fv-section">
                        <div class="fv-grid">
                            <div class="fv-field"><strong>Mobile No.</strong> ${doc.mobile_number || "-"}</div>
                            <div class="fv-field"><strong>Address</strong> ${doc.address || "-"}, ${doc.city || ""}
                                                                               <br>Ward-${doc.ward || "-"}, Pin-${doc.pin_code || "-"}</div>
                            <div class="fv-field"><strong>Relation With Deceased</strong> ${doc.relation_with_deceased || "-"}</div>

                        </div>
                    </div>
                    <hr>
                    <h4>Applied For</h4>
                    <div class="fv-grid">
                        <div class="fv-field"><strong>Landmark</strong> ${doc.landmark || "-"}</div>
                        <div class="fv-field"><strong>Service</strong> ${doc.service || "-"}</div>
                    </div>
                    <div class="fv-grid">
                        <div class="fv-field"><strong>Service Required Date</strong> ${formatToReadableDate(doc.service_required_date)}</div>
                        <div class="fv-field"><strong>Ward</strong> Ward-${doc.ward || "-"}</div>
                    </div>
                    <div class="fv-section fv-remarks">
                        <label><strong>Remarks*</strong></label>
                        ${doc.workflow_state && (["approved", "completed", "rejected"].includes(doc.workflow_state.toLowerCase())) 
                            ? `<div class="readonly-remarks">${doc.remarks || "-"}</div>`
                            : `<textarea id="remarks_box" placeholder="Enter remarks"></textarea>`}
                    </div>
                    <div class="fv-actions" id="fv-actions"></div>
                </div>
            </div>
        `;
        $("body").append(drawerHTML);
        setTimeout(() => $(".fv-drawer").addClass("open"), 50);

        $(".fv-close, .fv-overlay").on("click", () => $(".fv-drawer, .fv-overlay").remove());

        if (doc.ulb_city_code) {
            frappe.db.get_value("ULB", { ulb_code: doc.ulb_city_code }, "ulb_name").then(r => {
                $("#ulb-field span").text(r.message ? r.message.ulb_name : "-");
            });
        } else $("#ulb-field span").text("-");

        renderWorkflowButtons(doc);
    }

    function renderWorkflowButtons(doc) {
        frappe.call({
            method: "frappe.model.workflow.get_transitions",
            args: { doc: doc },
            callback: function (res) {
                let actions = res.message || [];
                let actionButtons = "";

                if (actions.length === 0) {
                    $("#fv-actions").html("");
                    return;
                }

                actions.forEach(action => {
                    if (doc.workflow_state == "Approved" && action.action === "Approve") {
                        actionButtons += `<button class="fv-btn fv-btn-payment">Go to Payment Desk</button>`;
                    } 
                    else if (action.action === "Complete") {
                        actionButtons += `<button class="fv-btn fv-btn-action fv-btn-complete" data-action="${action.action}">${action.action}</button>`;
                    } 
                    else if (action.action == "Approve") {
                        actionButtons += `<button class="fv-btn fv-btn-action fv-btn-approve" data-action="${action.action}">${action.action}</button>`;
                    }
                    else {
                        actionButtons += `<button class="fv-btn fv-btn-action fv-btn-default" data-action="${action.action}">${action.action}</button>`;
                    }
                });

                $("#fv-actions").html(actionButtons);
                $(document).off("click", ".fv-btn-payment").on("click", ".fv-btn-payment", function(e) {
                    e.preventDefault();
                    $(".fv-drawer, .fv-overlay").remove();

                    let fullname = [
                        (doc.first_name || "").trim(),
                        (doc.middle_name || "").trim(),
                        (doc.last_name || "").trim()
                    ].join(" ").replace(/\s+/g, " ").trim();

                    frappe.model.with_doctype("Services On Request Cash Desk", function() {
                        let new_doc = frappe.model.get_new_doc("Services On Request Cash Desk");

                        new_doc.application_id = doc.name;
                        new_doc.ulb_city_code = doc.ulb_city_code || "";
                        new_doc.application_datetime = doc.creation;
                        new_doc.service_name = "Funeral Van";
                        new_doc.applicant_name = fullname;
                        new_doc.mobile_number = doc.mobile_number || "";
                        new_doc.user_id = frappe.session.user || "";
                        new_doc.service_required_date = doc.service_required_date || "";
                        new_doc.address = doc.address || "";
                        new_doc.mode_of_collection= "ULB";
                        new_doc.email_address = doc.email || "";
                        new_doc.static_amount = doc.total_service_charge;
                        new_doc.total_amount = doc.total_service_charge;

                        frappe.set_route("Form", "Services On Request Cash Desk", new_doc.name);
                    });
                });

                $(document).off("click", ".fv-btn-action").on("click", ".fv-btn-action", function () {
                    let action = $(this).data("action");
                    let remarks = $("#remarks_box").length ? $("#remarks_box").val().trim() : (doc.remarks || "");

                    if (!remarks) {
                        showPopup("Error", doc.name, "Remarks are mandatory to perform this action.", null);
                        return;
                    }
                    frappe.call({
                        method: "frappe.client.set_value",
                        args: {
                            doctype: "Funeral Van",
                            name: doc.name,
                            fieldname: { remarks: remarks }
                        },
                        callback: function () {
                            frappe.call({
                                method: "frappe.model.workflow.apply_workflow",
                                args: { doc: doc, action: action },
                                callback: function (r) {
                                    if (!r.exc) {
                                        let msg =
                                            action === "Reject"
                                                ? "Request rejected successfully."
                                                : action === "Approve"
                                                ? "Request approved successfully."
                                                : "Request processed successfully.";

                                        showPopup(action, doc.name, msg, "app/funeral-van-(hearse)");

                                        $(".fv-drawer").remove();
                                        fetchApplications();
                                    } else {
                                        showPopup("Error", doc.name, r.exc, null);
                                    }
                                }
                            });
                        }
                    });
                });
            }
        });
    }

    function showPopup(title, requestNo, message, redirectTo = null) {
        $(".fv-popup-overlay").remove();

        const popupHTML = `
        <div class="fv-popup-overlay">
            <div class="fv-popup-box">
                <div class="fv-popup-close" id="fv-popup-close">×</div>
                <div class="fv-popup-icon">
                    <svg viewBox="0 0 24 24">
                        <path d="M20 6L9 17l-5-5" stroke="#fff" stroke-width="2" fill="none" />
                    </svg>
                </div>
                <div class="fv-popup-title">${title}</div>
                <div class="fv-popup-request">Request No. ${requestNo}</div>
                <div class="fv-popup-message">${message}</div>
                <div class="fv-popup-link" id="fv-popup-home">Return to Home</div>
            </div>
        </div>
    `;

        $("body").append(popupHTML);

        $("#fv-popup-close").on("click", function() { $(".fv-popup-overlay").remove();
            setTimeout(() => {
             window.location.reload();
                }, 500);
         });

        $("#fv-popup-home").on("click", function() {
            $(".fv-popup-overlay").remove();
            setTimeout(() => {
                    window.location.reload();
                }, 500);
            
            frappe.set_route("app", "funeral-van-(hearse)");
        });
    }

    $("#btn_search").on("click", function () {
        let query = $("#search_application_no").val().trim();
        if (!query) {
            populateTaskTable(window._applications);
            return;
        }
        let filtered = window._applications.filter(app => (app.name || "").toLowerCase().includes(query.toLowerCase()));
        populateTaskTable(filtered);
    });

    $("#btn_clear").on("click", function () {
        $("#search_application_no").val("");
        populateTaskTable(window._applications);
    });
};
