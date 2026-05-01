// Copyright (c) 2025, SRIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Marriage Certificate Registration", {
    validate(frm) {
        if (!frm.doc.terms_conditions) {
            frappe.throw("Please agree to the Terms and Conditions.");
        }
    },
    before_save(frm) {
        validate_mandatory_fields(frm);
        validate_attachment_final(frm);
    },
	async refresh(frm) {
        let field = frm.fields_dict['i_consent'];

        field.$wrapper.find('.label-area')
            .html('I confirm I have prepared all required documents before submitting.<span class="mandatory">*</span>');

        if (!$('#consent-style').length) {
            $('head').append(`
                <style id="consent-style">
                    .mandatory {
                        color: red !important;
                        font-weight: bold;
                        font-size: 16px; /* bigger star */
                    }
                    /* Increase checkbox size */
                    .input-with-feedback[type="checkbox"][data-fieldname="i_consent"] {
                        transform: scale(1.3); /* make it bigger */
                        margin-right: 6px;
                    }
                    /* Increase label font size */
                    [data-fieldname="i_consent"] .label-area {
                        font-size: 15px;
                        font-weight: 600;
                    }
                </style>
            `);
        }

        frm.fields_dict['i_consent'].$wrapper.css("margin-left", "40px");

        setUpInfoPage(frm);
        saveAndNextValidations(frm)

        if (!frm.is_new()) {
            frm.set_read_only();
        }

        setup_mobile_number_validation(frm, [
            "bride_mobile_no",
            "groom_mobile_no",
            "mcb_mobile_no",
            "witness_one_mobile_number",
            "witness_two_mobile_number"
        ]);

        setup_pincode_validation(frm, [
            "bride_pincode",
            "groom_pincode",
            "mcb_pincode",
            "witness_one_pincode",
            "witness_two_pincode",
            "venue_pincode"
        ]);

        // frm.add_custom_button("TEST", async function() {
        //     await frappe.call({
        //         method: "citizen_services.Test.test.test",
        //         callback: async function(r) {
        //             console.log("hrere is the data")
        //             console.log(r)
        //             if(r.message){
        //                 console.log(r.message)
        //                 const file_url = r.message.file_url;
        //                 await window.open(file_url, "_blank")
        //             }
        //         }
        //     })
        // })
        customize_checkbox_with_link(frm);

        let $actions_area = frm.page.wrapper.find('.actions-btn-group');

        if (!$('.my-custom-btns').length) {
            let $btn_group = $(`
                <div class="my-custom-btns" style="display:flex; margin-right:2px;">
                    <button class="btn btn-sm btn-primary">💸 Cash Desk</button>
                    <button class="btn btn-sm btn-primary">📝 Action Items</button>
                </div>
            `);

            if (!frm.doc.__islocal && !frm.is_new()) {
                let $new_reg_btn = $(`<button class="btn btn-sm btn-primary">➕ New Registration</button>`);
                $btn_group.append($new_reg_btn);

                if (frm.doc.workflow_state === "Updated" || frm.doc.workflow_state === "Completed") {

                    let $download_btn = $(`<button class="btn btn-sm btn-success">
                        📄 Download Certificate
                    </button>`);

                    $download_btn.on("click", function () {

                        const url =
                            "/api/method/citizen_services.marriage_certificate.search_download_certificate" +
                            "?reg_id=" + encodeURIComponent(frm.doc.name);

                        window.open(url);

                    });

                    $btn_group.append($download_btn);
                }

                else {
                    let $take_action_btn = $(`<button class="btn btn-sm btn-success">Take Action</button>`);
                    $take_action_btn.on("click", function () {
                        open_dialog_box(frm.doc.name);
                    });
                    $btn_group.append($take_action_btn);
                }
            }


            $btn_group.find('button:nth-child(1)').on('click', function () {
                frappe.set_route("app", "cs-mc-cash-desk");
                window.location.reload();
            });
            $btn_group.find('button:nth-child(2)').on('click', function () {
                frappe.set_route("app", "mc-cs-action-item");
                window.location.reload();
            });
            $btn_group.find('button:nth-child(3)').on('click', function () {
                frappe.set_route("app", "marriage-certificate-registration", "new-marriage-certificate");
                window.location.reload()
            });

            $actions_area.before($btn_group);
        }

        frm.page.actions.remove();

        displayApplicationDateTime(frm);
        let attachment_fields = [
            'venue_doc_attachment',
            'bride_doc_attachment',
            'groom_doc_attachment',
            'witness_one_attachment',
            'witness_two_attachment'
        ]

        attachment_fields.forEach(field_name => {
            frm.set_df_property(field_name, 'cannot_add_rows', true)
            frm.set_df_property(field_name, 'cannot_delete_rows', true)
        })

        if (frm.is_new()){
            await frappe.call({
                doc: frm.doc,
                method: "fetch_and_set_attachment_data",
                args: {
                    config_list: ["Venue Info", "Bride Info", "Groom Info", "Witness One Info", "Witness Two Info"]
                },
                callback: () => {
                    frm.refresh_fields(["venue_doc_attachment", "bride_doc_attachment", "groom_doc_attachment", "witness_one_attachment", "witness_two_attachment"]);
                }
            });
        }

        let aadhaar_btn_details = [
            {"col_break_1": "column_break_rpbs", "col_break_2": "column_break_agjw", "field_name": "bride_verify_btn"},
            {"col_break_1": "column_break_grpbs", "col_break_2": "column_break_gagjw", "field_name": "groom_verify_btn"},
        ]

        aadhaar_btn_details.forEach(detail => {
            aadhaar_btn_styling(
                detail.col_break_1,
                detail.col_break_2,
                detail.field_name
            )
        })

        let attach_fields = [
            'witness_one_id_proof',
            'witness_two_id_proof'
        ]

        attach_fields.forEach(field_name => {
            common_attach_styling(field_name)
        })

        frm.page.wrapper.find('.form-tabs .nav-link').on('click', function() {
            let active_tab = $(this).text().trim();
            if (active_tab === "Review  & Submit") {
                render_review_section(frm);
            }
        });
	},
    marriage_tradition (frm) {
        mt_handler(frm);
    },
    venue_type (frm) {
        vt_handler(frm);
    },
    bride_marital_status(frm) {
        frm.events.handle_spouse_attachment(frm, "bride");
    },
    groom_marital_status(frm) {
        frm.events.handle_spouse_attachment(frm, "groom");
    },
    handle_spouse_attachment(frm, person) {
        let field = person + "_doc_attachment";
        // Remove old spouse certificates
        frm.doc[field] = (frm.doc[field] || []).filter(
            row => row.attachment_type !== "Divorce Certificate of Spouse" &&
                   row.attachment_type !== "Death Certificate of Spouse"
        );

        if (person === "bride") {
            if (frm.doc.bride_marital_status === "Divorcee") {
                frm.add_child(field, {
                    attachment_type: "Divorce Certificate of Spouse",
                    mandatory: 1
                });
            } else if (frm.doc.bride_marital_status === "Widow") {
                frm.add_child(field, {
                    attachment_type: "Death Certificate of Spouse",
                    mandatory: 1
                });
            }
        }

        if (person === "groom") {
            if (frm.doc.groom_marital_status === "Divorcee") {
                frm.add_child(field, {
                    attachment_type: "Divorce Certificate of Spouse",
                    mandatory: 1
                });
            } else if (frm.doc.groom_marital_status === "Widower") {
                frm.add_child(field, {
                    attachment_type: "Death Certificate of Spouse",
                    mandatory: 1
                });
            }
        }

        frm.refresh_field(field);
    },
    after_save(frm) {
        if (!frm.is_new()) {
            frappe.after_ajax(() => {
                setTimeout(() => {
                    const success_popup = new frappe.ui.Dialog({
                        title: '',
                        size: 'small',
                        primary_action_label: '',
                        fields: [
                            {
                                fieldname: 'html_content',
                                fieldtype: 'HTML',
                                options: `
                                    <div style="text-align: center; padding: 30px;">
                                        <div style="font-size: 48px; color: green;">
                                            <i class="fa fa-check-circle"></i>
                                        </div>
                                        <div style="color: green; font-weight: bold; margin-top: 10px;">Success</div>
                                        <div style="margin-top: 10px;">Your application has been submitted successfully</div>
                                        <div style="margin-top: 15px; font-weight: bold;">
                                            Your Application No. is ${frm.doc.name}
                                        </div>

                                        <button class="btn btn-primary" style="margin-top: 20px; background-color: #003366;" id="make_another_btn">
                                            Make Another Registration
                                        </button>
                                        <div style="margin-top: 10px;">
                                            <a href="/app/marriage-certificates" style="text-decoration: underline; color: #0645AD;">Return to Home</a>
                                        </div>
                                    </div>
                                `
                            }
                        ]
                    });

                    success_popup.show();

                    success_popup.$wrapper.find('#make_another_btn').on('click', function () {
                        success_popup.hide();
                        frappe.new_doc('Marriage Certificate Registration');
                    });
                }, 300);
            });
        }
    },
    date_of_marriage(frm) {
        if (frm.doc.date_of_marriage) {
            let today = frappe.datetime.get_today();

            if (frm.doc.date_of_marriage > today) {
                frappe.msgprint(__('Date of Marriage cannot be in the future.'));
                frappe.validated = false;
                frm.set_value("date_of_marriage", null);
            }
            frm.set_value("bride_dob", null)
            frm.set_value("groom_dob", null)
        }
        affidavit_pastdays_handler(frm);
    },
	bride_dob(frm) {
        if (!frm.doc.date_of_marriage){
            frm.set_value("bride_dob", null)
            frappe.throw("Please select the Date of Marriage before entering Date of Birth.");
        }

        if (frm.doc.bride_dob) {
            let dob = frappe.datetime.str_to_obj(frm.doc.bride_dob);
            let dom = frappe.datetime.str_to_obj(frm.doc.date_of_marriage);

            let years = dom.getFullYear() - dob.getFullYear();
            let months = dom.getMonth() - dob.getMonth();
            let days = dom.getDate() - dob.getDate();

            if (days < 0) {
                months--;
                days += new Date(dom.getFullYear(), dom.getMonth(), 0).getDate();
            }

            if (months < 0) {
                years--;
                months += 12;
            }

            if (years < 18) {
                frappe.msgprint(__('Bride must be at least 18 years old on date of marriage.'));
                frappe.validated = false;
                frm.set_value("bride_dob", null);
                frm.set_value("bride_years", null);
                frm.set_value("bride_months", null);
                return;
            }
            frm.set_value("bride_years", years || 0);
            frm.set_value("bride_months", !months ? "0" : months);
        }
    },
	groom_dob(frm) {
        if (!frm.doc.date_of_marriage){
            frm.set_value("groom_dob", null)
            frappe.throw("Please select the Date of Marriage before entering Date of Birth.");
        }

        if (frm.doc.groom_dob) {
            let dob = frappe.datetime.str_to_obj(frm.doc.groom_dob);
            let dom = frappe.datetime.str_to_obj(frm.doc.date_of_marriage);

            let years = dom.getFullYear() - dob.getFullYear();
            let months = dom.getMonth() - dob.getMonth();
            let days = dom.getDate() - dob.getDate();

            if (days < 0) {
                months--;  
                days += new Date(dom.getFullYear(), dom.getMonth(), 0).getDate();
            }

            if (months < 0) {
                years--;
                months += 12;
            }

            if (years < 21) {
                frappe.msgprint(__('Groom must be at least 21 years old on date of marriage.'));
                frappe.validated = false;
                frm.set_value("groom_dob", null);
                frm.set_value("groom_years", null);
                frm.set_value("groom_months", null);
                return;
            }

            frm.set_value("groom_years", years || 0);
            frm.set_value("groom_months", !months ? "0" : months);
        }
    },
    bride_verify_btn(frm) {
        if (!/^\d{9}$/.test(frm.doc.bride_samagra)) {
            frappe.msgprint({
                title: __("Validation Failed"),
                message: __("Samagra ID must be exactly 9 digits"),
                indicator: "red"
            });
            return;
        }
        citizen_services.open_samagra_dialog(frm, brideDetailsMapping, frm.doc.bride_samagra, function(success) {
            if (success) {
                change_btn_to_verified("bride_verify_btn");
            }
        });
    },
    groom_verify_btn(frm) {
        if (!/^\d{9}$/.test(frm.doc.groom_samagra)) {
            frappe.msgprint({
                title: __("Validation Failed"),
                message: __("Samagra ID must be exactly 9 digits"),
                indicator: "red"
            });
            return;
        }
        citizen_services.open_samagra_dialog(frm, groomDetailsMapping, frm.doc.groom_samagra, function(success) {
            if (success) {
                change_btn_to_verified("groom_verify_btn");
            }
        });
    },
    onload_post_render: function (frm) {
        if (!frm.is_new() && frm.doc.workflow_state != "Completed" && frm.doc.workflow_state != "Updated"){
            open_dialog_box(frm.doc.name);
            if(frm.doc.groom_is_verified){
                change_btn_to_verified("groom_verify_btn");
            }
            if(frm.doc.bride_is_verified){
                change_btn_to_verified("bride_verify_btn");
            }
        }
    },
});

