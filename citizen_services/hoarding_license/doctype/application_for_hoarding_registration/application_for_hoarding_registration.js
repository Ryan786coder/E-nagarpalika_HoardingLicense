// Copyright (c) 2025, Sadikur Rahman and contributors
// For license information, please see license.txt

frappe.ui.form.on("Application For Hoarding Registration", {
 	refresh(frm) {
        frm.disable_save();
        set_typology_filter(frm);
        set_type_filter(frm);
        set_sub_type_filter(frm);
        frm.fields_dict.search.$input.addClass('btn-primary');
        frm.fields_dict.search.$wrapper
        .css('width', '100%');
          
        frm.fields_dict.search.$input.css({
            'margin-top': '24px',
            'width': '120px',
            'height': '32px',
        });
        frm.fields_dict.fetch_processing_fee_data.$input.addClass('btn-primary');
        frm.fields_dict.fetch_processing_fee_data.$wrapper
        .css('width', '100%');
          
        frm.fields_dict.fetch_processing_fee_data.$input.css({
            'margin-top': '3px',
            'width': '320px',
            'height': '32px',
        });
        frm.fields_dict.preview.$input.addClass('btn-primary');
        frm.fields_dict.preview.$wrapper
        .css('width', '100%')
        .addClass('d-flex justify-content-end');
          
        frm.fields_dict.preview.$input.css({
            'width': '120px',
            'height': '35.38px',
        });

        frm.page.set_title("Application for Hoarding Registration")

        if(frappe.session.user!="Administrator" && frm.is_new()) {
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
                frm.set_value("ulb",r.message.for_value);
                frm.refresh_field("ulb");
            }
            }
            });
	    }

        frm.set_df_property("table_pgea", "cannot_add_rows", true)
        frm.set_df_property("table_pgea", "cannot_delete_rows", true)

 	},
    onload_post_render: function (frm) {
        if (!frm.is_new()) { 
            render_workflow_popup(frm);
        }
    },
    search: function(frm) {
        if (frm.doc.ulb && frm.doc.registration_number) {
            get_registration_data(frm);
        }else{
            frappe.msgprint(__('Please fill the mandatory fields.'));
        }
    },
    demand_draft: function(frm) {
        if (frm.doc.demand_draft) {
            frm.set_value('cheque', 0);  
        }
    },

    cheque: function(frm) {
        if (frm.doc.cheque) {
            frm.set_value('demand_draft', 0);  
        }
    },
    fetch_processing_fee_data(frm) {
        frm.clear_table('table_pgea');
        (frm.doc.table_vnyc || []).forEach(function(row) {
            let new_row = frm.add_child('table_pgea');
            new_row.typology = row.typology;
            new_row.typology_name = row.typology_name;
            new_row.type_of_omd = row.hoarding_type;
            new_row.type_name = row.type_name;
            new_row.size = row.area;
            new_row.license_fee = row.license_fee;
        });

        frm.refresh_field('table_pgea');  
        

        let total = 0;
        (frm.doc.table_vnyc || []).forEach(row => {
            let row_total = row.total_amount;
            total += row_total;
        });

        frm.set_value('application_processing_fee', total);
        frm.refresh_field('application_processing_fee');
        
    },
    preview(frm) {
        if (!all_mandatory_filled(frm)) {
            return;
        }
        
        if(frm.doc.application_processing_fee > 0) {
            render_preview_popup(frm);
        }else{
            msgprint("Please click on 'Fetch Processing Fee Data' to generate Total Processing Fee")
        }
    }
  
 });

   $(document).on('click', '#submit_button', function() {
        const frm = cur_frm;
        frm.save()
            .then(() => {
                frappe.msgprint({
                    message: __('Your application has been submitted successfully: {0}', [frm.doc.name]),
                    title: __('Success'),
                    indicator: 'green',
                    primary_action: {
                        label: __('Home'),
                        action: function() {
                            window.location.href = '/app/hoarding-license';  
                        }
                    }
                });
            })
            .catch(err => {
                frappe.msgprint(__('Error while submitting: {0}', [err]));
            });
    });



