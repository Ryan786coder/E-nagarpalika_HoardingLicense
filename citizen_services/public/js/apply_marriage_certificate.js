frappe.provide("marriage_certificate.apply_for_marriage_certificate_dialog")

marriage_certificate.apply_for_marriage_certificate_dialog = {
    cashDeskRedirect(frm) {
        let newDoc = frappe.model.get_new_doc("Marriage Certificate Cash Desk");
        newDoc["application_id"] = frm.doc.name;
        frappe.set_route("Form", "Marriage Certificate Cash Desk", newDoc.name);
    },

    async open_application_details_model(frm) {
        if (frm.doc.workflow_state === "Approved") {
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
                    fieldname: 'marriage_application_details',
                    fieldtype: 'HTML',
                    options: '<div>Loading application details...</div>' // placeholder
                },
                { fieldname: 'sb2', fieldtype: 'Section Break', hidden: true },
                {
                    fieldname: 'marriage_certificate_workflow_details',
                    fieldtype: 'HTML',
                    options: '<div>Loading workflow & attachments...</div>' // placeholder
                },
                { fieldname: 'sb3', fieldtype: 'Section Break', hidden: true },
                {
                    fieldname: 'marriage_action_details',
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

        try {
            let applicationHtml = await this.generate_application_details_html(frm);
            let workflowHtml = "";

            if (frm.doc.is_old == 1) {
                const oldFiles = await this.fetchOldAttachments(frm);
                workflowHtml = this.generateOldAttachmentsSection(frm, oldFiles);
            } else {
                workflowHtml = this.generate_workflow_html(frm);
            }


            if (dialog.fields_dict && dialog.fields_dict.marriage_application_details) {
                dialog.fields_dict.marriage_application_details.$wrapper.html(applicationHtml);
            }

            if (dialog.fields_dict && dialog.fields_dict.marriage_certificate_workflow_details) {
                dialog.fields_dict.marriage_certificate_workflow_details.$wrapper.html(workflowHtml);
            }

            this._attach_attachment_listeners(frm, dialog);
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

    generateOldAttachmentsSection(frm, files) {

        let rows = "";

        if (files && files.length > 0) {
            rows = files.map((f) => `
                <tr>
                    <td>${f.file_name}</td>
                    <td>
                        <a href="javascript:void(0)"
                            onclick="window.location.href =
                                '/api/method/citizen_services.marriage_certificate.doctype.marriage_certificate_registration.marriage_certificate_registration.secure_old_attachment_download'
                                + '?docname=${encodeURIComponent(frm.doc.name)}'
                                + '&filename=${encodeURIComponent(f.file_name)}';">
                            ${__('Download')}
                        </a>
                    </td>
                    <td class="text-center">
                        <input type="checkbox"
                            class="legacy-photo-checkbox"
                            data-file="${f.file_url || '/private/files/citizen_services/marriage_certificate/attachements/' + f.file_name}">
                    </td>
                </tr>
            `).join("");
        }

        if (!rows && frm.doc.workflow_state === "Payment Received") {
            rows = `
                <tr>
                    <td>Bride Photo</td>
                    <td>
                        <button class="btn btn-sm btn-primary legacy-upload-btn"
                            data-role="bride">${__('Attach')}</button>
                        <span class="legacy-file-name ml-2" data-role="bride"></span>
                    </td>
                    <td class="text-center">—</td>
                </tr>
                <tr>
                    <td>Groom Photo</td>
                    <td>
                        <button class="btn btn-sm btn-primary legacy-upload-btn"
                            data-role="groom">${__('Attach')}</button>
                        <span class="legacy-file-name ml-2" data-role="groom"></span>
                    </td>
                    <td class="text-center">—</td>
                </tr>
            `;
        }

        if (!rows) {
            rows = `<tr><td colspan="3">${__('No Legacy Attachments Found')}</td></tr>`;
        }

        return `
            <div class="container">
                <h5 style="color: darkblue;"><b><u>${__('Workflow / Attachment')}</u></b></h5>

                <div class="row">
                    <div class="col-md-3">
                        <label>${__('Application Number')}</label>
                        <input class="form-control"
                            style="background:#f3f3f3"
                            value="${frm.doc.name}" readonly>
                    </div>
                </div>

                <hr>

                <h5>${__('Legacy Attachments')}</h5>
                <table class="table table-bordered">
                    <thead style="background:#eef2ff">
                        <tr>
                            <th>${__('File Name')}</th>
                            <th>${__('Attachment')}</th>
                        </tr>
                    </thead>
                    <tbody>${rows}</tbody>
                </table>

                <small style="color:red">
                    <b>* Select exactly Bride & Groom photos</b>
                </small>

                <hr>

                <h5>${__('Workflow')}</h5>
                <table class="table table-bordered">
                    <tbody>${this.generateWorkflowRows(frm)}</tbody>
                </table>

                <input type="file"
                    id="legacy_hidden_file"
                    style="display:none"
                    accept="image/*">
            </div>
        `;
    },


    async fetchOldAttachments(frm) {
        const res = await frappe.call({
            method: "citizen_services.marriage_certificate.doctype.marriage_certificate_registration.marriage_certificate_registration.get_old_marriage_attachments",
            args: { docname: frm.doc.name }
        });
        return res.message || [];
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
                        <h5 style="color: darkblue;"><b><u>${__('Venue Details')}</u></b></h5>
                        <div class="row">
                            <div class="col-md-3">
                                <label>${__('City of Marriage')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frappe.utils.escape_html(ulb_name) || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Date of Marriage')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.date_of_marriage || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Marriage Tradition')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.marriage_tradition || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Venue Type')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.venue_type || ''}" readonly>
                            </div>
                        </div>
                    </div>
                </div>
                <hr>
                <!-- Bride -->
                <div class="row">
                    <div class="col-md-12">
                        <h5 style="color: darkblue;"><b><u>${__('Bride Details')}</u></b></h5>
                        <div class="row">
                            <div class="col-md-3">
                                <label>${__('First Name')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.bride_first_name || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Last Name')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.bride_last_name || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Date of Birth')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.bride_dob || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Mobile No.')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.bride_mobile_no || ''}" readonly>
                            </div>
                        </div>
                    </div>
                </div>
                <hr>
                <!-- Groom -->
                <div class="row">
                    <div class="col-md-12">
                        <h5 style="color: darkblue;"><b><u>${__('Groom Details')}</u></b></h5>
                        <div class="row">
                            <div class="col-md-3">
                                <label>${__('First Name')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.groom_first_name || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Last Name')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.groom_last_name || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Date of Birth')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.groom_dob || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Mobile No.')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.groom_mobile_no || ''}" readonly>
                            </div>
                        </div>
                    </div>
                </div>
                <hr>
                <!-- Witness One -->
                <div class="row">
                    <div class="col-md-12">
                        <h5 style="color: darkblue;"><b><u>${__('Witness One Details')}</u></b></h5>
                        <div class="row">
                            <div class="col-md-3">
                                <label>${__('First Name')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.witness_one_first_name || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Last Name')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.witness_one_last_name || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Mobile No.')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.witness_one_mobile_number || ''}" readonly>
                            </div>
                        </div>
                    </div>
                </div>
                <hr>
                <!-- Witness Two -->
                <div class="row">
                    <div class="col-md-12">
                        <h5 style="color: darkblue;"><b><u>${__('Witness Two Details')}</u></b></h5>
                        <div class="row">
                            <div class="col-md-3">
                                <label>${__('First Name')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.witness_two_first_name || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Last Name')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.witness_two_last_name || ''}" readonly>
                            </div>
                            <div class="col-md-3">
                                <label>${__('Mobile No.')}</label>
                                <input style="background-color: #f3f3f3;" type="text" class="form-control" value="${frm.doc.witness_two_mobile_number || ''}" readonly>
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
                        <h5>${__('Venue Attachment')}</h5>
                        <table class="table table-bordered">
                            <thead style="background-color: #eef2ff; color: #000000;">
                            </thead>
                            <tbody>
                                ${this.generateAttachmentsRows(frm, frm.doc.venue_doc_attachment || [], "venue_doc_attachment")}
                            </tbody>
                        </table>
                    </div>
                </div>
                <hr>
                <!-- Bride Attachment -->
                <div class="row">
                    <div class="col-md-12">
                        <h5>${__('Bride Attachment')}</h5>
                        <table class="table table-bordered">
                            <tbody>
                                ${this.generateAttachmentsRows(frm, frm.doc.bride_doc_attachment || [], "bride_doc_attachment")}
                            </tbody>
                        </table>
                    </div>
                </div>
                <hr>
                <!-- Groom -->
                <div class="row">
                    <div class="col-md-12">
                        <h5>${__('Groom Attachment')}</h5>
                        <table class="table table-bordered">
                            <tbody>
                                ${this.generateAttachmentsRows(frm, frm.doc.groom_doc_attachment || [], "groom_doc_attachment")}
                            </tbody>
                        </table>
                    </div>
                </div>
                <hr>
                <!-- Witness One -->
                <div class="row">
                    <div class="col-md-12">
                        <h5>${__('Witness One Attachment')}</h5>
                        <table class="table table-bordered">
                            <tbody>
                                ${this.generateAttachmentsRows(frm, frm.doc.witness_one_doc_attachment || [], "witness_one_doc_attachment")}
                            </tbody>
                        </table>
                    </div>
                </div>
                <hr>
                <!-- Witness Two -->
                <div class="row">
                    <div class="col-md-12">
                        <h5>${__('Witness Two Attachment')}</h5>
                        <table class="table table-bordered">
                            <tbody>
                                ${this.generateAttachmentsRows(frm, frm.doc.witness_two_doc_attachment || [], "witness_two_doc_attachment")}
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

                if (response.message.includes("Generate Certificate") && frm.doc.workflow_state === "Payment Received") {

                    let buttons = '';
                    buttons += `
                        <button type="button"
                                class="workflow-action-button btn btn-primary btn-md mr-2"
                                id="preview_btn">
                            Preview
                        </button>
                    `;

                    response.message.forEach(action => {
                        const isGenerate = action === "Generate Certificate";
                        const btnClass = isGenerate ? "btn-success" : "btn-danger";

                        buttons += `
                            <button type="button"
                                    class="download-action-button btn ${btnClass} btn-md ml-2"
                                    data-action="${action}">
                                ${action}
                            </button>
                        `;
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

                        dialog.$wrapper.on('click', '#preview_btn', (e) => {
                            if (frm.doc.is_old == 1) {
                                if (!frm.doc.legacy_photo_selection || frm.doc.legacy_photo_selection.length !== 2) {
                                    frappe.msgprint("Select exactly 2 photos (Bride and Groom) before preview.");
                                    return;
                                }
                            }

                            const params = new URLSearchParams({
                                docname: frm.doc.name,
                                is_preview: 1,
                                old_files: frm.doc.legacy_photo_selection
                                    ? JSON.stringify(frm.doc.legacy_photo_selection)
                                    : null
                            });

                            const url =
                                `/api/method/citizen_services.marriage_certificate.doctype.marriage_certificate_update.marriage_certificate_update.preview_download_marriage_certificate?${params.toString()}`;

                            window.open(url, "_blank");
                        });


                        dialog.$wrapper.on('click', '.download-action-button', async (e) => {
                            const action = $(e.currentTarget).data('action');
                            const dialog_remarks = dialog.get_value("remarks");

                            if (!dialog_remarks || dialog_remarks.trim() === "") {
                                frappe.msgprint(__('Please provide remarks before proceeding.'), 'Validation Error');
                                return;
                            }


                            if (frm.doc.is_old == 1) {
                                if (!frm.doc.legacy_photo_selection || frm.doc.legacy_photo_selection.length !== 2) {
                                    frappe.msgprint(__('You must select exactly 2 photos (Bride and Groom) before generating the certificate.'));
                                    return;
                                }
                            }


                            const confirmationMessage = __(`Do you want to generate certificate for the ${frm.doc.name}?`);

                            frappe.confirm(confirmationMessage, async () => {
                                try {
                                    await marriage_certificate_generation(frm, "hi");

                                    const eSignResult = await frappe.call({
                                        method: "citizen_services.marriage_certificate.doctype.marriage_certificate_registration.marriage_certificate_registration.e_sign",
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
                                            "marriage_certificate",
                                            "doctype",
                                            "marriage_certificate_registration",
                                            "marriage_certificate_registration",
                                            "e_signed_file"
                                        ].join('.'),
                                        args: {
                                            docname: eSignResult.message[1],
                                            e_signed_file_url: res.file_url
                                        }
                                    });

                                    const r = await frappe.call({
                                        method: 'citizen_services.utils.marriage_certificate_utils.fs_update_document_status',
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
                                                frappe.set_route("/app/marriage-certificates");
                                            },
                                            () => {
                                                frappe.set_route("/app/marriage-certificates");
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

                                const updatedVenueData = [];
                                const updatedBrideData = [];
                                const updatedGroomData = [];
                                const updatedWitnessOneData = [];
                                const updatedWitnessTwoData = [];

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
                                        return false; // break each
                                    }

                                    const updatedRow = {
                                        attachment_type: frm.doc[type] && frm.doc[type][index] ? frm.doc[type][index].attachment_type : "",
                                        action: selectedAction,
                                        approver_remarks: remarkVal
                                    };

                                    if (type === "venue_doc_attachment") updatedVenueData.push(updatedRow);
                                    else if (type === "bride_doc_attachment") updatedBrideData.push(updatedRow);
                                    else if (type === "groom_doc_attachment") updatedGroomData.push(updatedRow);
                                    else if (type === "witness_one_doc_attachment") updatedWitnessOneData.push(updatedRow);
                                    else if (type === "witness_two_doc_attachment") updatedWitnessTwoData.push(updatedRow);
                                });

                                if (validationFailed) return;

                                const dialog_remarks = dialog.get_value("remarks");
                                if (!dialog_remarks || dialog_remarks.trim() === "") {
                                    frappe.msgprint(__('Please provide remarks before proceeding.'), 'Validation Error');
                                    return;
                                }

                                // Call server to append attachment data
                                frappe.call({
                                    method: "citizen_services.utils.marriage_certificate_utils.append_attachment_data",
                                    args: {
                                        docname: frm.doc.name,
                                        venue_attachments: updatedVenueData,
                                        bride_attachments: updatedBrideData,
                                        groom_attachments: updatedGroomData,
                                        witness_one_attachments: updatedWitnessOneData,
                                        witness_two_attachments: updatedWitnessTwoData
                                    },
                                    callback: (resp) => {
                                        if (resp.message) {
                                            frappe.call({
                                                method: 'citizen_services.utils.marriage_certificate_utils.fs_update_document_status',
                                                args: {
                                                    doctype: frm.doc.doctype,
                                                    doc_name: frm.doc.name,
                                                    action: action,
                                                    remarks: dialog_remarks
                                                },
                                                callback: (r) => {
                                                    if (!r.exc) {
                                                        dialog.hide();
                                                        window.location.href = "/app/marriage-certificates";
                                                        frappe.ui.refresh();
                                                    }
                                                }
                                            });
                                        }
                                    }
                                });
                            });

                            // No handler
                            confirmationDialog.$wrapper.find('.btn-no').off('click').on('click', function () {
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

    _attach_attachment_listeners(frm, dialog) {
    if (!dialog || !dialog.$wrapper) return;

    // --- Legacy Photo Checkboxes ---
    dialog.$wrapper.off('change', '.legacy-photo-checkbox');
    dialog.$wrapper.on('change', '.legacy-photo-checkbox', function () {
        let selected = [];
        dialog.$wrapper.find('.legacy-photo-checkbox:checked').each(function () {
            selected.push($(this).attr('data-file'));
        });

        const file = $(this).attr('data-file') || "";
        if (!/\.(jpg|jpeg|png|gif|webp)$/i.test(file)) {
            this.checked = false;
            frappe.msgprint(__('Only image files allowed'));
            return;
        }

        if (selected.length > 2) {
            this.checked = false;
            frappe.msgprint(__('Only 2 photos allowed'));
            return;
        }

        frm.doc.legacy_photo_selection = selected;
    });

    // --- Legacy Upload Button ---
    dialog.$wrapper.off('click', '.legacy-upload-btn');
    dialog.$wrapper.on('click', '.legacy-upload-btn', function () {
        const role = $(this).data('role');
        const input = dialog.$wrapper.find('#legacy_hidden_file');

        input.data('role', role);
        input.val('');
        input.click();
    });

    // --- Hidden File Input Change ---
    dialog.$wrapper.off('change', '#legacy_hidden_file');
    dialog.$wrapper.on('change', '#legacy_hidden_file', function () {
        const file = this.files[0];
        if (!file) return;

        if (!/\.(jpg|jpeg|png|webp)$/i.test(file.name)) {
            frappe.msgprint(__('Only image files allowed'));
            return;
        }

        const role = $(this).data('role');

        const formData = new FormData();
        formData.append('file', file);
        formData.append('doctype', frm.doc.doctype);
        formData.append('docname', frm.doc.name);
        formData.append('is_private', 1);

        // --- Use fetch to avoid frappe.call issues ---
        fetch('/api/method/upload_file', {
            method: 'POST',
            body: formData,
            credentials: 'same-origin',
            headers: {
                'X-Frappe-CSRF-Token': frappe.csrf_token
            }
        })
        .then(response => response.json())
        .then(res => {
            if (!res.message) {
                frappe.msgprint(__('File upload failed'));
                return;
            }

            const file_url = res.message.file_url;

            // Ensure the array always exists
            if (!frm.doc.legacy_photo_selection || !Array.isArray(frm.doc.legacy_photo_selection)) {
                frm.doc.legacy_photo_selection = [];
            }

            // Remove previous file for this role
            frm.doc.legacy_photo_selection = frm.doc.legacy_photo_selection.filter(f => !f.includes(role));

            // Add new file
            frm.doc.legacy_photo_selection.push(file_url);

            dialog.$wrapper.find(`.legacy-file-name[data-role="${role}"]`).text(file.name);

            frappe.show_alert({
                message: __(role + ' photo attached'),
                indicator: 'green'
            });
        })
        .catch(err => {
            console.error(err);
            frappe.msgprint(__('File upload failed due to an error.'));
        });
    });
},

    // helper to open details (unchanged except making sure context is bound)
    open_details(name) {
        frappe.db.get_doc('Marriage Certificate Registration', name)
        .then(doc => {
            let frm = { "doc": doc }
            // ensure this refers to the object
            marriage_certificate.apply_for_marriage_certificate_dialog.open_application_details_model(frm);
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

async function marriage_certificate_generation(frm, lang) {
    return new Promise((resolve, reject) => {
        function build_full_name(first, middle, last) {
            return [first, middle, last]
                .map(n => n ? n.trim() : "")
                .filter(n => n && n.toUpperCase() !== "NA")
                .join(" ");
        }
        if (!lang) lang = null;

        const groom_father_name = build_full_name(frm.doc.groom_father_first_name, frm.doc.groom_father_middle_name, frm.doc.groom_father_last_name);
        const groom_mother_name = build_full_name(frm.doc.groom_mother_first_name, frm.doc.groom_mother_middle_name, frm.doc.groom_mother_last_name);

        const bride_father_name = build_full_name(frm.doc.bride_father_first_name, frm.doc.bride_father_middle_name, frm.doc.bride_father_last_name);
        const bride_mother_name = build_full_name(frm.doc.bride_mother_first_name, frm.doc.bride_mother_middle_name, frm.doc.bride_mother_last_name);

        const groom_name = build_full_name(frm.doc.groom_first_name, frm.doc.groom_middle_name, frm.doc.groom_last_name);
        const bride_name = build_full_name(frm.doc.bride_first_name, frm.doc.bride_middle_name, frm.doc.bride_last_name);

        const form_data = {
            application_id: frm.doc.name,
            issued_date: frappe.datetime.now_date(),
            date_of_marriage: frm.doc.date_of_marriage,

            groom_name: groom_name,
            groom_age: frm.doc.groom_years,
            // groom_ssmid_no: frm.doc.groom_samagra,
            groom_father_name: groom_father_name,
            groom_mother_name: groom_mother_name,
            groom_address: `${frm.doc.groom_address} ${frm.doc.groom_pincode}`,

            bride_name: bride_name,
            bride_age: frm.doc.bride_years,
            // bride_ssmid_no: frm.doc.bride_samagra,
            bride_father_name: bride_father_name,
            bride_mother_name: bride_mother_name,
            bride_address: `${frm.doc.bride_address} ${frm.doc.bride_pincode}`,

            venue: frm.doc.venue_address
        };


        frappe.call({
            method: [
                'citizen_services',
                'marriage_certificate',
                'doctype',
                'marriage_certificate_registration',
                'marriage_certificate_registration',
                'generate_marriage_certificate'
            ].join('.'),
            args: {
                marriage_data: JSON.stringify(form_data),
                language: lang || null,
                document_name: frm.doc.name,
                old_files: frm.doc.legacy_photo_selection || null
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
