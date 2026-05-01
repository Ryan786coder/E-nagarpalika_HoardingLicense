frappe.provide("tree_cutting.apply_for_tree_cutting_dialog")

tree_cutting.apply_for_tree_cutting_dialog = {

    generate_workflow_action_buttons(frm, dialog) {
		frappe.call({
            method: 'citizen_services.utils.tree_cutting_utils.get_action',
            args: {
                doctype: frm.doc.doctype,
                docname: frm.doc.name,
            },
            callback: function (response) {
                if (!response || !response.message || !Array.isArray(response.message) || response.message.length === 0) {
                    return;
                }

                if (response.message.includes("Generate Certificate") && frm.doc.workflow_state === "Payment Received") {

                    let buttons = '';

                    // buttons += `<button type="button" class="workflow-action-button btn btn-primary btn-md mr-2" id = "preview_btn">Preview</button>`;

                    response.message.forEach(action => {
                        buttons += `<button type="button" class="download-action-button btn btn-success btn-md ml-2" 
                            data-action="${action}">${action}</button>`;
                    });

                    if(buttons) {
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

                        // dialog.$wrapper.on('click', '#preview_btn', async function () {
                        //     const form_data = {
                        //         application_id: frm.doc.name,
                        //         date_of_marrriage: frappe.datetime.now_date(),
                        //         groom_name: `${frm.doc.groom_first_name} ${frm.doc.groom_last_name}`,
                        //         groom_age: frm.doc.groom_years,
                        //         groom_ssmid_no: frm.doc.groom_samagra,
                        //         groom_father_name: `${frm.doc.groom_father_first_name} ${frm.doc.groom_father_last_name}`,
                        //         groom_mother_name: `${frm.doc.groom_mother_first_name} ${frm.doc.groom_mother_last_name}`,
                        //         groom_address: frm.doc.groom_address,
                        //         bride_name: `${frm.doc.bride_first_name} ${frm.doc.bride_last_name}`,
                        //         bride_age: frm.doc.bride_years,
                        //         bride_ssmid_no: frm.doc.bride_samagra,
                        //         bride_father_name: `${frm.doc.bride_father_first_name} ${frm.doc.bride_father_last_name}`,
                        //         bride_mother_name: `${frm.doc.bride_mother_first_name} ${frm.doc.bride_mother_last_name}`,
                        //         bride_address: frm.doc.bride_address,
                        //         venue: frm.doc.venue_address
                        //     };

                        //     frappe.call({
                        //         method: 'citizen_services.marriage_certificate.doctype.marriage_certificate_registration.marriage_certificate_registration.get_or_generate_certificate_preview',
                        //         args: {
                        //             marriage_data: JSON.stringify(form_data),
                        //             document_name: frm.doc.name
                        //         },
                        //         freeze: true,
                        //         freeze_message: __("Preparing your preview..."),
                        //         callback: function (r) {
                        //             if (r.message && r.message.file_url) {
                        //                 window.open(r.message.file_url, '_blank');
                        //             } else {
                        //                 frappe.msgprint(__('Preview not available.'));
                        //             }
                        //         }
                        //     });
                        // });

                        dialog.$wrapper.on('click', '.download-action-button', async function () {
                            const action = $(this).data('action');
                            const dialog_remarks = dialog.get_value("remarks");

                            if (!dialog_remarks || dialog_remarks.trim() === "") {
                                frappe.msgprint(__('Please provide remarks before proceeding.'), 'Validation Error');
                                return;
                            }

                            const confirmationMessage = __(`Do you want to generate certificate for the ${frm.doc.name}?`);        
                            const confirmationDialog = frappe.confirm(confirmationMessage, async function () {
                                try {
                                    
                                    const cert_result = await tree_certificate_generation(frm, "hi");

                                    const eSignResult = await frappe.call({
                                        method: "citizen_services.tree_cutting.doctype.tree_cutting_application.tree_cutting_application.e_sign",
                                        args: {
                                            doc: frm.doc
                                        }
                                    });

                                    if (eSignResult.message) {
                                        enp_integration.emudra.emudra_status_check(eSignResult.message[1], eSignResult.message[0])
                                            .then((res) => {
                                                if (res.status == "Completed") {
                                                    frappe.call({
                                                        method: [
                                                            "citizen_services",
                                                            "tree_cutting",
                                                            "doctype",
                                                            "tree_cutting_application",
                                                            "tree_cutting_application",
                                                            "e_signed_file"
                                                        ].join('.'),
                                                        args: {
                                                            docname: eSignResult.message[1],
                                                            e_signed_file_url: res.file_url
                                                        }
                                                    });

                                                    frappe.call({
                                                        method: 'citizen_services.utils.tree_cutting_utils.fs_update_document_status',
                                                        args: {
                                                            doctype: frm.doc.doctype,
                                                            doc_name: frm.doc.name,
                                                            action: action,
                                                            remarks: dialog_remarks
                                                        },
                                                        callback: function (r) {
                                                            if (!r.exc) {
                                                                confirmationDialog.hide();
                                                                dialog.hide();
                                                                window.location.href = "/app/tree-cutting-application";
                                                                frappe.ui.refresh();
                                                            }
                                                        }
                                                    });

                                                    frappe.confirm(
                                                        __('Certificate generated successfully with E-Sign, Would you like to view the Certificate?'),
                                                        function () {
                                                            window.open(res.file_url, '_blank');
                                                            frappe.set_route("/app/tree-cutting-application");
                                                        },
                                                        function () {
                                                            frappe.set_route("/app/tree-cutting-application");
                                                        }
                                                    );
                                                }
                                            });
                                    } else {
                                        frappe.msgprint(__('Failed to generate the certificate.'));
                                    }

                                    frappe.set_route("/app/tree-cutting-tree-transit");
                                } catch (error) {
                                    frappe.msgprint(`An error occurred: ${error.message}`, 'Error');
                                } finally {
                                    confirmationDialog.hide();
                                    dialog.hide();
                                    frappe.ui.refresh();
                                }
                            });
                        });
                    }
                }
                
                if (!response.message.includes("Generate Certificate") && response && response.message && Array.isArray(response.message) && response.message.length > 0) {
                    let buttons = '';
                    let allApproved = true;
                    let atleastOneReject = false;
                    document.querySelectorAll('.action-dropdown').forEach(dropdown => {
                        let mandatory = dropdown.getAttribute('data-mandatory');
                        if (mandatory === "1" && dropdown.value !== "Approved") {
                            allApproved = false;
                        }
                    });
                    document.querySelectorAll('.action-dropdown').forEach(dropdown => {
                        let mandatory = dropdown.getAttribute('data-mandatory');
                        if (mandatory === "1" && dropdown.value == "Rejected") {
                            atleastOneReject = true;
                            return;
                        }
                    });

                    if (response && response.message && Array.isArray(response.message) && response.message.length > 0) {
                        response.message.forEach(function (action) {
                            if (!allApproved && action == "Approve" && (frm.doc.workflow_state == "Pending" || frm.doc.workflow_state == "Resubmitted")){
                                return
                            }
                            if (!atleastOneReject && action == "Return" && (frm.doc.workflow_state == "Pending" || frm.doc.workflow_state == "Resubmitted")){
                                return
                            }
                            buttons += `<button type="button" class="workflow-action-button btn btn-primary btn-md mr-2" data-action="${action}">${action}</button>`;
                        });
                    }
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
                        dialog.$wrapper.on('click', '.workflow-action-button', function () {
                            const action = $(this).data('action');   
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
                            confirmationDialog.$wrapper.find('.btn-yes').off('click').on('click', function () {
                                confirmationDialog.hide();
                                let updatedWitnessOneData = [];

                                let validationFailed = false;

                                document.querySelectorAll('.action-dropdown').forEach(dropdown => {
                                    let index = dropdown.getAttribute('data-index');
                                    let type = dropdown.getAttribute('data-attachment-type');
                                    let remarksInput = document.querySelector(
                                        `.remarks-input[data-attachment-type="${type}"][data-index="${index}"]`
                                    );
                                    let selectedAction = dropdown.value;

                                    if (
                                        selectedAction === "Rejected" &&
                                        (!remarksInput.value || remarksInput.value.trim() === "")
                                    ) {
                                        frappe.msgprint({
                                            title: __('Remarks Required'),
                                            message: __(
                                                `Please enter remarks for rejected document: <b>${frm.doc[type][index].attachment_type}</b>`
                                            ),
                                            indicator: 'red'
                                        });
                                        validationFailed = true;
                                        return;
                                    }

                                    let updatedRow = {
                                        attachment_type: frm.doc[type][index].attachment_type,
                                        action: selectedAction,
                                        approver_remarks: remarksInput.value
                                    };

                                    
                                     if (type === "document_attachment") {
                                        updatedWitnessOneData.push(updatedRow);
                                    } 
                                });

                                if (validationFailed) {
                                    return;
                                }

                                const dialog_remarks = dialog.get_value("remarks");

                                if (!dialog_remarks || dialog_remarks.trim() === "") {
                                    frappe.msgprint(__('Please provide remarks before proceeding.'), 'Validation Error');
                                    return;
                                }

                                frappe.call({
                                    method: "citizen_services.utils.tree_cutting_utils.append_attachment_data",
                                    args: {
                                        docname: frm.doc.name,
                                        venue_attachments: updatedVenueData,
                                        bride_attachments: updatedBrideData,
                                        groom_attachments: updatedGroomData,
                                        witness_one_attachments: updatedWitnessOneData,
                                        witness_two_attachments: updatedWitnessTwoData
                                    },
                                    callback: function(response) {
                                        if (response.message) {
                                            frappe.call({
                                                method: 'citizen_services.utils.tree_cutting_utils.fs_update_document_status',
                                                args: {
                                                    doctype: frm.doc.doctype,
                                                    doc_name: frm.doc.name,
                                                    action: action,
                                                    remarks: dialog_remarks
                                                },
                                                callback: function (r) {
                                                    if (!r.exc) {
                                                        confirmationDialog.hide();
                                                        dialog.hide();
                                                        window.location.href = "/app/tree-cutting-application";
                                                        frappe.ui.refresh();
                                                    }
                                                }
                                            });
                                        }
                                    }
                                });
                            });
                            confirmationDialog.$wrapper.find('.btn-no').off('click').on('click', function () {
                                confirmationDialog.hide();
                            });                            
                            confirmationDialog.show();
                        });
                    }
                }
            },
            error: function (err) {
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
        return frm.doc.workflow_state;
    },

    generateAttachmentsRows(frm, document_attachment, attachment_type) {
        let rows = '';
        const isReadOnly = !["Pending"].includes(frm.doc.workflow_state);

        // Inject scoped CSS only once
        if (!document.getElementById("attachment-table-style")) {
            const style = document.createElement("style");
            style.id = "attachment-table-style";
            style.innerHTML = `
                .attachment-table {
                    table-layout: fixed;
                    width: 100%;
                    border-collapse: collapse;
                    word-wrap: break-word;
                }
                .attachment-table th, .attachment-table td {
                    text-align: left;
                    vertical-align: middle;
                    padding: 8px;
                    border: 1px solid #dee2e6;
                    white-space: normal;
                    word-break: break-word;
                    overflow-wrap: anywhere;
                    max-width: 1px; /* force wrap */
                }
                .attachment-table td a {
                    display: inline-block;
                    color: #007bff;
                    text-decoration: underline;
                    max-width: 100%;
                    word-break: break-all;
                    overflow-wrap: anywhere;
                }
                .attachment-table input,
                .attachment-table select {
                    width: 100%;
                    box-sizing: border-box;
                }
                .attachment-table-wrapper {
                    overflow-x: auto;
                    margin-bottom: 1rem;
                }
            `;
            document.head.appendChild(style);
        }

        document_attachment.forEach((item, index) => {
            const attachment_link = item.attachment_action
                ? `<a href="${item.attachment_action}" target="_blank">${item.attachment_action}</a>`
                : "";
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
                    value="${item.approver_remarks || ""}"
                    placeholder="Enter remarks"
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

        setTimeout(() => {
            document.querySelectorAll('.action-dropdown').forEach(dropdown => {
                dropdown.addEventListener('change', function () {
                    const index = this.getAttribute('data-index');
                    const type = this.getAttribute('data-attachment-type');
                    frm.doc[type][index].action = this.value;
                    frm.dirty();
                });
            });

            document.querySelectorAll('.remarks-input').forEach(input => {
                input.addEventListener('input', function () {
                    const index = this.getAttribute('data-index');
                    const type = this.getAttribute('data-attachment-type');
                    frm.doc[type][index].approver_remarks = this.value;
                    frm.dirty();
                });
            });
        }, 100);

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
                    <td>${item.action_by || ""}</td>
                    <td>${item.remark || ""}</td>
				    <td>${frappe.format(item.submittedcomment_datetime,  { fieldtype: 'Datetime' }) || ""}</td>
                    <td>${item.status || ""}</td>
                    <td>${attachment_link || ""}</td>
                </tr>
            `;
        });
        return rows;
    },

    open_details(name) {
        frappe.db.get_doc('Tree Cutting Application', name)
        .then(doc => {
            let frm = { "doc": doc }
            this.open_application_details_model(frm)
        })
    },   
}

function view_certificate(frm) {
    frappe.call({
        method: [
            'citizen_services',
            'tree_cutting',
            'doctype',
            'tree_cutting_application',
            'tree_cutting_application',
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

async function tree_certificate_generation(frm, lang) {
    return new Promise((resolve, reject) => {
        if (!lang) {
            lang = null;
        }
        const form_data = {
            application_id: frm.doc.name,
            date_of_marrriage: frappe.datetime.now_date(),
            groom_name: `${frm.doc.groom_first_name} ${frm.doc.groom_last_name}`,
            groom_age: frm.doc.groom_years,
            groom_ssmid_no: frm.doc.groom_samagra,
            groom_father_name: `${frm.doc.groom_father_first_name} ${frm.doc.groom_father_last_name}`,
            groom_mother_name: `${frm.doc.groom_mother_first_name} ${frm.doc.groom_mother_last_name}`,
            groom_address: frm.doc.groom_address,
            bride_name: `${frm.doc.bride_first_name} ${frm.doc.bride_last_name}`,
            bride_age: frm.doc.bride_years,
            bride_ssmid_no: frm.doc.bride_samagra,
            bride_father_name: `${frm.doc.bride_father_first_name} ${frm.doc.bride_father_last_name}`,
            bride_mother_name: `${frm.doc.bride_mother_first_name} ${frm.doc.bride_mother_last_name}`,
            bride_address: frm.doc.bride_address,
            venue: frm.doc.venue_address
        };

        frappe.call({
            method: [
                'citizen_services',
                'tree_cutting',
                'doctype',
                'tree_cutting_application',
                'tree_cutting_application',
                'generate_marriage_certificate'
            ].join('.'),
            args: {
                marriage_data: JSON.stringify(form_data),
                language: lang || null,
                document_name: frm.doc.name,
                esign: true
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