frappe.ui.form.on("Marriage Certificate Document Template", {
    attachment_action(frm, cdt, cdn) {
        validate_attachment(frm, cdt, cdn);
    },
    attachment_type(frm, cdt, cdn) {
        validate_attachment(frm, cdt, cdn);
    }
});

function clear_attachment(frm, cdt, cdn) {
    frappe.model.set_value(cdt, cdn, "attachment_action", null);
}

function validate_attachment(frm, cdt, cdn) {
    let row = locals[cdt][cdn];
    if (!row || !row.attachment_action) return;

    let desc = (row.attachment_type || "").toLowerCase();

    frappe.call({
        method: "frappe.client.get_list",
        args: {
            doctype: "File",
            fields: ["file_url", "file_size"],
            filters: { file_url: row.attachment_action },
            limit: 1
        },
        callback: function(res) {

            if (!res.message || res.message.length === 0) {
                clear_attachment(frm, cdt, cdn);
                frappe.throw("Invalid file. File not found.");
            }

            let file = res.message[0];
            let url = file.file_url || "";
            let size = file.file_size || 0;

            const ext = url.split(".").pop().toLowerCase();

            const excel_ext = ["xls", "xlsx", "xlsm", "csv"];
            if (excel_ext.includes(ext)) {
                clear_attachment(frm, cdt, cdn);
                frappe.throw("Excel files are not allowed as attachments.");
            }

            let max = 10 * 1024 * 1024;
            if (size > max) {
                clear_attachment(frm, cdt, cdn);
                frappe.throw("File too large. Maximum allowed size is 10 MB.");
            }

            if (desc.includes("photo")) {
                const allowed_photo_ext = ["jpg", "jpeg", "png"];

                if (!allowed_photo_ext.includes(ext)) {
                    clear_attachment(frm, cdt, cdn);
                    frappe.throw(
                        `Invalid photo format. Allowed: JPG, JPEG, PNG. Uploaded: ${ext}`
                    );
                }
            }
        }
    });
}

