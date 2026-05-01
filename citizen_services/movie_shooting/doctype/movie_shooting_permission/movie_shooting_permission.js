// Copyright (c) 2025, SRIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Movie Shooting Permission", {
    onload_post_render: function (frm) {
        if (!frm.is_new()){
            open_dialog_box(frm.doc.name);
        }
    },
    before_save(frm) {
        validate_mandatory_fields(frm);
        validate_attachment_final(frm);
    },
	async refresh(frm) {
        customize_checkbox_with_link(frm);

		let attachment_fields = [
            'applicant_doc_attachment',
            'route_doc_attachment',
            'explosive_doc_attachment',
            'noise_doc_attachment',
            'permission_doc_attachment'
        ]

        attachment_fields.forEach(field_name => {
            frm.set_df_property(field_name, 'cannot_add_rows', true)
            frm.set_df_property(field_name, 'cannot_delete_rows', true)
        })

        frm.page.actions.remove();
        displayApplicationDateTime(frm);

        if(frm.is_new()){
            await frappe.call({
                doc: frm.doc,
                method: "fetch_and_set_attachment_data",
                args: {
                    config_list: ["Applicant Info", "Route Info", "Explosive Info", "Noise Info", "App Info"]
                },
                callback: () => {
                    frm.refresh_fields(["applicant_doc_attachment", "route_doc_attachment", "explosive_doc_attachment", "noise_doc_attachment", "app_doc_attachment"]);
                }
            });
            frm.set_value("divert_traffic_yes", 1)
            frm.set_value("explosive_yes", 1)
        }
        setup_mobile_number_validation(frm, [
            "poc_mobile_no",
            "office_contact_no",
            "applicant_mobile_number",
            "applicant_alternative_mobile_no",
        ]);

        setup_email_validation(frm, [
            "applicant_email_address",
        ]);


        setup_pincode_validation(frm, [
            "applicant_pincode",
        ]);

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

                
                if (frm.doc.workflow_state == "Completed"){
                    let $download_btn = $(`<button class="btn btn-sm btn-success">Download Certificate</button>`);
                    $download_btn.on('click', function () {
                        if (frm.doc.file){
                            window.open(frm.doc.file, "_blank");
                        }
                    });
                    $btn_group.append($download_btn);
                }
                else{
                    let $take_action_btn = $(`<button class="btn btn-sm btn-success">Take Action</button>`);
                    $take_action_btn.on('click', function () {
                        open_dialog_box(frm.doc.name);
                    });
                    $btn_group.append($take_action_btn);
                }
            }

            $btn_group.find('button:nth-child(1)').on('click', function () {
                frappe.set_route("app", "movie-shooting-cash-");
                window.location.reload();
            });
            $btn_group.find('button:nth-child(2)').on('click', function () {
                frappe.set_route("app", "movie-shooting-actio");
                window.location.reload();
            });
            $btn_group.find('button:nth-child(3)').on('click', function () {
                frappe.set_route("app", "movie-shooting-permission", "new-movie-shooting");
                window.location.reload()
            });

            $actions_area.before($btn_group);

            frm.page.wrapper.find('.form-tabs .nav-link').on('click', function() {
            let active_tab = $(this).text().trim();
            if (active_tab === "Review  & Submit") {
                render_review_section(frm);
            }
        });
            
        }
	},
    divert_traffic_yes(frm) {
        if (frm.doc.divert_traffic_yes) {
            frm.set_value("divert_traffic_no", 0);
            update_mandatory_in_children(frm, 1);
        }
    },
    divert_traffic_no(frm) {
        if (frm.doc.divert_traffic_no) {
            frm.set_value("divert_traffic_yes", 0);
            update_mandatory_in_children(frm, 0);
        }
    },
    explosive_yes(frm) {
        if (frm.doc.explosive_yes) {
            frm.set_value("explosive_no", 0);
            update_mandatory_in_exp_children(frm, 1);
            // set_mandatory_fields(frm, true);
        }
    },
    explosive_no(frm) {
        if (frm.doc.explosive_no) {
            frm.set_value("explosive_yes", 0);
            update_mandatory_in_exp_children(frm, 0);
            // set_mandatory_fields(frm, false);
        }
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
                                            Make Another Application
                                        </button>
                                        <div style="margin-top: 10px;">
                                            <a href="/app/movie-shooting" style="text-decoration: underline; color: #0645AD;">Return to Home</a>
                                        </div>
                                    </div>
                                `
                            }
                        ]
                    });

                    success_popup.show();

                    success_popup.$wrapper.find('#make_another_btn').on('click', function () {
                        success_popup.hide();
                        frappe.new_doc('Movie Shooting Permission');
                    });
                }, 300);
            });
        }
    },
});

function render_schedule_table(title, rows) {
    if (!rows || rows.length === 0) {
        return `<div class="pv-section"><h4>${title}</h4><p>No data available</p></div>`;
    }

    return `
    <div class="pv-section">
        <h4>${title}</h4>
        <table class="pv-table">
            <thead>
                <tr>
                    <th>From Date</th>
                    <th>To Date</th>
                    <th>Location</th>
                    <th>Reason of Location</th>
                    <th>Type of Location</th>
                </tr>
            </thead>
            <tbody>
                ${rows.map(r => `
                    <tr>
                        <td>${r.from_date || "-"}</td>
                        <td>${r.to_date || "-"}</td>
                        <td>${r.location || "-"}</td>
                        <td>${r.reason_of_location || "-"}</td>
                        <td>${r.type_of_location || "-"}</td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
    </div>
    `;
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
        "applicant_doc_attachment",
        "route_doc_attachment",
        "explosive_doc_attachment",
        "noise_doc_attachment",
        "app_doc_attachment",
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

function render_equipment_table(title, rows) {
    if (!rows || rows.length === 0) {
        return `<div class="pv-section"><h4>${title}</h4><p>No equipment details available</p></div>`;
    }

    return `
    <div class="pv-section">
        <h4>${title}</h4>
        <table class="pv-table">
            <thead>
                <tr>
                    <th>Equipment Name</th>
                    <th>Equipment Description</th>
                    <th>Location of Shoot</th>
                    <th style="text-align:right;">Attachment</th>
                </tr>
            </thead>
            <tbody>
                ${rows.map(r => `
                    <tr>
                        <td>${r.equipment_name || "-"}</td>
                        <td>${r.equipment_description || "-"}</td>
                        <td>${r.location_of_shoot || "-"}</td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
    </div>
    `;
}

function render_drone_table(title, rows) {
    if (!rows || rows.length === 0) {
        return `<div class="pv-section"><h4>${title}</h4><p>No drone details available</p></div>`;
    }

    return `
    <div class="pv-section">
        <h4>${title}</h4>
        <table class="pv-table">
            <thead>
                <tr>
                    <th>Drone User Name</th>
                    <th>Drone Description</th>
                    <th>License</th>
                    <th style="text-align:right;">Attachment</th>
                </tr>
            </thead>
            <tbody>
                ${rows.map(r => `
                    <tr>
                        <td>${r.drone_user_name || "-"}</td>
                        <td>${r.drone_description || "-"}</td>
                        <td>${r.license || "-"}</td>
                        <td style="text-align:right;">
                            ${r.attachment_action 
                                ? `<a href="${r.attachment_action}" target="_blank">license.pdf</a>`
                                : "Not Uploaded"}
                        </td>
                    </tr>
                `).join("")}
            </tbody>
        </table>
    </div>
    `;
}


function render_review_section(frm) {

    let schedule_html = render_schedule_table(
        "Schedule Details",
        frm.fields_dict["schedule_details_table"].grid.get_data() || []
    );

    let equipment_html = render_equipment_table(
        "Equipment Details",
        frm.fields_dict["equipment_table"].grid.get_data() || []
    );

    let drone_html = render_drone_table(
        "Drone Details",
        frm.fields_dict["drone_table"].grid.get_data() || []
    );


    let applicant_html = render_attachment_block(
        frm,
        "Applicant Attachment",
        frm.fields_dict["applicant_doc_attachment"].grid.get_data() || []
    );

    let route_html = render_attachment_block(
        frm,
        "Route Attachment",
        frm.fields_dict["route_doc_attachment"].grid.get_data() || []
    );

    let explosive_html = render_attachment_block(
        frm,
        "Explosive Details",
        frm.fields_dict["explosive_doc_attachment"].grid.get_data() || []
    );

    let noise_html = render_attachment_block(
        frm,
        "Noise Details",
        frm.fields_dict["noise_doc_attachment"].grid.get_data() || []
    );

    let application_html = render_attachment_block(
        frm,
        "Application Attachments",
        frm.fields_dict["app_doc_attachment"].grid.get_data() || []
    );

    const section = (title, rows) => `
        <div class="pv-section">
            <h4>${title}</h4>
            ${rows.map(r => `
                <div class="pv-row">
                    <div class="pv-col"><span class="pv-label">${r.label}</span><span class="pv-value">${r.value || "-"}</span></div>
                </div>
            `).join("")}
        </div>
    `;

    const multiRow = (title, rows) => `
        <div class="pv-section">
            <h4>${title}</h4>
            <div class="pv-row">
                ${rows.map(r => `
                    <div class="pv-col"><span class="pv-label">${r.label}</span><span class="pv-value">${r.value || "-"}</span></div>
                `).join("")}
            </div>
        </div>
    `;

    let html = `
        <style>
            .pv-section {
                border-bottom: 1px solid #e5e7eb; padding: 10px 0; margin-bottom: 10px;
            }
            .pv-section h4 {
                margin-bottom: 5px; font-size: 15px; font-weight: 600; color: #003366;
            }
            .pv-row { display: flex; flex-wrap: wrap; }
            .pv-col { flex: 0 0 25%; max-width: 25%; margin-bottom: 6px; font-size: 14px; }
            .pv-label { display: block; color: #666; font-weight: 600; }
            .pv-value { display: block; color: #222; }
        </style>

        ${multiRow("Applicant Details", [
            { label: "Name", value: `${frm.doc.applicant_first_name} ${frm.doc.applicant_last_name}`},
            { label: "Mobile Number", value: frm.doc.applicant_mobile_number },
            { label: "Alternate Number", value: frm.doc.applicant_alternative_mobile_no },
            { label: "Email Address", value: frm.doc.applicant_email_address }
        ])}

        ${multiRow("Applicant Address", [
            { label: "Address", value: frm.doc.applicant_address },
            { label: "Landmark", value: frm.doc.applicant_landmark }
        ])}

        ${multiRow("Service Details", [
            { label: "City/ULB", value: frm.doc.ulb_city_code },
            { label: "Service", value: frm.doc.service },
            { label: "Sub Service", value: frm.doc.sub_service },
            { label: "Production House Name", value: frm.doc.production_house_name }
        ])}

        ${multiRow("Project Details", [
            { label: "Project Name", value: frm.doc.project_name },
            { label: "Project Budget", value: frm.doc.project_budget },
            { label: "Director Name", value: frm.doc.director_name },
            { label: "Project Type", value: frm.doc.project_type },
            { label: "Lead Artist 1", value: frm.doc.lead_artist_one },
            { label: "Lead Artist 2", value: frm.doc.lead_artist_two },
            { label: "Crew Members No.", value: frm.doc.crew_members }
        ])}

        ${multiRow("Production House Details", [
            { label: "Production House Name", value: frm.doc.production_house_name },
            { label: "Product Registration No.", value: frm.doc.production_registration_no },
            { label: "Office Address", value: frm.doc.office_address },
            { label: "Office Contact No.", value: frm.doc.office_contact_no },
            { label: "Company Type", value: frm.doc.company_type },
        ])}

        ${multiRow("Poc Details", [
            { label: "Point of Contact Name", value: frm.doc.poc_contact_name },
            { label: "Point of Contact Mobile No.", value: frm.doc.poc_mobile_no },
        ])}

        ${multiRow("Explosive Details", [
            { label: "Reason", value: frm.doc.reason },
            { label: "Type of Hazardous Equipments:", value: frm.doc.type_of_hazard },
            { label: "Authorization License Number:", value: frm.doc.authorization_license_number },
            { label: "Issuing Authority:", value: frm.doc.issuing_authority },
            { label: "Safety Precautions / Plans:", value: frm.doc.safety_precautions },

        ])}

        ${applicant_html}
        <hr>
        ${route_html}
        <hr>
        ${noise_html}
        <hr>
        ${explosive_html}
        <hr>
        ${application_html}
        <hr>
        ${schedule_html}
        <hr>
        ${equipment_html}
        <hr>
        ${drone_html}

        <style>
        .pv-table {
            width: 100%;
            border-collapse: collapse;
            margin: 10px 0;
        }

        .pv-table thead th {
            background: #eef3ff;
            padding: 10px;
            font-size: 14px;
            font-weight: 600;
            border-bottom: 1px solid #dcdfe6;
        }

        .pv-table td {
            padding: 9px;
            border-bottom: 1px solid #eee;
            font-size: 14px;
        }

        .pv-table tr:last-child td {
            border-bottom: none;
        }

        .pv-section h4 {
            margin-bottom: 6px;
        }
        </style>
        `;

    frm.fields_dict.review_html.$wrapper.html(html);
}


function render_attachment_block(frm, title, rows) {
    let block_html = "";

    if (rows.length > 0) {
        rows.forEach(row => {
            block_html += `
                <div class="attachment-item">
                    <div class="attachment-row">
                        <div class="attachment-label">${row.attachment_type || "Document"} 
                            ${row.is_required ? '<span style="color:red;">*</span>' : ""}
                        </div>
                        <div class="attachment-link">
                            ${row.attachment_action 
                                ? `<a href="${row.attachment_action}" target="_blank">📎 View</a>` 
                                : `<span class="not-uploaded">Not Uploaded</span>`}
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
            <style>
                .attachment-block {
                    border: 1px solid #d1d5db;
                    border-radius: 8px;
                    padding: 10px 15px;
                    margin-bottom: 15px;
                    background-color: #f9fafb;
                }

                .attachment-block h4 {
                    margin-bottom: 8px;
                    font-size: 16px;
                    color: #1f2937;
                    font-weight: 600;
                }

                .attachment-row {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 8px 0;
                    border-bottom: 1px solid #e5e7eb;
                }

                .attachment-row:last-child {
                    border-bottom: none;
                }

                .attachment-label {
                    font-weight: 500;
                    color: #374151;
                }

                .attachment-link a {
                    text-decoration: none;
                    color: #2563eb;
                    font-weight: 500;
                    background-color: #e0f2fe;
                    padding: 3px 8px;
                    border-radius: 4px;
                    transition: background 0.2s, color 0.2s;
                }

                .attachment-link a:hover {
                    background-color: #bae6fd;
                    color: #1e3a8a;
                }

                .not-uploaded {
                    color: #9ca3af;
                    font-style: italic;
                }

                .note {
                    font-size: 12px;
                    color: #6b7280;
                    margin-bottom: 8px;
                }
            </style>
        </div>
    `;
}



function update_mandatory_in_children(frm, value) {
    (frm.doc.route_doc_attachment || []).forEach(row => {
        row.mandatory = value;
    });
    frm.refresh_field("route_doc_attachment");
}

function update_mandatory_in_exp_children(frm, value) {
    (frm.doc.explosive_doc_attachment || []).forEach(row => {
        row.mandatory = value;
    });
    frm.refresh_field("explosive_doc_attachment");
}

// function set_mandatory_fields(frm, make_mandatory) {
//     const fields = [
//         "reason",
//         "type_of_hazard",
//         "authorization_license_number",
//         "issuing_authority"
//     ];

//     fields.forEach(f => {
//         frm.toggle_reqd(f, make_mandatory);
//     });

//     frm.refresh_fields();
// }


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

function open_dialog_box(name) {
    frappe.require('/assets/citizen_services/js/apply_movie_shooting.js', function() {
        movie_shooting.apply_for_movie_shooting_dialog.open_details(name);
    });
}

function setup_email_validation(frm, fieldnames) {
    fieldnames.forEach(fieldname => {
        const field = frm.fields_dict[fieldname];
        if (!field) return;

        field.df.onchange = () => {
            let value = (frm.doc[fieldname] || "").trim();
            frm.set_value(fieldname, value); // remove spaces silently
        };

        field.refresh_input();

        // Strict validation on blur
        field.$input && field.$input.on("blur", function () {
            const email = (frm.doc[fieldname] || "").trim();
            if (!email) return;

            // Basic email format validation
            const email_regex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[A-Za-z]{2,}$/;

            // Disallow disposable domains (if needed later)
            const blocked_domains = ["tempmail.com", "10minutemail.com", "yopmail.com"];

            if (!email_regex.test(email)) {
                frm.set_value(fieldname, null);
                frappe.throw(`${frappe.meta.get_label(frm.doctype, fieldname, frm.doc)} is not a valid email address.`);
            }

            // Optional: block disposable emails
            const domain = email.split("@")[1]?.toLowerCase();
            if (blocked_domains.includes(domain)) {
                frm.set_value(fieldname, null);
                frappe.throw(`${domain} is not allowed. Use a valid email domain.`);
            }
        });
    });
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

function customize_checkbox_with_link(frm) {
    setTimeout(() => {
        const wrapper = frm.fields_dict.terms_conditions.$wrapper;

        wrapper.html(`
            <div style="display: flex; align-items: center; gap: 8px;">
                <input type="checkbox" id="confirm_terms_checkbox"
                    ${frm.doc.terms_conditions ? 'checked' : ''}>
                <label for="confirm_terms_checkbox">
                     I have read and agree to the 
                    <a href="#" id="terms_link" style="color: #1d4ed8; text-decoration: underline;">Terms & Conditions</a>.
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

function setup_pincode_validation(frm, fieldnames) {
  const pinRegex = /^[1-9][0-9]{2}\s?[0-9]{3}$/;

  fieldnames.forEach(fieldname => {
    const field = frm.fields_dict[fieldname];
    if (!field) return;

    field.$input && field.$input.on('blur', () => {
      const value = frm.doc[fieldname] ? String(frm.doc[fieldname]).trim() : '';
      if (!pinRegex.test(value)) {
        frappe.throw(
          `${frappe.meta.get_label(frm.doctype, fieldname, frm.doc)} must be a valid 6-digit Indian PIN (not starting with 0).`
        );
      }
      frm.set_value(fieldname, value);
    });

    field.refresh_input();
  });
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
