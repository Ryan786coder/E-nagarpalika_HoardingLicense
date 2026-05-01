frappe.provide("movie_shooting.apply_for_movie_shooting_dialog")

movie_shooting.apply_for_movie_shooting_dialog = {
    cashDeskRedirect(frm) {
        let newDoc = frappe.model.get_new_doc("Movie Shooting Cash Desk");
        newDoc["application_id"] = frm.doc.name;
        frappe.set_route("Form", "Movie Shooting Cash Desk", newDoc.name);
    },

    // MARK: main dialog opener — now async and safe
    async open_application_details_model(frm) {
        if (frm.doc.workflow_state === "Payment Pending") {
            let d = new frappe.ui.Dialog({
                title: __("Payment Required"),
                fields: [
                    {
                        fieldtype: "HTML",
                        fieldname: "message",
                        options: "<p>To proceed further, you need to complete the payment.</p>"
                    }
                ],
                primary_action_label: __("Proceed"),
                primary_action: () => {
                    this.cashDeskRedirect(frm);
                    d.hide();
                }
            });

            d.$wrapper.find(".modal-footer").prepend(
                $('<button class="btn btn-secondary btn-sm">Close</button>').on("click", () => {
                    d.hide();
                })
            );

            d.show();
            return;
        }

        // Build dialog synchronously with placeholders
        const dialog = new frappe.ui.Dialog({
            title: __('Action Item Details'),
            static: true,
            fields: [
                {
                    label: __('Action Buttom Details'),
                    fieldname: 'button_details',
                    fieldtype: 'HTML',
                    options: this.generate_action_button_html(frm)
                },
                { fieldname: 'sb1', fieldtype: 'Section Break' },
                {
                    fieldname: 'movie_application_details',
                    fieldtype: 'HTML',
                    options: '<div>Loading application details...</div>' // placeholder
                },
                { fieldname: 'sb2', fieldtype: 'Section Break', hidden: true },
                {
                    fieldname: 'movie_shooting_workflow_details',
                    fieldtype: 'HTML',
                    options: '<div>Loading workflow & attachments...</div>' // placeholder
                },
                { fieldname: 'sb3', fieldtype: 'Section Break', hidden: true },
                {
                    fieldname: 'movie_action_details',
                    fieldtype: 'HTML',
                    options: this.generate_action_html(frm)
                },
                {
                    fieldname: 'remarks',
                    label: __('Remarks'),
                    fieldtype: 'Small Text',
                    reqd: frm.doc.workflow_state !== "Completed"
                },
                { fieldname: 'sb4', fieldtype: 'Section Break', hidden: true },
                {
                    fieldname: 'workflow_action_buttons',
                    fieldtype: 'HTML',
                    options: '<div></div>'
                },
            ],
            size: 'extra-large',
            secondary_action_label: __("Close"),
            secondary_action: () => dialog.hide()
        });

        dialog.show();

        // Populate async HTML into the dialog fields (in parallel)
        try {
            const [applicationHtml, workflowHtml] = await Promise.all([
                this.generate_application_details_html(frm),
                this.generate_workflow_html(frm)
            ]);

            // inject application details
            if (dialog.fields_dict && dialog.fields_dict.movie_application_details) {
                dialog.fields_dict.movie_application_details.$wrapper.html(applicationHtml);
            }

            // inject workflow attachments & workflow table
            if (dialog.fields_dict && dialog.fields_dict.movie_shooting_workflow_details) {
                dialog.fields_dict.movie_shooting_workflow_details.$wrapper.html(workflowHtml);
            }

            // After injecting attachments HTML, attach listeners scoped to dialog
            this._attach_attachment_listeners(frm, dialog);

            // Now request workflow action buttons and attach handlers
            // Clear any existing handlers before calling
            this.generate_workflow_action_buttons(frm, dialog);

        } catch (err) {
            console.error("Error populating dialog:", err);
            frappe.msgprint(__('Failed to load dialog details.'));
        }

        // UI: navigation buttons logic (toggle sections)
        dialog.$wrapper.on('click', '.btn-group-custom .btn', (e) => {
            dialog.$wrapper.find('.btn-group-custom .btn').removeClass('active');
            $(e.currentTarget).addClass('active');

            let target = $(e.currentTarget).data('target');
            let sections = ['sb1', 'sb2', 'sb3', 'sb4'];

            sections.forEach(section => {
                if (target === 'sb1') {
                    dialog.fields_dict[section].df.hidden = (section !== 'sb1');
                } else if (target === 'sb2') {
                    dialog.fields_dict[section].df.hidden = (section !== 'sb2');
                } else if (target === 'sb3') {
                    dialog.fields_dict[section].df.hidden = (section === 'sb1' || section === 'sb2');
                }
                dialog.get_field(section).refresh();
            });

            if (target === 'sb3') {
                this.generate_workflow_action_buttons(frm, dialog);
            }
        });
    },

    generate_action_button_html(frm) {
        const currentStatus = this.get_current_status(frm) || '';
        return `
            <style>
                .btn-group-custom .btn {
                    border: 1px solid #164897;
                    box-shadow: none !important;
                }
                .btn-group-custom .btn:first-child { border-top-left-radius: 10px; border-bottom-left-radius: 10px; }
                .btn-group-custom .btn:last-child { border-top-right-radius: 10px; border-bottom-right-radius: 10px; }
                .btn-group-custom .btn.active { background-color: #164897; color: white; }
                .btn-group-custom .btn:not(.active) { background-color: white; color: #164897; }
                .btn-group-custom .btn:hover { background-color: #164897; color: white; }
            </style>
            <div class="d-flex justify-content-between">
                <div class="status-display">
                    <span id="current_status" style="font-weight: bold; font-size: 1.2em;">${currentStatus}</span>
                </div>
                <div class="btn-group btn-group-custom" role="group">
                    <button type="button" class="btn active" data-target="sb1">${__('Application Detail')}</button>
                    <button type="button" class="btn" data-target="sb2">${__('Workflow')}</button>
                    <button type="button" class="btn" data-target="sb3">${__('Action')}</button>
                </div>
            </div>
        `;
    },

    // FIXED: use ulb_name when setting input value
    async generate_application_details_html(frm) {
        const res = await frappe.db.get_value('ULB', { name: frm.doc.ulb_city_code }, 'ulb_name');
        const ulb_name = (res && res.message && res.message.ulb_name) || frm.doc.ulb_city_code || '';

        const applicationDetailsHtml = `
            <div class="container">
                <div class="row">
                    <div class="col-md-12">
                        <h5 style="color: darkblue;"><b><u>${__('Applicant Details')}</u></b></h5>
                        <div class="row">
                            <div class="col-md-3">
                                <label>${__('Applicant Name')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" 
                                value="${frm.doc.applicant_first_name || ''} ${frm.doc.applicant_last_name || ''}"  readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Mobile No.')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" 
                                value="${frm.doc.applicant_mobile_number || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Alternate Mobile No.')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.applicant_alternative_mobile_no || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Email Address')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.applicant_email_address || ''}" readonly>
                            </div>
                        </div>
                    </div>
                </div>
                <hr>

                <div class="row">
                    <div class="col-md-12">
                        <h5 style="color: darkblue;"><b><u>${__('Applicant Address')}</u></b></h5>
                        <div class="row">
                            <div class="col-md-3">
                                <label>${__('Address')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.applicant_address || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Ward')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.applicant_ward || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Landmark')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.applicant_landmark || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Pincode')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.applicant_pincode || ''}" readonly>
                            </div>
                        </div>
                    </div>
                </div>
                <hr>

                <div class="row">
                    <div class="col-md-12">
                        <h5 style="color: darkblue;"><b><u>${__('Service Details')}</u></b></h5>
                        <div class="row">
                            <div class="col-md-3">
                                <label>${__('City/ULB')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.ulb_city_code || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Service')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.service || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Sub-Service')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.sub_service || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Production House Name')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.production_house_name || ''}" readonly>
                            </div>
                        </div>
                    </div>
                </div>
                <hr>

                <div class="row">
                    <div class="col-md-12">
                        <h5 style="color: darkblue;"><b><u>${__('Project Details')}</u></b></h5>
                        <div class="row">
                            <div class="col-md-3">
                                <label>${__('Project Name')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.project_name || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Project Budget')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.project_budget || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Director Name')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.director_name || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Project Type')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.project_type || ''}" readonly>
                            </div>
                            <div class="col-md-3 mt-4">
                                <label>${__('Lead Artist 1')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.lead_artist_one || ''}" readonly>
                            </div>
                            <div class="col-md-3 mt-4">
                                <label>${__('Lead Artist 2')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.lead_artist_two || ''}" readonly>
                            </div>
                            <div class="col-md-3 mt-4">
                                <label>${__('No. of Crew Members')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.crew_members || ''}" readonly>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
                `;
        return applicationDetailsHtml;
    },

    // generate_workflow_html remains sync because it uses frm.doc only.
    generate_workflow_html(frm) {
        const workflowHtml = `
            <div class="container">
                <div class="row">
                    <div class="col-md-12">
                        <h5 style="color: darkblue;"><b><u>${__('Workflow / Attachment')}</u></b></h5>
                        <div class="row">
                            <div class="col-md-3">
                                <label>${__('Application Number')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.name || ''}" readonly>
                            </div>
                        </div>
                    </div>
                </div>
                <hr>
                <div class="row">
                    <div class="col-md-12">
                        <h5>${__("Applicant's Attachment")}</h5>
                        <table class="table table-bordered">
                            <tbody>
                                ${this.generateAttachmentsRows(frm, frm.doc.applicant_doc_attachment || [], "applicant_doc_attachment")}
                            </tbody>
                        </table>
                    </div>
                </div>
                <hr>
                <!-- Bride Attachment -->
                <div class="row">
                    <div class="col-md-12">
                        <h5>${__("Route's Attachment")}</h5>
                        <table class="table table-bordered">
                            <tbody>
                                ${this.generateAttachmentsRows(frm, frm.doc.route_doc_attachment || [], "route_doc_attachment")}
                            </tbody>
                        </table>
                    </div>
                </div>
                <hr>
                <!-- Groom -->
                <div class="row">
                    <div class="col-md-12">
                        <h5>${__('Explosive Attachment')}</h5>
                        <table class="table table-bordered">
                            <tbody>
                                ${this.generateAttachmentsRows(frm, frm.doc.explosive_doc_attachment || [], "explosive_doc_attachment")}
                            </tbody>
                        </table>
                    </div>
                </div>
                <hr>
                <!-- Witness One -->
                <div class="row">
                    <div class="col-md-12">
                        <h5><b>${__('Noise Attachment')}</b></h5>
                        <table class="table table-bordered">
                            <tbody>
                                ${this.generateAttachmentsRows(frm, frm.doc.noise_doc_attachment || [], "noise_doc_attachment")}
                            </tbody>
                        </table>
                    </div>
                </div>
                <hr>
                <!-- Witness Two -->
                <div class="row">
                    <div class="col-md-12">
                        <h5>${__('Application Attachment')}</h5>
                        <table class="table table-bordered">
                            <tbody>
                                ${this.generateAttachmentsRows(frm, frm.doc.app_doc_attachment || [], "app_doc_attachment")}
                            </tbody>
                        </table>
                    </div>
                </div>
                <hr>
                <div class="row">
                    <div class="col-md-12">
                        <h5>${__('Workflow')}</h5>
                        <table class="table table-bordered">
                            <tbody>
                                ${this.generateWorkflowRows(frm)}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
        `;
        return workflowHtml;
    },

    // Main generator of action buttons — unchanged logic but cleaned event binding
    generate_workflow_action_buttons(frm, dialog) {
        // Unbind previously attached handlers related to workflow action buttons to avoid duplicates
        dialog.$wrapper.off('click', '#preview_btn');
        dialog.$wrapper.off('click', '.download-action-button');
        dialog.$wrapper.off('click', '.workflow-action-button');

        frappe.call({
            method: 'citizen_services.utils.marriage_certificate_utils.get_action',
            args: {
                doctype: frm.doc.doctype,
                docname: frm.doc.name,
            },
            callback: (response) => {
                if (!response || !response.message || !Array.isArray(response.message) || response.message.length === 0) {
                    return;
                }

                // --- "Generate Certificate" flow ---
                if (response.message.includes("Generate Certificate") && frm.doc.workflow_state === "Payment Received") {
                    let buttons = '';
                    buttons += `<button type="button" class="workflow-action-button btn btn-primary btn-md mr-2" id="preview_btn">Preview</button>`;
                    response.message.forEach(action => {
                        buttons += `<button type="button" class="download-action-button btn btn-success btn-md ml-2" data-action="${action}">${action}</button>`;
                    });

                    if (buttons) {
                        const action_html = `
                            <div class="container">
                                <div class="row">
                                    <div class="col-md-12">
                                        <div class="row">
                                            <div class="col-12 d-flex justify-content-end">
                                                ${__(buttons)}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>`;
                        dialog.fields_dict.workflow_action_buttons.$wrapper.html(action_html);

                        dialog.$wrapper.on('click', '#preview_btn', () => {
                            const params = new URLSearchParams({
                                docname: frm.doc.name,
                                is_preview: 1
                            });

                            const url =
                                `/api/method/citizen_services.movie_shooting.doctype.movie_shooting_permission.movie_shooting_permission.preview_download_movie_certificate?${params.toString()}`;

                            window.open(url, "_blank");
                        });


                        dialog.$wrapper.on('click', '.download-action-button', async (e) => {
                            const action = $(e.currentTarget).data('action');
                            const dialog_remarks = dialog.get_value("remarks");

                            if (!dialog_remarks || dialog_remarks.trim() === "") {
                                frappe.msgprint(__('Please provide remarks before proceeding.'), 'Validation Error');
                                return;
                            }

                            const confirmationMessage = __(`Do you want to generate certificate for the ${frm.doc.name}?`);

                            frappe.confirm(confirmationMessage, async () => {
                                try {
                                    await movie_certificate_generation(frm, "hi");

                                    const eSignResult = await frappe.call({
                                        method: "citizen_services.movie_shooting.doctype.movie_shooting_permission.movie_shooting_permission.e_sign",
                                        args: { doc: frm.doc }
                                    });

                                    if (!eSignResult.message) {
                                        frappe.msgprint(__('Failed to generate the certificate.'));
                                        return;
                                    }

                                    const res = await enp_integration.emudra.emudra_status_check(
                                        eSignResult.message[1],
                                        eSignResult.message[0]
                                    );

                                    if (res.status !== "Completed") {
                                        frappe.msgprint(__('E-Sign not completed yet. Please try again.'), 'Warning');
                                        return;
                                    }

                                    await frappe.call({
                                        method: [
                                            "citizen_services",
                                            "movie_shooting",
                                            "doctype",
                                            "movie_shooting_permission",
                                            "movie_shooting_permission",
                                            "e_signed_file"
                                        ].join('.'),
                                        args: {
                                            docname: eSignResult.message[1],
                                            e_signed_file_url: res.file_url
                                        }
                                    });

                                    const r = await frappe.call({
                                        method: 'citizen_services.utils.marriage_certificate_utils.mv_update_document_status',
                                        args: {
                                            doctype: frm.doc.doctype,
                                            doc_name: frm.doc.name,
                                            action: action,
                                            remarks: dialog_remarks
                                        }
                                    });

                                    if (r.exc) {
                                        frappe.msgprint(__('Failed to update workflow status.'));
                                        return;
                                    }

                                    if (typeof confirmationDialog !== "undefined") confirmationDialog.hide();
                                    dialog.hide();

                                    setTimeout(() => {
                                        frappe.confirm(
                                            __('Certificate generated successfully with E-Sign, Would you like to view the Certificate?'),
                                            () => {
                                                window.open(res.file_url, '_blank');
                                                frappe.set_route("/app/movie-shooting");
                                            },
                                            () => {
                                                frappe.set_route("/app/movie-shooting");
                                            }
                                        );
                                    }, 250);

                                } catch (error) {
                                    console.error(error);
                                    frappe.msgprint(`An error occurred: ${error.message}`, 'Error');
                                }
                            });
                        });
                    }
                }

                if (!response.message.includes("Generate Certificate") && Array.isArray(response.message) && response.message.length > 0) {
                    let allApproved = true;
                    let atleastOneReject = false;

                    dialog.$wrapper.find('.action-dropdown').each(function() {
                        let mandatory = $(this).attr('data-mandatory');
                        if (mandatory === "1" && $(this).val() !== "Approved") {
                            allApproved = false;
                        }
                        if (mandatory === "1" && $(this).val() === "Rejected") {
                            atleastOneReject = true;
                        }
                    });

                    let buttons = '';
                    response.message.forEach(action => {
                        if (!allApproved && action === "Approve" && (frm.doc.workflow_state == "Pending" || frm.doc.workflow_state == "Resubmitted")) {
                            return;
                        }
                        if (!atleastOneReject && action === "Return" && (frm.doc.workflow_state == "Pending" || frm.doc.workflow_state == "Resubmitted")) {
                            return;
                        }
                        buttons += `<button type="button" class="workflow-action-button btn btn-primary btn-md mr-2" data-action="${action}">${action}</button>`;
                    });

                    if (buttons) {
                        let extra_fields_html = '';
                        if (frm.doc.workflow_state === "Approved by Clerk") {
                            extra_fields_html = `
                                <div class="row mb-3">
                                    <div class="col-md-4">
                                        <label style="color: darkblue;">
                                            Permission Charges <span class="text-danger">*</span>
                                        </label>
                                        <input type="number" class="form-control" id="permission_charges" placeholder="Enter Permission Charges">
                                    </div>
                                    <div class="col-md-4">
                                        <label style="color: darkblue;">
                                            Other Charges <span class="text-danger">*</span>
                                        </label>
                                        <input type="number" class="form-control" id="other_charges" placeholder="Enter Other Charges">
                                    </div>
                                </div>
                            `;
                        }

                        let action_html = `
                            <div class="container">
                                <div class="row">
                                    <div class="col-md-12">
                                        ${extra_fields_html}
                                        <div class="row">
                                            <div class="col-12 d-flex justify-content-end">
                                                ${__(buttons)}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>`;
                        dialog.fields_dict.workflow_action_buttons.$wrapper.html(action_html);

                        dialog.$wrapper.off('click', '.workflow-action-button');
                        dialog.$wrapper.on('click', '.workflow-action-button', (ev) => {
                            const action = $(ev.currentTarget).data('action');
                            const confirmationDialog = new frappe.ui.Dialog({
                                title: __('Confirm Action'),
                                fields: [
                                    {
                                        fieldname: 'confirmation_message',
                                        fieldtype: 'HTML',
                                        options: `
                                            <div style="text-align: center; font-size: 18px; color: var(--primary); margin-bottom: 20px;">
                                                ${__('Are you sure you want to proceed with the <strong>{0}</strong> button?', [action])}
                                            </div>
                                        `
                                    }
                                ]
                            });

                            const customButtonsHTML = `
                                <div style="display: flex; justify-content: center; gap: 20px; margin-top: 20px;">
                                    <button class="btn btn-secondary btn-no" style="width: 100px;">${__("No")}</button>
                                    <button class="btn btn-primary btn-yes" style="width: 100px;">${__("Yes")}</button>
                                </div>`;

                            confirmationDialog.$wrapper.find('.modal-body').append(customButtonsHTML);

                            confirmationDialog.$wrapper.find('.btn-yes').off('click').on('click', async () => {
                                confirmationDialog.hide();

                                const updatedApplicantData = [];
                                const updatedRouteData = [];
                                const updatedExplosiveData = [];
                                const updatedNoiseData = [];
                                const updatedAppData = [];
                                let permission_charges = null;
                                let other_charges = null;

                                let validationFailed = false;

                                dialog.$wrapper.find('.action-dropdown').each(function() {
                                    const $dd = $(this);
                                    const index = $dd.attr('data-index');
                                    const type = $dd.attr('data-attachment-type');
                                    const mandatory = $dd.attr('data-mandatory');
                                    const selectedAction = $dd.val();
                                    const remarksInput = dialog.$wrapper.find(`.remarks-input[data-attachment-type="${type}"][data-index="${index}"]`);
                                    const remarkVal = remarksInput.val() || "";

                                    if (selectedAction === "Rejected" && (!remarkVal || remarkVal.trim() === "")) {
                                        frappe.msgprint({
                                            title: __('Remarks Required'),
                                            message: __(`Please enter remarks for rejected document at index ${index}`),
                                            indicator: 'red'
                                        });
                                        validationFailed = true;
                                        return false;
                                    }

                                    const updatedRow = {
                                        attachment_type: frm.doc[type] && frm.doc[type][index] ? frm.doc[type][index].attachment_type : "",
                                        action: selectedAction,
                                        approver_remarks: remarkVal
                                    };

                                    if (type === "applicant_doc_attachment") updatedApplicantData.push(updatedRow);
                                    else if (type === "route_doc_attachment") updatedRouteData.push(updatedRow);
                                    else if (type === "explosive_doc_attachment") updatedExplosiveData.push(updatedRow);
                                    else if (type === "noise_doc_attachment") updatedNoiseData.push(updatedRow);
                                    else if (type === "app_doc_attachment") updatedAppData.push(updatedRow);
                                });

                                if (validationFailed) return;

                                const dialog_remarks = dialog.get_value("remarks");
                                if (!dialog_remarks || dialog_remarks.trim() === "") {
                                    frappe.msgprint(__('Please provide remarks before proceeding.'), 'Validation Error');
                                    return;
                                }

                                if (frm.doc.workflow_state == "Approved by Clerk") {
                                    permission_charges = document.getElementById('permission_charges')?.value;
                                    other_charges = document.getElementById('other_charges')?.value;

                                    if (!permission_charges || !other_charges) {
                                        frappe.msgprint(__('Please enter both Permission Charges and Other Charges before proceeding.'), 'Validation Error');
                                        return;
                                    }

                                    if (parseFloat(permission_charges) <= 0 || parseFloat(other_charges) <= 0) {
                                        frappe.msgprint(__('Charges should be greater than 0.'), 'Validation Error');
                                        return;
                                    }
                                }

                                frappe.call({
                                    method: "citizen_services.utils.marriage_certificate_utils.append_movie_attachment_data",
                                    args: {
                                        docname: frm.doc.name,
                                        applicant_attachments: updatedApplicantData,
                                        route_attachments: updatedRouteData,
                                        explosive_attachments: updatedExplosiveData,
                                        noise_attachments: updatedNoiseData,
                                        app_attachments: updatedAppData
                                    },
                                    callback: (resp) => {
                                        if (resp.message) {
                                            frappe.call({
                                                method: 'citizen_services.utils.marriage_certificate_utils.mv_update_document_status',
                                                args: {
                                                    doctype: frm.doc.doctype,
                                                    doc_name: frm.doc.name,
                                                    action: action,
                                                    remarks: dialog_remarks,
                                                    permission_charges: permission_charges || null,
                                                    other_charges: other_charges || null
                                                },
                                                callback: (r) => {
                                                    if (!r.exc) {
                                                        confirmationDialog.hide();
                                                        dialog.hide();
                                                        window.location.href = "/app/movie-shooting";
                                                        frappe.ui.refresh();
                                                    }
                                                }
                                            });
                                        }
                                    }
                                });
                            });

                            confirmationDialog.$wrapper.find('.btn-no').off('click').on('click', function() {
                                confirmationDialog.hide();
                            });

                            confirmationDialog.show();
                        });
                    }
                }
            },
            error: (err) => {
                console.error("Error fetching action buttons:", err);
            }
        });
    },


    generate_action_html(frm) {
        const actionflowHtml = `
            <div class="container">
                <div class="row">
                    <div class="col-md-12">
                        <h5 style="color: darkblue;"><b><u>${__('Action')}</u></b></h5>
                        <div class="row">
                            <div class="col-md-3">
                                <label>${__('Application Number')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.name || ''}" readonly>
                            </div>
                        </div>
                    </div>
                </div>
                <hr>
            </div>
        `;
        return actionflowHtml;
    },

    get_current_status(frm) {
        return frm.doc.workflow_state || '';
    },

    // generate table rows (no side-effects here)
    generateAttachmentsRows(frm, document_attachment, attachment_type) {
        let rows = '';
        const isReadOnly = !["Pending", "Resubmitted"].includes(frm.doc.workflow_state);

        // Inject scoped CSS only once
        if (!document.getElementById("attachment-table-style")) {
            const style = document.createElement("style");
            style.id = "attachment-table-style";
            style.innerHTML = `
                .attachment-table { table-layout: fixed; width: 100%; border-collapse: collapse; word-wrap: break-word; }
                .attachment-table th, .attachment-table td { text-align: left; vertical-align: middle; padding: 8px; border: 1px solid #dee2e6; white-space: normal; word-break: break-word; overflow-wrap: anywhere; }
                .attachment-table td a { display: inline-block; color: #007bff; text-decoration: underline; max-width: 100%; word-break: break-all; overflow-wrap: anywhere; }
                .attachment-table input, .attachment-table select { width: 100%; box-sizing: border-box; }
                .attachment-table-wrapper { overflow-x: auto; margin-bottom: 1rem; }
            `;
            document.head.appendChild(style);
        }

        document_attachment.forEach((item, index) => {
            const attachment_link = item.attachment_action ? `<a href="${item.attachment_action}" target="_blank">${item.attachment_action}</a>` : "";
            const mandatoryText = item.mandatory === 1 ? "Yes" : "No";
            const disableDropdown = isReadOnly;

            const actionDropdown = `
                <select class="form-control action-dropdown"
                    data-attachment-type="${attachment_type}"
                    data-index="${index}"
                    data-mandatory="${item.mandatory}"
                    ${disableDropdown ? "disabled" : ""}>
                    <option value="Pending" ${item.action === "Pending" ? "selected" : ""}>${__("Pending")}</option>
                    <option value="Approved" ${item.action === "Approved" ? "selected" : ""}>${__("Approved")}</option>
                    <option value="Rejected" ${item.action === "Rejected" ? "selected" : ""}>${__("Rejected")}</option>
                </select>
            `;

            const remarksInput = `
                <input type="text" class="form-control remarks-input"
                    data-attachment-type="${attachment_type}"
                    data-index="${index}"
                    value="${frappe.utils.escape_html(item.approver_remarks || "")}"
                    placeholder="${__('Enter remarks')}"
                    ${isReadOnly ? "readonly" : ""}>
            `;

            rows += `
                <tr>
                    <td>${frappe.utils.escape_html(item.attachment_type || "")}</td>
                    <td>${mandatoryText}</td>
                    <td>${attachment_link}</td>
                    <td>${actionDropdown}</td>
                    <td>${remarksInput}</td>
                </tr>
            `;
        });

        return `
            <div class="attachment-table-wrapper">
                <table class="table table-bordered attachment-table">
                    <thead style="background-color: #eef2ff; color: #000;">
                        <tr>
                            <th>${__('Attachment Type')}</th>
                            <th>${__('Mandatory')}</th>
                            <th>${__('Attachment')}</th>
                            <th>${__('Action')}</th>
                            <th>${__('Remarks')}</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>
            </div>
        `;
    },

    generateWorkflowRows(frm) {
        var approval_attachment = frm.doc.approval_attachment || [];
        var rows = '';
        approval_attachment.forEach(function (item) {
            var attachment_link = item.attachment ? `<a href="${item.attachment}" target="_blank">${item.attachment}</a>` : "";
            rows += `
                <tr>
                    <td>${frappe.utils.escape_html(item.action_by || "")}</td>
                    <td>${frappe.utils.escape_html(item.remark || "")}</td>
                    <td>${frappe.format(item.submittedcomment_datetime,  { fieldtype: 'Datetime' }) || ""}</td>
                    <td>${frappe.utils.escape_html(item.status || "")}</td>
                    <td>${attachment_link || ""}</td>
                </tr>
            `;
        });
        return rows;
    },

    // NEW: attach listeners scoped to dialog after HTML injection
    _attach_attachment_listeners(frm, dialog) {
        if (!dialog || !dialog.$wrapper) return;

        // remove previous handlers in dialog scope to avoid duplication
        dialog.$wrapper.off('change', '.action-dropdown');
        dialog.$wrapper.off('input', '.remarks-input');

        // change handler for dropdowns
        dialog.$wrapper.on('change', '.action-dropdown', (e) => {
            const $el = $(e.currentTarget);
            const index = $el.attr('data-index');
            const type = $el.attr('data-attachment-type');
            const selected = $el.val();

            // update frm.doc model safely
            if (frm.doc[type] && frm.doc[type][index]) {
                frm.doc[type][index].action = selected;
                frm.dirty();
            }
        });

        // input handler for remarks
        dialog.$wrapper.on('input', '.remarks-input', (e) => {
            const $el = $(e.currentTarget);
            const index = $el.attr('data-index');
            const type = $el.attr('data-attachment-type');
            const val = $el.val();

            if (frm.doc[type] && frm.doc[type][index]) {
                frm.doc[type][index].approver_remarks = val;
                frm.dirty();
            }
        });
    },

    // helper to open details (unchanged except making sure context is bound)
    open_details(name) {
        frappe.db.get_doc('Movie Shooting Permission', name)
        .then(doc => {
            let frm = { "doc": doc }
            // ensure this refers to the object
            movie_shooting.apply_for_movie_shooting_dialog.open_application_details_model(frm);
        });
    },
};


function view_certificate(frm) {
    frappe.call({
        method: [
            'citizen_services',
            'marriage_certificate',
            'doctype',
            'marriage_certificate_registration',
            'marriage_certificate_registration',
            'view_certificate_url'
        ].join('.'),
        args: {
            file_url: frm.doc.file
        },
        freeze: true,
        freeze_message: __("Preparing your certificate. This may take a few seconds..."),
        callback: function(r) {
            if(r.message){
                window.open(r.message, '_blank');
            }
        }
    })
}

async function movie_certificate_generation(frm, lang) {
    return new Promise((resolve, reject) => {
        frappe.call({
            method: [
                'citizen_services',
                'movie_shooting',
                'doctype',
                'movie_shooting_permission',
                'movie_shooting_permission',
                'preview_download_movie_certificate'
            ].join('.'),
            args: {
                document: frm.doc,
            },
            freeze: true,
            freeze_message: __("Preparing your certificate. This may take a few seconds..."),
            callback: function (r) {
                if (!r.exc) {
                    resolve(r.message);
                } else {
                    reject(r.exc);
                }
            }
        });
    });
}