function validate_mandatory_fields(frm) {
    const fields = frm.meta.fields;

    // Main doc mandatory checks
    for (let df of fields) {
        if (df.reqd && !frm.doc[df.fieldname]) {
            frappe.throw(`Mandatory field missing: <b>${df.label}</b>`);
        }
    }

    // Child table mandatory checks
    for (let df of fields) {
        if (df.fieldtype === "Table" && frm.doc[df.fieldname]) {
            const rows = frm.doc[df.fieldname];
            for (let row of rows) {
                const child_fields = frappe.get_meta(row.doctype).fields;

                for (let cdf of child_fields) {
                    if (cdf.reqd && !row[cdf.fieldname]) {
                        frappe.throw(
                            `Mandatory field missing in <b>${df.label}</b>: <b>${cdf.label}</b>`
                        );
                    }
                }
            }
        }
    }
}

function validate_attachment_final(frm) {
    const attachment_fields = [
        "bride_doc_attachment",
        "groom_doc_attachment",
        "venue_doc_attachment",
        "witness_one_doc_attachment",
        "witness_two_doc_attachment",
    ];

    for (let field of attachment_fields) {
        const rows = frm.doc[field] || [];

        for (let row of rows) {
            if (row.mandatory && !row.attachment_action) {
                frappe.throw(
                    `Please attach the following document: <b>${row.attachment_type}</b>`
                );
            }
        }
    }
}

function affidavit_pastdays_handler(frm) {
    frappe.call({
        doc: frm.doc,
        method: "affidavit_pastdays_handler",
        callback: function(r) {
            if(r.message) {
                r.message.forEach(row => {
                    let d = frm.doc.venue_doc_attachment.find(x => x.name === row.name);
                    if (d) {
                        d.mandatory = row.mandatory;
                    }
                });
                frm.refresh_field("venue_doc_attachment");
            }
        }
    })
}

function vt_handler(frm) {
    frappe.call({
        doc: frm.doc,
        method: "vt_handler",
        callback: function(r) {
            if(r.message) {
                r.message.forEach(row => {
                    let d = frm.doc.venue_doc_attachment.find(x => x.name === row.name);
                    if (d) {
                        d.mandatory = row.mandatory;
                    }
                });
                frm.refresh_field("venue_doc_attachment");
            }
        }
    })
}


function mt_handler(frm) {
    frappe.call({
        doc: frm.doc,
        method: "mt_handler",
        callback: function(r) {
            if(r.message) {
                r.message.forEach(row => {
                    let d = frm.doc.venue_doc_attachment.find(x => x.name === row.name);
                    if (d) {
                        d.mandatory = row.mandatory;
                    }
                });
                frm.refresh_field("venue_doc_attachment"); // refresh UI
            }
        }
    })
}

function saveAndNextValidations(frm) {
    $(document).on("show.bs.tab", ".nav-link", function(e) {
        let current_tab = $(".nav-link[aria-selected='true']").data("fieldname");

        if (current_tab === "tab_break_azrw") {
            frm.$wrapper.find('#confirm_terms_checkbox').css({
                'transform': 'scale(1.3)',
                'transform-origin': 'center',
                'vertical-align': 'middle',
                'cursor': 'pointer'
            });

            frm.$wrapper.find('label[for="confirm_terms_checkbox"]').css({
                'margin-left': '5px'
            });
        }
    });
}

function check_bride_information(frm) {
    let valid = true;

    (frm.doc.bride_doc_attachment || []).forEach(row => {
        if (row.mandatory == "1" && !row.attachment_action) {
            frappe.msgprint(`Please add the mandatory attachment: ${row.attachment_type || "Attachment"}`);
            valid = false;
        }
    });

    return valid;
}

function check_groom_information(frm) {
    let valid = true;

    (frm.doc.groom_doc_attachment || []).forEach(row => {
        if (row.mandatory == "1" && !row.attachment_action) {
            frappe.msgprint(`Please add the mandatory attachment: ${row.attachment_type || "Attachment"}`);
            valid = false;
        }
    });

    return valid;
}

