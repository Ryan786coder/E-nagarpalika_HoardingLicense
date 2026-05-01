// Copyright (c) 2025, SRIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Hoarding Company Registration", {

    onload(frm) {
        //render preview button and terms and condition
        render_html_fields(frm);
        // control_ward_for_citizen(frm);
      },
	refresh(frm) {
        
        if (!frm.doc.__islocal) {
            frm.set_df_property("preview", "hidden", 1);
        }

        frm.page.set_title("Application for Hoarding Company Registration")

        frm.fields_dict.preview.$input.addClass('btn-primary');
        frm.fields_dict.preview.$wrapper
            .css('width', '100%')
            .addClass('d-flex justify-content-end');

        frm.fields_dict.preview.$input.css({
            'width': '120px',
            'height': '35.38px',
        });
		let attachment_fields = ["upload_documents"];
		attachment_fields.forEach(field_name => {
			frm.set_df_property(field_name, "cannot_add_rows", true);
			frm.set_df_property(field_name, "cannot_delete_rows", true);
		});
        // Populate attachment rows ONLY once for a new form, or when table is empty
        if (!frm._attachments_loaded && frm.is_new() && !(frm.doc.upload_documents && frm.doc.upload_documents.length)){
            frappe.call({
                doc: frm.doc,
                method: "fetch_and_set_attachment_data",
                args: {
                    config_list: ["Company Registration Attachments"]  // must match config DocType  Application Attachments
                },
                callback: function (r) {
                    if (!r.exc) {
                        frm.refresh_field("upload_documents");
                        frm._attachments_loaded = true; // prevent reloading which can cause row mismatch on save
                    }
                }
            });
            }
        frm.disable_save();

                if (frm.doc.workflow_state === "Approved by Clerk") {
           
                }
        
	},

    onload_post_render: function (frm) {
        
        if (!frm.is_new()) { 
            render_workflow_popup(frm);
        }
    },

    validate(frm) {
        // Client-side attachment validation to give immediate feedback
        const rows = frm.doc.upload_documents || [];
        const missing = rows.filter(r => r.mandatory && !r.attachment_action);
        if (missing.length) {
            const names = missing.map((r, idx) => `${idx + 1}. ${r.attachment_type || 'Required Attachment'}`).join("\n");
            frappe.msgprint({
                title: __('Missing Mandatory Attachments'),
                message: __('Please upload files for the following required documents:') + '\n\n' + names,
                indicator: 'red'
            });
            frappe.validated = false;
        }

        if (frm.doc.pin_code) {

            // Indian PIN Code (exactly 6 digits)
            var pinRegex = /^[0-9]{6}$/;

            if (!pinRegex.test(frm.doc.pin_code)) {
                frappe.msgprint(__('PIN Code must be exactly 6 digits.'));
                frappe.validated = false;
                return;
            }
        }

        if (frm.doc.gst_number) {

            // GSTIN (15 characters)
            var gstRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

            if (!gstRegex.test(frm.doc.gst_number)) {
                frappe.msgprint(__('Invalid GST Number. Please enter a valid 15-character GSTIN.'));
                frappe.validated = false;
                return;
            }
        }

        if (frm.doc.pan_number) {

            // PAN format validation
            var panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;

            if (!panRegex.test(frm.doc.pan_number)) {
                frappe.msgprint(__('Invalid PAN Number. It must be exactly 10 characters.'));
                frappe.validated = false;
                return;
            }
        }

        frm.doc.owners_details.forEach(function(row) {
            if (row.email) {
                // Validate email format using regex
                var emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,4}$/;
                if (!emailRegex.test(row.email)) {
                    frappe.msgprint(__('Please enter a valid email address'));
                    frappe.validated = false;
                    return;
                }
            }

             if (row.mobile_number) {

                // Simple mobile number regex: 10 digits
                var mobileRegex = /^[0-9]{10}$/;

                if (!mobileRegex.test(row.mobile_number)) {
                    frappe.msgprint(__('Invalid mobile number. It must be a 10-digit number.'));
                    frappe.validated = false;
                    return;
                }
            }

             if (row.samagra_number) {

                // Samagra Member ID (9 digits)
                var samagraRegex = /^[0-9]{9}$/;

                if (!samagraRegex.test(row.samagra_number)) {
                    frappe.msgprint(__('Samagra Number must be exactly 9 digits.'));
                    frappe.validated = false;
                    return;
                }
            }

        });

        // Client-side owners_details validation: at least one row and mandatory fields
        if (!validate_owners_details_client(frm)) {
            frappe.validated = false;
        }
    },
    
    preview: function (frm) {
        // ✅ Both confirmations must be checked before allowing preview
        const tElem = document.getElementById("terms-checkbox");
        const termsChecked = !!tElem && tElem.checked === true;
        const duesChecked = !!frm.doc.i_confirm_that_i_have_cleared_all_dues;

        if (!(termsChecked && duesChecked)) {
            const missing = [];
            if (!termsChecked) missing.push(__('Agree to the Terms and Conditions'));
            if (!duesChecked) missing.push(__('I confirm that I have cleared all dues'));

            frappe.msgprint({
                title: __('Confirmation Required'),
                message: __('Please confirm the following before previewing:') + '<br><br>' + missing.join('<br>'),
                indicator: 'red'
            });
            return;
        }

        // Validate mandatory attachments from upload_documents before preview
        const rows = frm.doc.upload_documents || [];
        const missingAttachments = rows
            .filter(r => r.mandatory && !r.attachment_action)
            .map((r, idx) => `${idx + 1}. ${r.attachment_type || __('Required Attachment')}`);

        if (missingAttachments.length) {
            frappe.msgprint({
                title: __('Missing Mandatory Attachments'),
                message: __('Please upload files for the following required documents:') + '\n\n' + missingAttachments.join('\n'),
                indicator: 'red'
            });
            return;
        }

        // Also enforce owners_details before preview
        if (!validate_owners_details_client(frm)) {
            return; // message already shown by validator
        }
  
        // Call your custom function when clicked
        render_preview_popup(frm);
    },
    type_of_registration: function(frm) {
        
        frm.call({
            method: "registration_charges_method",
            doc: frm.doc,
            freeze: true,
            freeze_message: __("Fetching modification data..."),
            callback: function (r) {
                frm.refresh_fields();
            }
        });
    }
    
});

