frappe.pages['mobile-toilet-previe'].on_page_show = function(wrapper) {
    $(wrapper).empty();
    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Request For Mobile Toilet',
        single_column: true
    });

    const raw_data = sessionStorage.getItem("mobile_preview_data");

    if (!raw_data) {
        page.wrapper.innerHTML = `<div class="text-danger">No data found. Please go back and fill the form.</div>`;
        return;
    }

    const doc = JSON.parse(raw_data);
    let full_name = doc.first_name || '';
    if (doc.middle_name) full_name += ' ' + doc.middle_name;
    if (doc.last_name) full_name += ' ' + doc.last_name;

    frappe.db.get_value("ULB", doc.select_cityulb, "ulb_name").then(r => {
        let ulb_name = (r && r.message && r.message.ulb_name) ? r.message.ulb_name : (doc.city || "");

        let mobile_toilet_required_display = (doc.no_of_mobile_toilet_required === "Other")
            ? (doc.mobile_toilet_required || "")
            : (doc.no_of_mobile_toilet_required || "");

        const html = `
            <div style="padding: 20px;">
                <div style="max-width: 100%; height: 700px; overflow-y: auto; margin: auto; background: #fff; border-radius: 8px; padding: 30px;">
                    <h2 style="text-align: center; margin-bottom: 20px; font-weight: 600; color: #003366;">Preview</h2>

                    <div style="font-weight: bold; margin-top: 30px;">Location Details</div>
                    <hr>
                    <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px;">
                        <div><div>City/ULB:</div><div><b>${ulb_name}</b></div></div>
                        <div><div>Service:</div><div><b>${doc.service || ''}</b></div></div>
                        <div><div>No.of Mobile Toilet Required:</div><div><b>${mobile_toilet_required_display}</b></div></div>
                        <div><div>Service Required Date:</div>
                        <div><b>${frappe.datetime.str_to_user(doc.service_required_date) || ''} -
                        ${frappe.datetime.str_to_user(doc.service_required_to_date) || ''}</b></div></div>              
                    </div>

                    <div style="font-weight: bold; margin-top: 30px;">Request Details</div>
                    <hr>
                    <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px;">
                        <div><div>Applicant Name:</div><div><b>${full_name}</b></div></div>
                        <div><div>Mobile Number:</div><div><b>${doc.mobile_number || ''}</b></div></div>
                        <div><div>Email Address:</div><div><b>${doc.email_address || ''}</b></div></div>
                    </div>

                    <div style="font-weight: bold; margin-top: 30px;">Applicant Address</div>
                    <hr>
                    <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px;">
                        <div><div>Address:</div><div><b>${doc.address || ''}</b></div></div>
                        <div><div>Ward:</div><div><b>${doc.ward_no || ''}</b></div></div>
                        <div><div>Pin Code:</div><div><b>${doc.pin_code || ''}</b></div></div>
                        <div><div>Landmark:</div><div><b>${doc.landmark || ''}</b></div></div>
                    </div>

                    <hr style="margin: 30px 0;">
                    <div style="display: flex; justify-content: flex-end;">
                        <div>Total Service Charge:<br><b>₹ ${doc.total_service_charge || '0'}</b></div>
                    </div>
                    <hr>

                    <div style="margin-top: 20px;">
                        <label style="display: flex; align-items: center; gap: 8px;">
                            <input type="checkbox" id="confirm_checkbox" /> I confirm that all the details given here are true and correct.
                        </label>
                    </div>

                    <div style="display: flex; justify-content: flex-end; gap: 20px; margin-top: 30px;">
                        <a href="javascript:history.back()" style="text-decoration: underline; color: #0645AD;">Back</a>
                        <button class="btn btn-primary" id="submit_doc_btn" style="background-color: #003366; border: none;" disabled>Submit</button>
                    </div>
                </div>
            </div>
        `;

        $(page.body).html(html);

        $('#confirm_checkbox').on('change', function () {
            $('#submit_doc_btn').prop('disabled', !$(this).is(':checked'));
        });

        // Prevent duplicate submit
        let isSubmitting = false;

        $('#submit_doc_btn').on('click', function () {
            if (isSubmitting) return;
            isSubmitting = true;
            $('#submit_doc_btn').prop('disabled', true);

            // Backend duplicate check
            frappe.call({
                method: "frappe.client.get_list",
                args: {
                    doctype: "Request For Mobile Toilet",
                    filters: {
                        mobile_number: doc.mobile_number,
                        service_required_date: doc.service_required_date
                    },
                    limit: 1
                },
                callback: function(r) {
                    if (r.message.length > 0) {
                        frappe.msgprint("Application already submitted.");
                        isSubmitting = false;
                        $('#submit_doc_btn').prop('disabled', false);
                        return;
                    }

                    // Insert record
                    frappe.call({
                        method: "frappe.client.insert",
                        args: { doc: { doctype: "Request For Mobile Toilet", ...doc }},
                        callback: function (res) {
                            if (!res.exc) {
                                const application_no = res.message.name;

                                const success_popup = new frappe.ui.Dialog({
                                    title: '',
                                    size: 'small',
                                    fields: [{
                                        fieldname: 'html_content',
                                        fieldtype: 'HTML',
                                        options: `
                                            <div style="text-align: center; padding: 30px;">
                                                <div style="font-size: 48px; color: green;">
                                                    <i class="fa fa-check-circle"></i>
                                                </div>
                                                <div style="color: green; font-weight: bold;">Success</div>
                                                <div style="margin-top: 10px; font-weight: bold;">Request No. ${application_no}</div>
                                                <div>Your application has been successfully submitted</div>

                                                <button class="btn btn-primary" style="margin-top: 20px; background-color: #003366;" id="make_another_btn">Make Another Booking</button>
                                                <div style="margin-top: 10px;">
                                                    <a href="/app/mobile-toilet" style="text-decoration: underline;">Return to Home</a>
                                                </div>
                                            </div>
                                        `
                                    }]
                                });

                                success_popup.show();
                                success_popup.$wrapper.find('.modal').modal({ backdrop: 'static', keyboard: false });

                                success_popup.$wrapper.on('click', '#make_another_btn', function () {
                                    success_popup.hide();
                                    sessionStorage.removeItem("mobile_preview_data");
                                    frappe.new_doc('Request For Mobile Toilet');
                                });
                            }
                        }
                    });
                }
            });
        });
    });
};