function check_venue_information(frm) {
    let valid = true;

    (frm.doc.venue_doc_attachment || []).forEach(row => {
        if (row.mandatory == "1" && !row.attachment_action) {
            frappe.msgprint(`Please add the mandatory attachment: ${row.attachment_type || "Attachment"}`);
            valid = false;
        }
    });

    return valid;
}

function check_witness_information(frm) {
    let valid = true;

    (frm.doc.witness_one_doc_attachment || []).forEach(row => {
        if (row.mandatory == "1" && !row.attachment_action) {
            frappe.msgprint(`Please add the mandatory attachment: ${row.attachment_type || "Attachment"}`);
            valid = false;
        }
    });

    (frm.doc.witness_two_doc_attachment || []).forEach(row => {
        if (row.mandatory == "1" && !row.attachment_action) {
            frappe.msgprint(`Please add the mandatory attachment: ${row.attachment_type || "Attachment"}`);
            valid = false;
        }
    });

    return valid;
}

function setUpInfoPage(frm) {
    const activeLangKey = frm._selected_template_lang || 'hindi_info';

    frappe.call({
        method: "frappe.client.get",
        args: { doctype: "Marriage Certificate Information Template" },
        callback: function(r) {
            frm.template_data = r.message || {};

            const engHtml = frm.template_data.eng_info || "";
            const hinHtml = frm.template_data.hindi_info || "";

            const currentHtml = (activeLangKey === 'hindi_info') ? hinHtml : engHtml;

            const wrapperHTML = `
                <div class="mc-template-wrapper" style="font-family: Arial, sans-serif; font-size:14px; line-height:1.6; border:1px solid #ddd; padding:15px; border-radius:6px;">
                    <div style="text-align:right; margin-bottom:10px;">
                        <button class="mc-toggle-btn" data-lang="hindi_info" style="${activeLangKey === 'hindi_info' ? 'background:#004aad;color:#fff;border:1px solid #004aad;' : 'background:#fff;color:#000;border:1px solid #ccc;'} padding:6px 12px; border-radius:4px; cursor:pointer; margin-right:5px;">Hindi</button>
                        <button class="mc-toggle-btn" data-lang="eng_info" style="${activeLangKey === 'eng_info' ? 'background:#004aad;color:#fff;border:1px solid #004aad;' : 'background:#fff;color:#000;border:1px solid #004aad;'} padding:6px 12px; border-radius:4px; cursor:pointer;">English</button>
                    </div>
                    <div class="mc-lang-content">${currentHtml}</div>
                </div>
            `;

            frm.set_df_property("info_html", "options", wrapperHTML);
            frm.refresh_field("info_html");

            if (!frm._mc_handlers_attached) {
                $(document).off('click.mc_toggle', '.mc-toggle-btn');

                $(document).on('click.mc_toggle', '.mc-toggle-btn', function(e) {
                    e.preventDefault();

                    const langKey = $(this).data('lang');
                    frm._selected_template_lang = langKey;

                    const $field_wrapper = frm.fields_dict["info_html"].$wrapper;
                    $field_wrapper.find('.mc-toggle-btn').each(function() {
                        if ($(this).data('lang') === langKey) {
                            $(this).css({'background':'#004aad','color':'#fff','border':'1px solid #004aad'});
                        } else {
                            $(this).css({'background':'#fff','color':'#000','border':'1px solid #ccc'});
                        }
                    });

                    const newHtml = (frm.template_data && frm.template_data[langKey]) ? frm.template_data[langKey] : '<p style="color:red;">No template found</p>';
                    $field_wrapper.find('.mc-lang-content').html(newHtml);
                });

                frm._mc_handlers_attached = true;
            }
        }
    });
}


function highlight_button(active) {
    let hindiBtn = document.getElementById("btn-hindi");
    let engBtn = document.getElementById("btn-english");

    if (active === "hindi") {
        hindiBtn.style.background = "#004aad";
        hindiBtn.style.color = "#fff";
        engBtn.style.background = "#fff";
        engBtn.style.color = "#000";
    } else {
        engBtn.style.background = "#004aad";
        engBtn.style.color = "#fff";
        hindiBtn.style.background = "#fff";
        hindiBtn.style.color = "#000";
    }
}


function show_template(frm, fieldname) {
    if (frm.template_data && frm.template_data[fieldname]) {
        frm.fields_dict["info_html"].$wrapper
            .find("#lang-content")
            .html(frm.template_data[fieldname]);
    } else {
        frm.fields_dict["info_html"].$wrapper
            .find("#lang-content")
            .html(`<p style="color:red;">No template found for ${fieldname}</p>`);
    }
}

function change_btn_to_verified(fieldname) {
    let btn = $(`button[data-fieldname="${fieldname}"]`);
    btn.html('<i class="fa fa-check" style="color: white;"></i>'); 
    btn.css({
        'background-color': '#28a745', // green
        'width': '30px',
        'height': '30px',
        'border-radius': '50%',
        'padding': '0',
        'min-width': '30px'
    });
}

function open_dialog_box(name) {
    frappe.require('/assets/citizen_services/js/apply_marriage_certificate.js', function() {
        marriage_certificate.apply_for_marriage_certificate_dialog.open_details(name);
    });    
}


let aadhaar_btn_styling = (col_break_1, col_break_2, btn) => {
    $('.form-layout .form-section .row').css({
        'display': 'flex',
        'flex-wrap': 'nowrap'
    });

    $(`[data-fieldname="${col_break_1}"], [data-fieldname="${col_break_2}"]`).css({
        'padding': '0',
        'margin': '0',
        'flex': '0 0 auto'
    });

    $(`[data-fieldname="${col_break_1}"]`).css('width', '50%');
    $(`[data-fieldname="${col_break_2}"]`).css({'width': '20%'});
    $(`button[data-fieldname="${btn}"]`).css({
        'background-color': 'blue',
        'color': 'white',
        'margin-top': '25px',
        'width': '30%',
        'height': '30px'
    });
}