function getWorkflowHeader(state) {
    const workflowMap = {
        "Pending": "Document Verification (Pending)",
        "Approved by Clerk": "Document Verification (Approved by Clerk)",
        "Inspection Done": "Document Verification (Inspection Done)",
        "Payment Collected":"Document Verification (Payment Collected)",
        "Approved by HOD": "Document Verification (Approved by HOD)"
    };

    return workflowMap[state]
}

function get_workflow_actions(frm) {
    return new Promise((resolve, reject) => {
        frappe.call({
            method: "citizen_services.hoarding_license.utils.workflow.get_action",
            args: {
                "doctype": "Application For Hoarding Registration",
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




 function all_mandatory_filled(frm) {
    const missing = [];

    frm.meta.fields.forEach(df => {
        if (!df.reqd) return;

        // Child table
        if (df.fieldtype === 'Table') {
            const rows = frm.doc[df.fieldname] || [];
            
            if (rows.length === 0) {
                missing.push(`${df.label} (table)`);
                return;
            }

    
            const child_meta = frappe.get_meta(df.options);
            const child_required_fields = (child_meta && child_meta.fields)
                ? child_meta.fields.filter(f => f.reqd)
                : [];

            
            rows.forEach((r, idx) => {
                child_required_fields.forEach(cf => {
                    const v = r[cf.fieldname];
                    const empty = (v === undefined || v === null || v === '');
                   
                    if (empty) {
                        missing.push(`${df.label} — Row ${idx + 1}: ${cf.label}`);
                    }
                });
            });
        } else {
            const v = frm.doc[df.fieldname];
            const empty = (v === undefined || v === null || v === '');
            if (empty) {
                missing.push(df.label);
            }
        }
    });

    if (missing.length) {
        frappe.msgprint({
            title: __('Please complete required fields'),
            message: `<div>Please fill the following mandatory fields before previewing:</div>
                      <ul style="margin-top:8px">${missing.map(m => `<li>${m}</li>`).join('')}</ul>`,
            indicator: 'red'
        });
        return false;
    }
    return true;
}

async function get_amount(frm, cdt, cdn) {
    let row = locals[cdt][cdn];

    if (row.typology && row.hoarding_type && row.sub_type && frm.doc.ulb) {
        try {
            let resp = await frappe.call({
                method: "citizen_services.hoarding_license.api.common_utils.get_charges_data",
                args: {
                    ulb: frm.doc.ulb,
                    typology: row.typology,
                    hoarding_type: row.hoarding_type,
                    sub_type: row.sub_type,
                }
            });

            if (resp.message) {
                frappe.model.set_value(cdt, cdn, 'amount_per_omd', resp.message.amount);
            } else {
                frappe.model.set_value(cdt, cdn, 'amount_per_omd', 0);
            }

        } catch (error) {
            console.error("Error fetching charges:", error);
        }
    }
}

async function get_license_fee_percentage(frm, cdt, cdn) {
    let row = locals[cdt][cdn];

    if (row.typology && row.hoarding_type && row.sub_type && frm.doc.ulb) {
        try {
            let resp = await frappe.call({
                method: "citizen_services.hoarding_license.api.common_utils.get_license_fee_percentage",
                args: {
                    ulb: frm.doc.ulb,
                    typology: row.typology,
                    hoarding_type: row.hoarding_type,
                    sub_type: row.sub_type,
                }
            });

            if (resp.message) {
                frappe.model.set_value(cdt, cdn, 'license_fee', (flt(resp.message.license_fee_percentage)/100)*flt(row.processing_fees));
            } else {
                frappe.model.set_value(cdt, cdn, 'license_fee', 0);
            }

        } catch (error) {
            console.error("Error fetching charges:", error);
        }
    }
}

function set_typology_filter(frm) {
  if (frm.fields_dict["table_vnyc"]) {
    frm.fields_dict["table_vnyc"].grid.get_field("typology").get_query = function (doc, cdt, cdn) {
      return {
        query: "citizen_services.hoarding_license.query.filter_query.get_typology",
        filters: { ulb: frm.doc.ulb },
      };
    };
  }
}

function set_type_filter(frm) {
  frm.fields_dict["table_vnyc"].grid.get_field("hoarding_type").get_query = function (doc, cdt, cdn) {
    let row = locals[cdt][cdn];
    return {
      query: "citizen_services.hoarding_license.query.filter_query.get_type",
      filters: {
        ulb: frm.doc.ulb,
        typology: row.typology
      },
    };
  };
}

  
function set_sub_type_filter(frm) {
  frm.fields_dict["table_vnyc"].grid.get_field("sub_type").get_query = function (doc, cdt, cdn) {
    let row = locals[cdt][cdn];
    return {
      query: "citizen_services.hoarding_license.query.filter_query.get_sub_type",
      filters: {
        ulb: frm.doc.ulb,
        typology: row.typology,
        hoarding_type: row.hoarding_type
      },
    };
  };
}


async function get_registration_data(frm) {
    try {
            let resp = await frappe.call({
                method: "citizen_services.hoarding_license.doctype.application_for_hoarding_registration.application_for_hoarding_registration.get_company_data",
                args: {
                    ulb: frm.doc.ulb,
                    registration_number: frm.doc.registration_number,
                }
            });

            if (resp.message) {
                if (resp.message.owners) {
                    frm.set_value('applicant_name', resp.message.owners[0].name1);
                    frm.set_value('mobile_number', resp.message.owners[0].mobile_number);
                    frm.set_value('email_id', resp.message.owners[0].email);
                }   else {
                    frappe.msgprint(__('No Data found for given filters.'));
                }
            } 
        } catch (error) {
            console.error("Error fetching charges:", error);
        }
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
            const action = $(this).data('action');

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
                action: action,
                attachments: dialog.get_field('attachment_obj').get_value(),
                remarks: dialog_remarks
            },
            callback: function (r) {
                frm.refresh_fields();
                
                let notif = frappe.msgprint({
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

async function render_preview_popup(frm) {
    let dialog = new frappe.ui.Dialog({
        title: __(''),
        fields: [
            {
                fieldtype: 'HTML',
                fieldname: 'html_field'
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

     dialog.fields_dict.html_field.$wrapper.html(
        frappe.render_template("hoarding_application", {
            data: {
                ...frm.doc
            }
        })
    );
    dialog.show();
    dialog.$wrapper.on('click', '.close-btn', function () {
        dialog.hide();
    
    });
    dialog.$wrapper.on('click', '#submit_button', function () {
        dialog.hide();
    
    });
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
        frappe.render_template("hoarding_application_action", {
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
            ulb: frm.doc.ulb,
            category: "Hoarding License Registration",
            application_no: frm.doc.name
        };

        frappe.set_route("hoarding-cashdesk");


    });



    /*
    dialog.$wrapper.find('.generate-cert-btn').on('click', async function () {
        try {
            let marew = await frappe.db.get_value(
                "Hoarding Non Company License Master",
                { application_number: frm.doc.name },
                "name"
            );

            if (!marew || !marew.message || !marew.message.name) {
                frappe.msgprint(__("No related 'Hoarding Non Company License Master' record found."));
                return;
            }

            let url = frappe.urllib.get_full_url(
                "/api/method/citizen_services.hoarding_license.page.hoarding_certificate.hoarding_certificate.download_custom_pdf"
            );
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Frappe-CSRF-Token': frappe.csrf_token
                },
                body: JSON.stringify({
                    document_ids: [marew.message.name],
                    certificate_type: "Hoarding License Registration",
                    office_copy: true
                })
            });

            if (!response.ok) {
                throw new Error("Network response was not ok: " + response.statusText);
            }

            const blob = await response.blob();
            const filename = "Hoarding_Certificates.pdf";

            const link = document.createElement('a');
            link.href = window.URL.createObjectURL(blob);
            link.download = filename;
            link.click();


             const reader = new FileReader();
            reader.onloadend = async function () {
                const base64data = reader.result.split(',')[1]; 

                await frappe.call({
                    method: "citizen_services.hoarding_license.page.hoarding_certificate.hoarding_certificate.save_esigned_certificate",
                    args: {
                        docname: marew.message.name,
                        pdf_base64: base64data,
                        filename: "Hoarding_Certificates.pdf",
                        cashdesk_id: "",
                        receipt_no: ""
                    },
                    callback: function(r) {
                        
                    }
                });
            };
            reader.readAsDataURL(blob);

        } catch (error) {
            console.error("Error generating certificates:", error);
            frappe.msgprint(__("An error occurred while generating the certificates. Please try again."));
        }
    });

   
    dialog.$wrapper.find('.e-sign-btn').on('click', async function () {
        // Declare variables upfront so they're accessible in catch block
        let esigner_url = '', digi_id = '', hoarding_id = '';

        try {
            // Call the backend to initiate digital signature
            const result = await frappe.call({
                method: 'citizen_services.hoarding_license.doctype.application_for_hoarding_registration.application_for_hoarding_registration.digi_sign_method',
                args: { name: frm.doc.name },
            });

            // Check if response exists
            if (!result.message) {
                frappe.msgprint(__('No response from digital signature service.'));
                console.error('digi_sign_method returned empty message:', result);
                return;
            }

            // Destructure safely
            [esigner_url, digi_id] = result.message;
            console.log("Digital Signature Response:", result.message);

            // Call external Emudra status check
            const res = await enp_integration.emudra.emudra_status_check(digi_id, esigner_url);

            if (res.status === 'Completed') {
                // Update signature info in Frappe
                await frappe.call({
                    method: 'citizen_services.hoarding_license.doctype.application_for_hoarding_registration.application_for_hoarding_registration.update_digi_sign',
                    args: {
                        digi_id,
                        e_sig_url: res.file_url,
                        application_number: frm.doc.name,
                    },
                    callback: () => {
                        frappe.msgprint(__(`Certificate is digitally signed for ${digi_id}`));
                        window.location.reload();
                    },
                });
            } else {
                frappe.msgprint(__('Digital signature not completed yet.'));
            }
        } catch (err) {
            frappe.msgprint(__('Failed to fetch signature status.'));
            console.error("Signature Check Error:", err, { esigner_url, digi_id });

            // Log error in backend
            await frappe.call({
                method: 'citizen_services.hoarding_license.doctype.application_for_hoarding_registration.application_for_hoarding_registration.error_log_digital_signature',
                args: {
                    hoarding_id: digi_id || '',
                    error_message: err.message || "Unknown error",
                    error_stack: err.stack || "",
                },
            });
        }
    });*/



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


frappe.ui.form.on('Processing Fee Section Details', {
    sub_type(frm, cdt, cdn) {
        get_amount(frm, cdt, cdn);
    },
    hoarding_type(frm, cdt, cdn) {
        get_amount(frm, cdt, cdn);
    },
    typology(frm, cdt, cdn) {
        get_amount(frm, cdt, cdn);
    },
    height(frm, cdt, cdn) {
        let row = locals[cdt][cdn];
        frappe.model.set_value(cdt, cdn, 'area', row.height*row.width);
    },
    width(frm, cdt, cdn) {
        let row = locals[cdt][cdn];
        frappe.model.set_value(cdt, cdn, 'area', row.height*row.width);
    },
    number_of_omds(frm, cdt, cdn) {
        let row = locals[cdt][cdn];
        frappe.model.set_value(cdt, cdn, 'processing_fees', row.number_of_omds*row.amount_per_omd);
        frappe.model.set_value(cdt, cdn, 'total_amount', row.number_of_omds*row.amount_per_omd);
    
        setTimeout(() => {
        //get_license_fee_percentage(frm, cdt, cdn);
        //setTimeout(() => {
        //    row = locals[cdt][cdn]; 
        //    frappe.model.set_value(cdt, cdn, 'total_amount', row.processing_fees + row.license_fee);
        //}, 500); 

    }, 300); 
        
    },

});
