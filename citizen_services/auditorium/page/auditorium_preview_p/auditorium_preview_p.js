frappe.pages['auditorium-preview-p'].on_page_show = function(wrapper) {
    $(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Application for Auditorium/Public Garden',
		single_column: true  
	});

    const raw_data = sessionStorage.getItem("auditorium_preview_data");

    if (!raw_data) {
        page.wrapper.innerHTML = `<div class="text-danger">No data found. Please go back and fill the form.</div>`;
        return;
    }

    const doc = JSON.parse(raw_data);
    let full_name = doc.first_name || '';
    if (doc.middle_name) full_name += ' ' + doc.middle_name;
    if (doc.last_name) full_name += ' ' + doc.last_name;

    frappe.call({
        method: "frappe.client.get",
        args: {
            doctype: "ULB",
            name: doc.ulb_city_code
        },
        callback: function(r) {
            let ulb_name = (r.message && r.message.ulb_name) ? r.message.ulb_name : "";

            const html = `
                <div style="padding: 20px;">
                    <div style="max-width: 100%; margin: auto; background: #fff; border-radius: 8px; padding: 30px;">
                        <h2 style="text-align: center; margin-bottom: 20px; font-weight: 600; color: #003366;">
                            Preview
                        </h2>

                        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-top: 10px;">
                            <div><div>Application Date:</div><div><b>${doc.application_date}</b></div></div>
                            <div><div>City/ULB:</div><div><b>${ulb_name}</b></div></div> 
                        </div>


                        <div style="font-weight: bold; margin-top: 30px;">Facilities and Schedule Details</div>
                        <hr style="margin: 2px 0;">
                        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-top: 10px;">
                            <div><div>Type of Services:</div><div><b>${doc.type_of_services || ''}</b></div></div>
                            <div><div>Sub Services:</div><div><b>${doc.sub_services || ''}</b></div></div>
                            <div><div>Service Time :</div><div><b>${doc.service_time || ''}</b></div></div>
							<div><div>Capacity :</div><div><b>${doc.capacity || ''}</b></div></div>                                             
                            <div><div>From Booking Date:</div><div><b>${frappe.datetime.str_to_user(doc.from_booking_date) || ''}</b></div></div>
                            <div><div>To Booking Date:</div><div><b>${frappe.datetime.str_to_user(doc.to_booking_date) || ''}</b></div></div>
                            <div><div>Reason for Booking:</div><div><b>${doc.reason_for_booking || ''}</b></div></div>
                        </div>
                        
                        <div style="font-weight: bold; margin-top: 30px;">Applicant Details</div>
                        <hr style="margin: 2px 0;">
                        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-top: 10px;">
                            <div><div>Applicant Name:</div><div><b>${full_name}</b></div></div>
                            <div><div>Mobile Number:</div><div><b>${doc.mobile_number || ''}</b></div></div>
                            <div><div>Alternate Number:</div><div><b>${doc.alternate_number || ''}</b></div></div>
                            <div><div>Email Address:</div><div><b>${doc.email_address || ''}</b></div></div>
                        </div>
                        
                        <div style="font-weight: bold; margin-top: 30px;">Applicant Address</div>
                        <hr style="margin: 5px 0;">
                        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-top: 10px;">
                            <div><div>Address Line 1:</div><div><b>${doc.address || ''}</b></div></div>
                            <div><div>Ward:</div><div><b>${doc.ward || ''}</b></div></div>
                            <div><div>Pin Code:</div><div><b>${doc.pin_code || ''}</b></div></div>
                        </div>

                        <hr style="margin: 30px 0;">
                        
                        <div id="total_charge_section" style="display: flex; justify-content: flex-end; margin-top: -20px;">
                            <div>
                                <div>Total Service Charge:</div>
                                <div><b>₹ ${doc.total_service_charges || ''}</b></div>
                            </div>
                        </div>


                        <hr style="margin: 10px 0;">

                        <!--Confirmation Checkbox -->
                        <div style="margin-top: 20px; font-size: 14px;">
                            <label style="display: flex; align-items: center; gap: 8px;">
                                <input type="checkbox" id="confirm_checkbox" />
                                I confirm that all the details given here are true and correct.
                            </label>
                        </div>

                        <!-- Buttons -->
                        <div style="display: flex; justify-content: flex-end; gap: 20px; margin-top: 30px;">
                            <a href="javascript:history.back()" style="text-decoration: underline; color: #0645AD;">Back</a>
                            <button class="btn btn-primary" style="background-color: #003366; border: none;" id="submit_doc_btn" disabled>
                                Submit
                            </button>
                        </div>
                    </div>
                </div>
            `;

            $(page.body).html(html);

            // Hide total charge if Sub-Service is "Other"
            if ((doc.sub_services || "").trim().toLowerCase() === "other") {
                $('#total_charge_section').hide();
            } else {
                $('#total_charge_section').show();
            }



            // Enable submit only when checkbox is checked
            $('#confirm_checkbox').on('change', function () {
                if ($(this).is(':checked')) {
                    $('#submit_doc_btn').prop('disabled', false);
                } else {
                    $('#submit_doc_btn').prop('disabled', true);
                }
            });

            // Submit logic
            $('#submit_doc_btn').on('click', function () {
                frappe.call({
                    method: "frappe.client.insert",
                    args: {
                        doc: {
                            doctype: "Application for Auditorium",
                            ...doc
                        }
                    },
                    callback: function (res) {
                        if (!res.exc) {
                            const application_no = res.message.name;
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
                                                <div style="margin-top: 15px; font-weight: bold;">
                                                    Application No. ${application_no}
                                                </div>
                                                <div style="margin-top: 10px;">Your application has been successfully submitted</div>

                                                <button class="btn btn-primary" style="margin-top: 20px; background-color: #003366;" id="make_another_btn">
                                                    Make Another Booking
                                                </button>
                                                <div style="margin-top: 10px;">
                                                    <a href="/app/auditorium-public-amusement-public-garden" style="text-decoration: underline; color: #0645AD;">Return to Home</a>
                                                </div>
                                            </div>
                                        `
                                    }
                                ]
                            });
                            success_popup.show();

                            setTimeout(() => {
                                $('#make_another_btn').on('click', function () {
                                    success_popup.hide();
                                    sessionStorage.removeItem("auditorium_preview_data");
                                    frappe.new_doc('Application for Auditorium');
                                });
                            }, 300);
                        }
                    }
                });
            });
        }
    });
};