function render_preview_popup(frm){
    
    // Build Preview HTML according to Figma for Hoarding Company Registration
    const fmt = (v) => v || "";
    const money = (v) => frappe.format(v || 0, { fieldtype: 'Currency' });

    // Owners table rows (S. No., Name, Mobile Number, Address, Samagra ID)
    const owner_rows = (frm.doc.owners_details || []).map((row, idx) => `
        <tr>
            <td style="padding:8px; text-align:center;">${idx + 1}</td>
            <td style="padding:8px;">${fmt(row.name1)}</td>
            <td style="padding:8px;">${fmt(row.mobile_number)}</td>
            <td style="padding:8px;">${fmt(frm.doc.street_address_line)}</td>
            <td style="padding:8px;">${fmt(row.samagra_number)}</td>
        </tr>
    `).join("") || `
        <tr>
            <td colspan="5" style="padding:8px; text-align:center; color:#6c757d;">No owner details added.</td>
        </tr>
    `;

    // Attachments list from upload_documents
    const attachments_list = (frm.doc.upload_documents || []).map((r) => {
        const isMandatory = r.mandatory ? "<span style=\"color:#dc3545\">*</span>" : "";
        const link = r.attachment_action ? `<a href="${r.attachment_action}" target="_blank" style="color:#0d6efd;">View</a>` : `<span style="color:#6c757d;">Upload Pending</span>`;
        return `
            <div class="row" style="margin:8px 0;">
                <div class="col-8" style="font-weight:600;">${fmt(r.attachment_type)}${isMandatory}</div>
                <div class="col-4" style="text-align:right;">${link}</div>
            </div>
        `;
    }).join("") || `<div class="text-muted">No attachments configured.</div>`;

    const html = `
    <div style="font-size:14px; line-height:1.6;">
        <h4 style="text-align:center; color:#0d6efd; font-weight:600; text-decoration:underline;">Preview</h4>

        <h5 class="fw-semibold mb-2">Personnel Action</h5>
        <div class="row mb-2">
            <div class="col-md-3"><span class="text-muted">ULB :</span><div><strong>${fmt(frm.doc.select_ulb)}</strong></div></div>
            <div class="col-md-3"><span class="text-muted">Type of Registration :</span><div><strong>${fmt(frm.doc.type_of_registration)}</strong></div></div>
            <div class="col-md-6"><span class="text-muted">Property/Owner Name :</span><div><strong>${fmt(frm.doc.property_agency_owner_name)}</strong></div></div>
        </div>

        <hr/>
        <h5 class="fw-semibold mb-2">Registered Address</h5>
        <div class="row mb-2">
            <div class="col-md-3"><span class="text-muted">Street Address Line :</span><div><strong>${fmt(frm.doc.street_address_line)}</strong></div></div>
            <div class="col-md-3"><span class="text-muted">Area/Locality :</span><div><strong>${fmt(frm.doc.area__locality)}</strong></div></div>
            <div class="col-md-3"><span class="text-muted">Ward :</span><div><strong>${fmt(frm.doc.select_ward)}</strong></div></div>
            <div class="col-md-3"><span class="text-muted">City/Town :</span><div><strong>${fmt(frm.doc.city__town)}</strong></div></div>
        </div>
        <div class="row mb-2">
            <div class="col-md-3"><span class="text-muted">Pin Code :</span><div><strong>${fmt(frm.doc.pin_code)}</strong></div></div>
            <div class="col-md-9"><span class="text-muted">Landmark :</span><div><strong>${fmt(frm.doc.landmark)}</strong></div></div>
        </div>

        <hr/>
        <h5 class="fw-semibold mb-2">Company Details</h5>
        <div class="row mb-2">
            <div class="col-md-4"><span class="text-muted">Company Name :</span><div><strong>${fmt(frm.doc.company_name)}</strong></div></div>
            <div class="col-md-4"><span class="text-muted">GST Number :</span><div><strong>${fmt(frm.doc.gst_number)}</strong></div></div>
            <div class="col-md-4"><span class="text-muted">PAN Number :</span><div><strong>${fmt(frm.doc.pan_number)}</strong></div></div>
        </div>

        <hr/>
        <h5 class="fw-semibold mb-2">Details of The Owners / Directors / Proprietor / Partners</h5>
        <div style="width:100%; border:1px solid #dee2e6; border-radius:6px; overflow:hidden;">
            <table style="width:100%; border-collapse:collapse;">
                <thead style="background:#f8f9fa;">
                    <tr>
                        <th style="padding:8px; text-align:center; width:6%;">S. No.</th>
                        <th style="padding:8px;">Name</th>
                        <th style="padding:8px;">Mobile Number</th>
                        <th style="padding:8px;">Address</th>
                        <th style="padding:8px;">Samagra ID</th>
                    </tr>
                </thead>
                <tbody>
                    ${owner_rows}
                </tbody>
            </table>
        </div>

        <hr/>
        <h5 class="fw-semibold mb-2">Registration Amount</h5>
        <div class="row mb-2">
            <div class="col-md-4"><span class="text-muted">Registration Charges :</span><div><strong>${money(frm.doc.registration_charges)}</strong></div></div>
            <div class="col-md-4"><span class="text-muted">GST(18%) :</span><div><strong>${money(frm.doc.gst)}</strong></div></div>
            <div class="col-md-4"><span class="text-muted">Total :</span><div><strong>${money(frm.doc.total)}</strong></div></div>
        </div>

        <hr/>
        <h5 class="fw-semibold mb-2">Attachments</h5>
        <div class="text-muted" style="font-size:12px;">(Supported formats .jpg, .png, .svg, .pdf | Max file size: 10MB)</div>
        <div class="mt-2">
            ${attachments_list}
        </div>
    </div>`;

    const d = new frappe.ui.Dialog({
        title: 'Preview',
        fields: [
            { fieldname: 'preview_html', fieldtype: 'HTML', options: html }
        ],
        size: 'extra-large',
        primary_action_label: __('Submit'),
        primary_action() {
            frm.save().then(() => {
                frappe.msgprint(__('Your application has been successfully submitted. Application Number is ' + frm.doc.name));
                frappe.set_route('/app/hoarding-license');
                d.hide();
            }).catch(() => {
                frappe.msgprint(__('Error saving document. Please try again.'));
            });
        },
        secondary_action_label: __('Back'),
        secondary_action() { d.hide(); }
    });

    d.$wrapper.find(".modal-title").css({ "text-align": "center", color: "#0d6efd", "font-weight": "600" });
    d.$wrapper.find(".modal-footer").css({ display: "flex", "justify-content": "space-between", "align-items": "center" });
    d.$wrapper.modal({ backdrop: "static", keyboard: false });
    d.show();
}