let common_attach_styling = (field_name) => {

    let field = $(`[data-fieldname="${field_name}"]`);

    field.closest('.form-column').removeClass('col-sm-4').addClass('col-sm-12');

    field.css({
        'flex': '1 1 auto',
        'width': '100%'
    });

    field.find('.form-group').css({
        'display': 'flex',
        'flex-direction': 'row',
        'justify-content': 'flex-start',
        'align-items': 'flex-start',
        'width': '110%'
    });

    let labelBox = field.find('.clearfix');
    labelBox.css({
        'display': 'flex',
        'flex-direction': 'column',
        'flex-grow': '1',
        'flex-basis': '0',
        'max-width': '100%'
    });

    let helpBox = field.find('.help-box');
    labelBox.append(helpBox);
    helpBox.css({
        'display': 'block',
        'margin': '2px 0 0 0',
        'font-size': '12px',
        'color': '#6c757d',
        'white-space': 'normal',
        'max-width': '100%'
    });

    field.find('.control-input-wrapper').css({
        'flex-shrink': '0',
        'width': '300px',
        'margin-left': '30px'
    });

    let btn = field.find(`button[data-fieldname="${field_name}"]`);
    btn.text('Upload Document');
    btn.css({
        'width': '250px',
        'background-color': '',
        'color': ''
    });

    field.find('.help-popup').remove();
}

function displayApplicationDateTime(frm) {
    if (frm.is_new()) {
        const now = frappe.datetime.now_datetime();
        const [date_part, time_part] = now.split(" ");
        const [yyyy, mm, dd] = date_part.split("-");
        const formatted_date = `${dd} / ${mm} / ${yyyy}`;

        let [hours, minutes, seconds] = time_part.split(":");
        let period = "AM";
        hours = parseInt(hours);

        if (hours >= 12) {
            period = "PM";
            if (hours > 12) hours -= 12;
        } else if (hours === 0) {
            hours = 12;
        }

        const time_12hr = `${hours}:${minutes}:${seconds} ${period}`;

        frm.dashboard.clear_headline();
        frm.dashboard.set_headline(`
            <div style="color: #212529; margin-left: 2px;">
                Application Date & Time: 
                <span style="color: #007bff;">${formatted_date}</span> 
                <span style="color: #007bff;">${time_12hr}</span>
            </div>
        `);
    }
}

function setup_mobile_number_validation(frm, fieldnames) {
    fieldnames.forEach(fieldname => {
        const field = frm.fields_dict[fieldname];
        if (!field) return;

        field.df.onchange = () => {
            let value = frm.doc[fieldname] || "";
            value = value.replace(/\D/g, "");
            if (value.length > 10) {
                value = value.slice(0, 10);
            }
            frm.set_value(fieldname, value);
        };

        field.refresh_input();

        // Strict validation on blur
        field.$input && field.$input.on("blur", function () {
            const number = frm.doc[fieldname];

            if (number) {
                // must be exactly 10 digits
                if (!/^\d{10}$/.test(number)) {
                    frm.set_value(fieldname, null);
                    frappe.throw(`${frappe.meta.get_label(frm.doctype, fieldname, frm.doc)} must be exactly 10 digits.`);
                }

                // must start with 9, 8, 7, or 6
                if (!/^[9876]\d{9}$/.test(number)) {
                    frm.set_value(fieldname, null);
                    frappe.throw(`${frappe.meta.get_label(frm.doctype, fieldname, frm.doc)} must start with 9, 8, 7, or 6.`);
                }
            }
        });
    });
}

function setup_pincode_validation(frm, fieldnames) {
  // Regex: 6 digits, no leading zero, optional space after 3 digits
  const pinRegex = /^[1-9][0-9]{2}\s?[0-9]{3}$/;

  fieldnames.forEach(fieldname => {
    const field = frm.fields_dict[fieldname];
    if (!field) return;

    // On blur, validate value strictly
    field.$input && field.$input.on('blur', () => {
      const value = frm.doc[fieldname] ? String(frm.doc[fieldname]).trim() : '';
      if (!pinRegex.test(value)) {
        frappe.throw(
          `${frappe.meta.get_label(frm.doctype, fieldname, frm.doc)} must be a valid 6-digit Indian PIN (not starting with 0).`
        );
      }
      // Optionally re-set the sanitized formatted value
      frm.set_value(fieldname, value);
    });

    field.refresh_input();
  });
}



// ----------------------------------------------------------------Review & Submit ......


