frappe.ui.form.on("Funeral Van", {
    refresh(frm) {
        setup_pin_code_validation(frm, 'pin_code', 'Pin Code');
        setup_number_validation(frm, 'mobile_number', 'Mobile Number');
        setup_number_validation(frm, 'alternate_number', 'Alternate Number');
        frm.disable_save();

        $(document).ready(function () {
            $(".form-section-description").css({
                "color": "red",
                "font-weight": "bold"
            });
        });

        frm.add_custom_button(__('Preview'), function (e) {

            let all_valid = true;

            frm.meta.fields.forEach(f => {
                if (f.reqd && !frm.doc[f.fieldname]) {
                    all_valid = false;
                    if (frm.fields_dict[f.fieldname])
                        frm.fields_dict[f.fieldname].$wrapper.css("border", "1px solid red");
                } else if (f.reqd && frm.fields_dict[f.fieldname]) {
                    frm.fields_dict[f.fieldname].$wrapper.css("border", "");
                }
            });

            if (!all_valid) {
                frappe.msgprint({
                    title: "Missing Information",
                    indicator: "red",
                    message: "Please fill all mandatory fields before previewing the application."
                });
                e.preventDefault();
                return; 
            }
            let mobile = frm.doc.mobile_number || "";
            let alternate = frm.doc.alternate_number || "";
            let pin = frm.doc.pin_code ? frm.doc.pin_code.toString() : "";
            let email = frm.doc.email || "";

            if (!mobile || mobile.length !== 10) {
                frappe.msgprint(__('Mobile Number must be exactly 10 digits.'));
                return;
            }

            if (alternate && alternate.length !== 10) {
                frappe.msgprint(__('Alternate Number must be exactly 10 digits.'));
                return;
            }

            if (pin && pin.length !== 6) {
                frappe.msgprint(__('Pin Code must be exactly 6 digits.'));
                return;
            }

            if (email && !frappe.utils.validate_type(email, "email")) {
                frappe.msgprint(__('Please enter a valid Email address.'));
                return;
            }

            const d = new frappe.ui.Dialog({
                title: 'Preview Funeral Van Application',
                fields: [
                    { fieldtype: 'Section Break', label: 'Application Info' },
                    { fieldname: 'application_date_and_time', fieldtype: 'Datetime', label: 'Application Date & Time', default: frm.doc.application_date_and_time, read_only: 1 },
                    { fieldname: 'ulb_city_code', fieldtype: 'Link', label: 'Select City/ULB', options: 'ULB', default: frm.doc.ulb_city_code, read_only: 1 },

                    { fieldtype: 'Section Break', label: 'Details of Services Required' },
                    { fieldname: 'service', fieldtype: 'Link', label: 'Service', options: 'Funeral Services', default: frm.doc.service, read_only: 1 },
                    { fieldtype: 'Column Break' },
                    { fieldname: 'service_required_date', fieldtype: 'Date', label: 'Service Required Date', default: frm.doc.service_required_date, read_only: 1 },

                    { fieldtype: 'Section Break', label: 'Applicant Details' },
                    { fieldname: 'first_name', fieldtype: 'Data', label: 'First Name', default: frm.doc.first_name, read_only: 1 },
                    { fieldtype: 'Column Break' },
                    { fieldname: 'middle_name', fieldtype: 'Data', label: 'Second Name', default: frm.doc.middle_name, read_only: 1 },
                    { fieldtype: 'Column Break' },
                    { fieldname: 'last_name', fieldtype: 'Data', label: 'Last Name', default: frm.doc.last_name, read_only: 1 },
                    { fieldtype: 'Column Break' },
                    { fieldname: 'relation_with_deceased', fieldtype: 'Data', label: 'Relation with deceased', default: frm.doc.relation_with_deceased, read_only: 1 },

                    { fieldtype: 'Section Break', label: 'Contact Details' },
                    { fieldname: 'mobile_number', fieldtype: 'Phone', label: 'Mobile Number', default: frm.doc.mobile_number, read_only: 1 },
                    { fieldtype: 'Column Break' },
                    { fieldname: 'alternate_number', fieldtype: 'Phone', label: 'Alternate Number', default: frm.doc.alternate_number, read_only: 1 },
                    { fieldtype: 'Column Break' },
                    { fieldname: 'email', fieldtype: 'Data', label: 'Email', options: 'Email', default: frm.doc.email, read_only: 1 },

                    { fieldtype: 'Section Break', label: 'Address Where Service is Required' },
                    { fieldname: 'address', fieldtype: 'Small Text', label: 'Address', default: frm.doc.address, read_only: 1 },
                    { fieldtype: 'Column Break' },
                    { fieldname: 'ward', fieldtype: 'Link', label: 'Ward', options: 'Ward', default: frm.doc.ward, read_only: 1 },
                    { fieldtype: 'Column Break' },
                    { fieldname: 'city', fieldtype: 'Data', label: 'City', default: frm.doc.city, read_only: 1 },
                    { fieldtype: 'Column Break' },
                    { fieldname: 'pin_code', fieldtype: 'Int', label: 'Pin Code', default: frm.doc.pin_code, read_only: 1 },

                    { fieldtype: 'Section Break' },
                    { fieldname: 'landmark', fieldtype: 'Data', label: 'Landmark', default: frm.doc.landmark, read_only: 1 },

                    { fieldtype: 'Section Break', label: 'Request for Funeral Van (Hearse)' },
                ],
                primary_action_label: 'Submit',
                primary_action() {
                    frm.save().then(() => {
                        d.hide();
                        let success_dialog = new frappe.ui.Dialog({
                            title: '',
                            fields: [
                                {
                                    fieldtype: 'HTML',
                                    fieldname: 'success_html',
                                    options: `
                                        <div style="text-align:center; padding:20px;">
                                            <div style="font-size:48px; color:green;">✔</div>
                                            <h3 style="color:green; margin-top:10px;">Success</h3>
                                            <p><b>Request No.</b> ${frm.doc.name}</p>
                                            <p>Your request has been submitted successfully</p>
                                            <div style="margin-top:20px;">
                                                <button class="btn btn-primary" id="make_booking_btn">Make Another Booking</button>
                                            </div>
                                            <div style="margin-top:10px;">
                                                <a href="/" id="return_home_link">Return to Home</a>
                                            </div>
                                        </div>
                                    `
                                }
                            ]
                        });

                        success_dialog.show();
                        success_dialog.$wrapper.find('#make_booking_btn').on('click', () => {
                            success_dialog.hide();
                            frappe.new_doc('Funeral Van');
                        });
                        success_dialog.$wrapper.find('#return_home_link').on('click', () => {
                            success_dialog.hide();
                            window.location.href = '/app/funeral-van-(hearse)';
                        });
                    });
                }
            });

            if (frm.doc.workflow_state === "Completed") {
                d.set_primary_action(null);
                d.$wrapper.find('.modal-footer .btn-primary').hide();
                d.$body.append(`
                    <div style="margin-top:15px; text-align:center; color:red; font-weight:bold;">
                        This application is already <u>Completed</u>. No further submission is allowed.
                    </div>
                `);
            }

            d.show();
        });
        let $btn = frm.page.wrapper.find('.btn:contains("Preview")');
        $btn.css({
            "background-color": "#0056b3",
            "color": "#fff",
            "font-weight": "bold",
            "border-radius": "6px",
            "padding": "12px 30px",
            "font-size": "19px"
        });
    },

    service_required_date(frm) {
        setup_future_date_validation(frm, 'service_required_date', 'Service Required Date');
    },
    ulb_city_code: function (frm) {
    let ulb_city_code = frm.doc.ulb_city_code;
    let service = frm.doc.service;

    frappe.call({
        method: "citizen_services.funeral_van.doctype.funeral_van.funeral_van.rate_for_funeral_van",
        args: {
            ulb_city_code: ulb_city_code,
            service: service
        },
        callback: function (r) {
            if (r.message !== undefined && r.message !== null) {
                frm.set_value("total_service_charge", r.message);
            } else {
                frm.set_value("total_service_charge", 0);
                frappe.msgprint("Rate not available for selected ULB / Service");
            }
        }
    });
}

});
function toggle_remarks_visibility(frm) {
    const remarks_value = frm.doc.remarks;
    frm.set_df_property("remarks", "hidden", !(remarks_value && remarks_value.trim() !== ""));
}