// Helper: validate owners_details on client before preview/save
function validate_owners_details_client(frm) {
    const owners = frm.doc.owners_details || [];
    if (!owners.length) {
        frappe.msgprint({
            title: __('Owners Details Required'),
            message: __('Please add at least one row in "Owners Details" before proceeding.'),
            indicator: 'red'
        });
        return false;
    }

    // Required fields in child: name1, mobile_number, samagra_number
    const missingRows = [];
    owners.forEach((row, idx) => {
        const missing = [];
        if (!row.name1) missing.push('Name');
        if (!row.mobile_number) missing.push('Mobile Number');
        if (!row.samagra_number) missing.push('Samagra Number');
        if (missing.length) {
            missingRows.push(`${idx + 1}. ${missing.join(', ')}`);
        }
    });

    if (missingRows.length) {
        frappe.msgprint({
            title: __('Missing Mandatory Fields in Owners Details'),
            message: __('Please fill the following fields:') + '\n\n' + missingRows.join('\n'),
            indicator: 'red'
        });
        return false;
    }

    return true;
}

// Helper function to get workflow header based on state
function getWorkflowHeader(state) {
    const workflowMap = {
        "Pending": "Document Verification (Pending)",
        "Returned": "Document Verification (Returned)",
        "Approved by Clerk": "Document Verification (Approved by Clerk)",
        "Payment Received":"Document Verification (Payment Received)",
        "Complete": "Document Verification (Approved by HOD)"
    };

    return workflowMap[state]
}