function render_review_section(frm) {
    let bride_html = render_attachment_block(
        frm,
        "Bride Attachments",
        frm.fields_dict["bride_doc_attachment"].grid.get_data() || []
    );

    let groom_html = render_attachment_block(
        frm,
        "Groom Attachments",
        frm.fields_dict["groom_doc_attachment"].grid.get_data() || []
    );

    let venue_html = render_attachment_block(
        frm,
        "Attachments",
        frm.fields_dict["venue_doc_attachment"].grid.get_data() || []
    );

    let witness_one_html = render_attachment_block(
        frm,
        "Witness One Attachments",
        frm.fields_dict["witness_one_doc_attachment"].grid.get_data() || []
    );

    let witness_two_html = render_attachment_block(
        frm,
        "Witness Two Attachments",
        frm.fields_dict["witness_two_doc_attachment"].grid.get_data() || []
    );

    let html = `
        <style>
            .review-section {
                border: 1px solid #e2e6ea;
                border-radius: 6px;
                padding: 15px 20px;
                margin-bottom: 20px;
                background: #fff;
            }
            .review-section h4 {
                font-size: 16px;
                font-weight: 600;
                margin: 0 0 10px 0;
                border-bottom: 1px solid #eaeaea;
                padding-bottom: 5px;
                color: #003366;
            }
            .review-row {
                display: flex;
                flex-wrap: wrap;
                margin-bottom: 8px;
            }
            .review-col {
                flex: 0 0 25%;
                max-width: 25%;
                font-size: 14px;
                line-height: 1.4;
                padding-right: 15px;
                margin-bottom: 5px;
            }
            .review-label {
                font-weight: 600;
                color: #444;
                display: block;
            }
            .review-value {
                font-weight: normal;  /* 👈 Not bold */
                color: #222;
            }
        </style>

        <!-- Bride Details -->
        <div class="review-section">
            <h4>Bride Details</h4>
            <div class="review-row">
                <div class="review-col">
                    <span class="review-label">Samagra No.</span>
                    <span class="review-value">${frm.doc.bride_samagra || ""}</span>
                </div>
            </div>

            <div class="review-row">
                <div class="review-col"><span class="review-label">Salutation</span><span class="review-value">${frm.doc.bride_salutation || ""}</span></div>
                <div class="review-col"><span class="review-label">First Name</span><span class="review-value">${frm.doc.bride_first_name || ""}</span></div>
                <div class="review-col"><span class="review-label">Middle Name</span><span class="review-value">${frm.doc.bride_middle_name || "-"}</span></div>
                <div class="review-col"><span class="review-label">Last Name</span><span class="review-value">${frm.doc.bride_last_name || ""}</span></div>
            </div>

            <div class="review-row">
                <div class="review-col"><span class="review-label">Marital Status</span><span class="review-value">${frm.doc.bride_marital_status || ""}</span></div>
                <div class="review-col"><span class="review-label">Date of Birth</span><span class="review-value">${frm.doc.bride_dob || ""}</span></div>
                <div class="review-col"><span class="review-label">Years</span><span class="review-value">${frm.doc.bride_years || ""}</span></div>
                <div class="review-col"><span class="review-label">Months</span><span class="review-value">${frm.doc.bride_months || ""}</span></div>
                <div class="review-col"><span class="review-label">Nationality</span><span class="review-value">${frm.doc.bride_nationality || ""}</span></div>
            </div>

            <h4>Contact Details</h4>
            <div class="review-row">
                <div class="review-col"><span class="review-label">Mobile Number</span><span class="review-value">${frm.doc.bride_mobile_no || ""}</span></div>
                <div class="review-col"><span class="review-label">Email ID</span><span class="review-value">${frm.doc.bride_email_id || ""}</span></div>
            </div>

            <h4>Father's Details</h4>
            <div class="review-row">
                <div class="review-col"><span class="review-label">Salutation</span><span class="review-value">${frm.doc.bride_father_salutation || ""}</span></div>
                <div class="review-col"><span class="review-label">First Name</span><span class="review-value">${frm.doc.bride_father_first_name || ""}</span></div>
                <div class="review-col"><span class="review-label">Middle Name</span><span class="review-value">${frm.doc.bride_father_middle_name || ""}</span></div>
                <div class="review-col"><span class="review-label">Last Name</span><span class="review-value">${frm.doc.bride_father_last_name || ""}</span></div>
            </div>

            <h4>Mother's Details</h4>
            <div class="review-row">
                <div class="review-col"><span class="review-label">Salutation</span><span class="review-value">${frm.doc.bride_mother_salutation || ""}</span></div>
                <div class="review-col"><span class="review-label">First Name</span><span class="review-value">${frm.doc.bride_mother_first_name || ""}</span></div>
                <div class="review-col"><span class="review-label">Middle Name</span><span class="review-value">${frm.doc.bride_mother_middle_name || ""}</span></div>
                <div class="review-col"><span class="review-label">Last Name</span><span class="review-value">${frm.doc.bride_mother_last_name || ""}</span></div>
            </div>

            <h4>Address</h4>
            <div class="review-row">
                <div class="review-col"><span class="review-label">Address</span><span class="review-value">${frm.doc.bride_address || ""}</span></div>
                <div class="review-col"><span class="review-label">Landmark</span><span class="review-value">${frm.doc.bride_landmark || ""}</span></div>
                <div class="review-col"><span class="review-label">City</span><span class="review-value">${frm.doc.bride_city || ""}</span></div>
                <div class="review-col"><span class="review-label">District</span><span class="review-value">${frm.doc.bride_district || ""}</span></div>
                <div class="review-col"><span class="review-label">State</span><span class="review-value">${frm.doc.bride_state || ""}</span></div>
                <div class="review-col"><span class="review-label">Pin Code</span><span class="review-value">${frm.doc.bride_pincode || ""}</span></div>
            </div>
        </div>

        <!-- Groom Details -->
        <div class="review-section">
            <h4>Groom Details</h4>
            <div class="review-row">
                <div class="review-col">
                    <span class="review-label">Samagra No.</span>
                    <span class="review-value">${frm.doc.groom_samagra || ""}</span>
                </div>
            </div>

            <div class="review-row">
                <div class="review-col"><span class="review-label">Salutation</span><span class="review-value">${frm.doc.groom_salutation || ""}</span></div>
                <div class="review-col"><span class="review-label">First Name</span><span class="review-value">${frm.doc.groom_first_name || ""}</span></div>
                <div class="review-col"><span class="review-label">Middle Name</span><span class="review-value">${frm.doc.groom_middle_name || "-"}</span></div>
                <div class="review-col"><span class="review-label">Last Name</span><span class="review-value">${frm.doc.groom_last_name || ""}</span></div>
            </div>

            <div class="review-row">
                <div class="review-col"><span class="review-label">Marital Status</span><span class="review-value">${frm.doc.groom_marital_status || ""}</span></div>
                <div class="review-col"><span class="review-label">Date of Birth</span><span class="review-value">${frm.doc.groom_dob || ""}</span></div>
                <div class="review-col"><span class="review-label">Years</span><span class="review-value">${frm.doc.groom_years || ""}</span></div>
                <div class="review-col"><span class="review-label">Months</span><span class="review-value">${frm.doc.groom_months || ""}</span></div>
                <div class="review-col"><span class="review-label">Nationality</span><span class="review-value">${frm.doc.groom_nationality || ""}</span></div>
            </div>

            <h4>Contact Details</h4>
            <div class="review-row">
                <div class="review-col"><span class="review-label">Mobile Number</span><span class="review-value">${frm.doc.groom_mobile_no || ""}</span></div>
                <div class="review-col"><span class="review-label">Email ID</span><span class="review-value">${frm.doc.groom_email_id || ""}</span></div>
            </div>

            <h4>Father's Details</h4>
            <div class="review-row">
                <div class="review-col"><span class="review-label">Salutation</span><span class="review-value">${frm.doc.groom_father_salutation || ""}</span></div>
                <div class="review-col"><span class="review-label">First Name</span><span class="review-value">${frm.doc.groom_father_first_name || ""}</span></div>
                <div class="review-col"><span class="review-label">Middle Name</span><span class="review-value">${frm.doc.groom_father_middle_name || ""}</span></div>
                <div class="review-col"><span class="review-label">Last Name</span><span class="review-value">${frm.doc.groom_father_last_name || ""}</span></div>
            </div>

            <h4>Mother's Details</h4>
            <div class="review-row">
                <div class="review-col"><span class="review-label">Salutation</span><span class="review-value">${frm.doc.groom_mother_salutation || ""}</span></div>
                <div class="review-col"><span class="review-label">First Name</span><span class="review-value">${frm.doc.groom_mother_first_name || ""}</span></div>
                <div class="review-col"><span class="review-label">Middle Name</span><span class="review-value">${frm.doc.groom_mother_middle_name || ""}</span></div>
                <div class="review-col"><span class="review-label">Last Name</span><span class="review-value">${frm.doc.groom_mother_last_name || ""}</span></div>
            </div>

            <h4>Address</h4>
            <div class="review-row">
                <div class="review-col"><span class="review-label">Address</span><span class="review-value">${frm.doc.groom_address || ""}</span></div>
                <div class="review-col"><span class="review-label">Landmark</span><span class="review-value">${frm.doc.groom_landmark || ""}</span></div>
                <div class="review-col"><span class="review-label">City</span><span class="review-value">${frm.doc.groom_city || ""}</span></div>
                <div class="review-col"><span class="review-label">District</span><span class="review-value">${frm.doc.groom_district || ""}</span></div>
                <div class="review-col"><span class="review-label">State</span><span class="review-value">${frm.doc.groom_state || ""}</span></div>
                <div class="review-col"><span class="review-label">Pin Code</span><span class="review-value">${frm.doc.groom_pincode || ""}</span></div>
            </div>
        </div>

        <!-- Marriage Details -->
        <div class="review-section">
            
            <!-- City of Marriage -->
            <h4>City of Marriage</h4>
            <div class="review-row">
                <div class="review-col">
                    <span class="review-label">City</span>
                    <span class="review-value"><b>${frm.doc.ulb_city_code || ""}</b></span>
                </div>
            </div>

            <!-- Marriage Information -->
            <h4>Marriage Information</h4>
            <div class="review-row">
                <div class="review-col">
                    <span class="review-label">Date of Marriage</span>
                    <span class="review-value"><b>${frm.doc.date_of_marriage || ""}</b></span>
                </div>
                <div class="review-col">
                    <span class="review-label">Marriage Tradition</span>
                    <span class="review-value"><b>${frm.doc.marriage_tradition || ""}</b></span>
                </div>
            </div>

            <!-- Marriage Venue Address -->
            <h4>Marriage Venue Address</h4>
            <div class="review-row">
                <div class="review-col">
                    <span class="review-label">Venue Type</span>
                    <span class="review-value"><b>${frm.doc.venue_type || ""}</b></span>
                </div>
                <div class="review-col">
                    <span class="review-label">Address</span>
                    <span class="review-value"><b>${frm.doc.venue_address || ""}</b></span>
                </div>
                <div class="review-col">
                    <span class="review-label">Landmark</span>
                    <span class="review-value"><b>${frm.doc.venue_landmark || ""}</b></span>
                </div>
                <div class="review-col">
                    <span class="review-label">City</span>
                    <span class="review-value"><b>${frm.doc.venue_city || ""}</b></span>
                </div>
                <div class="review-col">
                    <span class="review-label">District</span>
                    <span class="review-value"><b>${frm.doc.venue_district || ""}</b></span>
                </div>
                <div class="review-col">
                    <span class="review-label">State</span>
                    <span class="review-value"><b>${frm.doc.state || ""}</b></span>
                </div>
                <div class="review-col">
                    <span class="review-label">Pin Code</span>
                    <span class="review-value"><b>${frm.doc.venue_pincode || ""}</b></span>
                </div>
            </div>

            <!-- Who Conducted the Marriage -->
            <h4>Who Conducted the Marriage?</h4>
            <div class="review-row">
                <div class="review-col">
                    <span class="review-label">Marriage Done By</span>
                    <span class="review-value"><b>${frm.doc.marriage_conducted_by || ""}</b></span>
                </div>
                <div class="review-col">
                    <span class="review-label">Name</span>
                    <span class="review-value"><b>${frm.doc.marriage_conducted_by_name || ""}</b></span>
                </div>
                <div class="review-col">
                    <span class="review-label">Mobile No.</span>
                    <span class="review-value"><b>${frm.doc.mcb_mobile_no || ""}</b></span>
                </div>
            </div>
        </div>

        <style>
        .witness-section .row-4 { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px 32px; padding:6px 0; }
        .witness-section .row-7 { display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:8px 24px; padding:6px 0; }
        .witness-section .row-1 { display:grid; grid-template-columns:1fr; padding:6px 0; }
        .witness-section .title { font-weight:600; margin:12px 0 6px; }
        .witness-section .label { display:block; font-size:12px; color:#374151; font-weight:500; }
        .witness-section .value { display:block; margin-top:2px; font-weight:600; }
        </style>

        <div class="review-section witness-section">
        <h4>Witness Details</h4>

        <!-- Witness 1 -->
        <div class="title">Witness :- 1</div>
        <div class="row-4">
            <div><span class="label">Salutation</span><span class="value"></span></div>
            <div><span class="label">First Name</span><span class="value">${frm.doc.witness_one_first_name || ""}</span></div>
            <div><span class="label">Middle Name</span><span class="value">${frm.doc.wittness_one_middle_name || "-"}</span></div>
            <div><span class="label">Last Name</span><span class="value">${frm.doc.witness_one_last_name || ""}</span></div>
        </div>
        <div class="row-1">
            <div><span class="label">Mobile Number</span><span class="value">${frm.doc.witness_one_mobile_number || ""}</span></div>
        </div>

        <div class="title">Address</div>
        <hr>
        <div class="row-7">
            <div><span class="label">Address-Line1</span><span class="value">${frm.doc.witness_one_address || ""}</span></div>
            <div><span class="label">Address-Line2</span><span class="value"></span></div>
            <div><span class="label">Landmark</span><span class="value">${frm.doc.witness_one_landmark || ""}</span></div>
            <div><span class="label">City</span><span class="value">${frm.doc.witness_one_city || ""}</span></div>
            <div><span class="label">District</span><span class="value">${frm.doc.witness_one_district || ""}</span></div>
            <div><span class="label">State</span><span class="value">${frm.doc.witness_one_state || ""}</span></div>
            <div><span class="label">Pin Code</span><span class="value">${frm.doc.witness_one_pincode || ""}</span></div>
        </div>
        <hr>
        <br>
        <!-- Witness 2 -->
        <div class="title" style="margin-top:14px;">Witness :- 2</div>
        <div class="row-4">
            <div><span class="label">Salutation</span><span class="value"></span></div>
            <div><span class="label">First Name</span><span class="value">${frm.doc.witness_two_first_name || ""}</span></div>
            <div><span class="label">Middle Name</span><span class="value">${frm.doc.witness_two_middle_name || "-"}</span></div>
            <div><span class="label">Last Name</span><span class="value">${frm.doc.witness_two_last_name || ""}</span></div>
        </div>
        <div class="row-1">
            <div><span class="label">Mobile Number</span><span class="value">${frm.doc.witness_two_mobile_number || ""}</span></div>
        </div>

        <div class="title">Address</div>
        <div class="row-7">
            <div><span class="label">Address-Line1</span><span class="value">${frm.doc.witness_two_address || ""}</span></div>
            <div><span class="label">Address-Line2</span><span class="value"></span></div>
            <div><span class="label">Landmark</span><span class="value">${frm.doc.witness_two_landmark || ""}</span></div>
            <div><span class="label">City</span><span class="value">${frm.doc.witness_two_city || ""}</span></div>
            <div><span class="label">District</span><span class="value">${frm.doc.witness_two_district || ""}</span></div>
            <div><span class="label">State</span><span class="value">${frm.doc.witness_two_state || ""}</span></div>
            <div><span class="label">Pin Code</span><span class="value">${frm.doc.witness_two_pincode || ""}</span></div>
        </div>
        </div> 
            ${bride_html}
            ${groom_html}
            ${venue_html}
            ${witness_one_html}
            ${witness_two_html}
    `;

    frm.fields_dict.review_html.$wrapper.html(html);
}