function get_workflow_actions(frm) {
    return new Promise((resolve, reject) => {
        frappe.call({
            method: "citizen_services.hoarding_license.utils.workflow.get_action",
            args: {
                "doctype": "Hoarding Company Registration",
                "docname": frm.doc.name
            },
            callback: function (r) {
                if (r && r.message) {
                    resolve(r.message); // Resolve the promise with the response
                } else {
                    reject("No message in response"); // Reject if no message is found
                }
            },
            error: function (err) {
                reject(err); // Reject the promise if there's an error
            }
        });
    });
}

async function generate_workflow_action_buttons(frm, dialog, actions) {
    if (actions.length > 0) {
        var buttons = '';
        actions.forEach(function (action) {
            buttons += `<button type="button" class="workflow-action-button btn btn-primary btn-md mr-2" data-action="${action}">${action}</button>`;
        });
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
			</div>
		`;

        dialog.fields_dict.workflow_action_buttons.$wrapper.html(action_html);
            dialog.$wrapper.on('click', '.workflow-action-button', async function () {
            const dialog_remarks = dialog.get_value("reason")
                ? (dialog.get_value("reason") + " - " + dialog.get_value("remarks"))
                : dialog.get_value("remarks");

            if (!dialog_remarks) {
                frappe.throw(__('Remarks are required.'));
            }

            frappe.call({
                method: 'citizen_services.hoarding_license.utils.workflow.update_document_status',
                args: {
                    doctype: frm.doc.doctype,
                    doc_name: frm.doc.name,
                    action: $(this).data('action'),
                    attachments: dialog.get_field('attachment_obj').get_value(),
                    remarks: dialog_remarks
                },
                callback: function (r) {
                    frm.refresh_fields();
                    let notif;
                    
                    if (frm.doc.workflow_state === "Payment Received") {
                        notif = frappe.msgprint({
                            title: __('Notification'),
                            message: __('Company Registration number is <b>{0}</b>', [frm.doc.hoarding_license_master || '']),
                            primary_action: {
                                label: 'Ok',
                                action() {
                                    frappe.set_route('/app/hoarding-license');
                                    notif.hide();
                                }
                            }
                        });
                    } else {
                        notif = frappe.msgprint({
                            title: __('Notification'),
                            message: __('Application No <b>{0}</b> is updated', [frm.doc.name]),
                            primary_action: {
                                label: 'Ok',
                                action() {
                                    frappe.set_route('/app/hoarding-license');
                                    notif.hide();
                                }
                            }
                        });
                    }

                    if (!r.exc) {
                        notif.show();
                    }

                    if (!r.exc) {
                        notif.show();
                        dialog.hide();
                    }
                }
            });
        });
        
    } else {
        dialog.set_df_property('section1', 'hidden', 1);
        dialog.set_df_property('sb7', 'hidden', 1);
    }
}


async function render_workflow_popup(frm) {
    let dialog = new frappe.ui.Dialog({
        title: __('Action Item Details'),
        fields: [
            {
                fieldtype: 'HTML',
                fieldname: 'html_field'
            },
            {
                fieldtype: "Section Break",
                fieldname: 'section1',
                hidden: true
            },
            {
                fieldtype: "Small Text",
                fieldname: 'remarks',
                label: __('Remarks'),
                reqd: true
            },
            {
                fieldname: 'sb2',
                fieldtype: 'Section Break',
            },
            {
                fieldname: 'attachment_obj',
                label: __('Attachment'),
                fieldtype: 'Attach',
                description: 'Supported Formats: .jpg, .png, .svg, .pdf | Max File Size: 10MB'
            },
            {
                fieldname: 'attachment_html',
                label: __('Attachments'),
                fieldtype: 'HTML'
            },
            {
                fieldname: 'sb7',
                fieldtype: 'Section Break',
                hidden: true
            },
            {
                fieldname: 'workflow_action_buttons',
                fieldtype: 'HTML',
            },
        ],
        secondary_action_label: __("Close"),
        secondary_action: function () {
            dialog.hide();
        }
    });
    dialog.$wrapper.find('.modal-dialog').css({
        "max-width": "75%",
        "height": "50vh",
    });

    dialog.set_df_property('sb2', 'hidden', 1);
    $("#sb3").hide();


    var header = getWorkflowHeader(frm.doc.workflow_state);

    dialog.fields_dict.html_field.$wrapper.html(
        frappe.render_template("hoarding_company_action", {
            data: {
                ...frm.doc
            },
            workflow_header: header
        })
    );
    dialog.show();

    const actions = await get_workflow_actions(frm)
    const action_list = actions;
   
    dialog.$wrapper.find('.go-to-payment-desk').on('click', async function () {

        // BEFORE routing
        frappe._hoarding_cashdesk_params = {
            ulb: frm.doc.select_ulb,
            category: "Hoarding Company",
            application_no: frm.doc.name
        };

        frappe.set_route("hoarding-cashdesk");


    });

     dialog.$wrapper.find('.btn-group-custom .btn').on('click', function () {
        const $buttons = dialog.$wrapper.find('.btn-group-custom .btn');
        const $tabs = dialog.$wrapper.find('.tab-content-dialog');
        const targetId = $(this).data('target');

        // ACtive tab code 

        $buttons.removeClass('active_tab');
        $tabs.removeClass('active_tab');
        $(this).addClass('active_tab');

        if (targetId === "sb3") {
            $("#sb3").hide();
            dialog.set_df_property('section1', 'hidden', 0);
            dialog.set_df_property('sb7', 'hidden', 0);
            dialog.set_df_property('sb2', 'hidden', 0);
            generate_workflow_action_buttons(frm, dialog, action_list)
        } else {
            $("#sb3").hide();
            dialog.set_df_property('sb2', 'hidden', 1);
            dialog.set_df_property('section1', 'hidden', 1);
            dialog.set_df_property('sb7', 'hidden', 1);
        }
        dialog.$wrapper.find(`#${targetId}`).addClass('active_tab');
    });
   
}