frappe.require([], () => {
    const style = document.createElement("style");
    style.innerHTML = `
        .attachment-block {
            margin-bottom: 20px;
            border: 1px solid #ddd;
            border-radius: 6px;
            padding: 12px;
        }
        .attachment-block h4 {
            margin-bottom: 6px;
            border-bottom: 1px solid #ccc;
            padding-bottom: 4px;
            color: #003366;
            font-size: 16px;
            font-weight: 600;
        }
        .attachment-block p.note {
            font-size: 12px;
            color: #666;
            margin: 4px 0 12px 0;
            font-style: italic;
        }
        .attachment-item {
            margin-bottom: 10px;
            padding: 8px;
            border-bottom: 1px solid #eee;
        }
        .attachment-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
        }
        .attachment-label {
            font-weight: 600;
        }
        .attachment-link a {
            color: #007bff;
            text-decoration: none;
        }
        .attachment-link span {
            color: #999;
        }
    `;
    document.head.appendChild(style);
});


function render_attachment_block(frm, title, rows) {
    let block_html = "";

    if (rows.length > 0) {
        rows.forEach(row => {
            block_html += `
                <div class="attachment-item">
                    <div class="attachment-row">
                        <div class="attachment-label">
                            ${row.attachment_type || "Document"} 
                            ${row.is_required ? '<span style="color:red;">*</span>' : ""}
                        </div>
                        <div class="attachment-link">
                            ${row.attachment_action 
                                ? `<a href="${row.attachment_action}" target="_blank">📎 View Document</a>` 
                                : `<span>Not Uploaded</span>`}
                        </div>
                    </div>
                </div>
            `;
        });
    } else {
        block_html = `<p class="note">No attachments uploaded</p>`;
    }

    return `
        <div class="attachment-block">
            <h4>${title}</h4>
            <p class="note">(Supported formats: .jpg, .png, .svg, .pdf | Max file size: 10MB)</p>
            ${block_html}
        </div>
    `;
}

function customize_checkbox_with_link(frm) {
    setTimeout(() => {
        const wrapper = frm.fields_dict.terms_conditions.$wrapper;

        wrapper.html(`
            <div style="display: flex; align-items: center; gap: 8px;">
                <input type="checkbox" id="confirm_terms_checkbox"
                    ${frm.doc.terms_conditions ? 'checked' : ''} 
                    style="margin: 0; vertical-align: middle;">
                <label for="confirm_terms_checkbox" style="margin: 0; cursor: pointer;">
                    I confirm that all the details given here are true and correct.
                </label>
            </div>
        `);

        wrapper.find('#confirm_terms_checkbox').on('change', function () {
            const checkbox = $(this);
            if (this.checked) {
                let missing_fields = [];

                frm.meta.fields.forEach(field => {
                    if (
                        field.reqd &&
                        !frm.doc[field.fieldname] &&
                        field.fieldtype !== "Section Break" &&
                        field.fieldtype !== "Column Break"
                    ) {
                        missing_fields.push(field.label);
                    }
                });

                if (!frm.doc.groom_is_verified || !frm.doc.bride_is_verified) {
                    frappe.msgprint("Please verify Samagra No before accepting Terms & Conditions.");
                    checkbox.prop('checked', false);
                    return;
                }

                if (missing_fields.length > 0) {
                    checkbox.prop('checked', false);
                    frappe.msgprint({
                        title: "Please Fill Mandatory Fields",
                        indicator: "red",
                        message: `You must fill the following mandatory field(s) before agreeing to Terms & Conditions:<br><ul>${missing_fields.map(f => `<li>${f}</li>`).join('')}</ul>`
                    });
                    return;
                }
                frm.set_value('terms_conditions', true);
            } else {
                frm.set_value('terms_conditions', false);
            }
        });

        wrapper.find('#terms_link').on('click', function (e) {
            e.preventDefault();
            show_terms_dialog();
        });

    }, 100);
}

function show_terms_dialog() {
    const d = new frappe.ui.Dialog({
        title: 'Terms and Conditions',
        size: 'large',
        primary_action_label: 'Close',
        primary_action() { d.hide(); },
        fields: [
            {
                fieldtype: 'HTML',
                fieldname: 'terms_html',
                options: `
                    <div style="max-height: 400px; overflow-y: auto; font-size: 14px;">
                        <p><strong>1. Introduction</strong><br>
                        Welcome to Urban Administration & Development Department (UADD). By using our services, you agree to comply with these Terms and Conditions.</p>

                        <p><strong>1.1 General Payment Terms</strong><br>
                        • Payments can be made using Debit Cards, Credit Cards, Net Banking, UPI, and other supported methods.<br>
                        • Users must ensure that payment details entered are accurate.<br>
                        • UADD may decline suspicious or fraudulent transactions.</p>

                        <p><strong>1.2 User Responsibilities</strong><br>
                        • Ensure correctness of entered details.<br>
                        • Use only authorized payment credentials.</p>

                        <p><strong>1.3 Dispute Resolution</strong><br>
                        • Disputes are subject to UADD’s resolution policy.<br>
                        • Contact us at <a href="mailto:support@mpurban.gov.in">support@mpurban.gov.in</a>.</p>

                        <p><strong>1.4 Limitations</strong><br>
                        • UADD is not liable for external delays like internet issues.</p>

                        <hr>
                        <p style="margin-top: 20px;">© 2024 Urban Administration & Development Department. All rights reserved.</p>
                    </div>
                `
            }
        ]
    });

    d.show();
}