function render_html_fields(frm){
    var htmlTermElement = frm.get_field("html_term");
    if (htmlTermElement) {
        var isNewForm = frm.is_new(); //form is new so default it will unchecked otherwise checked
        htmlTermElement.html(`
            <p>
                <input type="checkbox" id="terms-checkbox" style="margin-right: 10px;" ${isNewForm ? '' : 'checked'}>
                I/We hereby agree to abide by the terms and conditions and guidelines under the Madhya Pradesh Outdoor Advertisement Media Rules, 2017 or any rules framed by the competent authority.
                I/We confirm that the above information is true and correct. If any adverse findings are discovered, I/We accept that this registration may be cancelled.
            </p>
        `);
        document.getElementById("terms-checkbox").addEventListener("change", function (event) {
        // Validate mandatory fields before allowing checkbox to be checked
        let meta = frappe.get_meta(frm.doc.doctype);
        let missingFields = [];
        var allFieldsValid = true;

        meta.fields.forEach((value) => {
            if (!["Section Break", "Column Break"].includes(value.fieldtype)) {
            // Check if the field is required, visible, and empty
            if (value.reqd && value.hidden == 0 && !frm.doc[value.fieldname]) {
                allFieldsValid = false;
                missingFields.push(value.label);
            }

            }
        });

        // If all fields are valid, allow checkbox to be checked, otherwise show a message
        if (!allFieldsValid) {
            event.preventDefault();
            frappe.msgprint({
            title: __('Missing Fields'),
            message: __('Please fill in the following mandatory fields:') + '<br><br>' + missingFields.join('<br>'),
            indicator: 'red'
            });
            this.checked = false;
            frm.termsChecked = false;
        } else {
            frm.termsChecked = this.checked;
        }
        });
    }

}


