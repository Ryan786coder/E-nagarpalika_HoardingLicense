frappe.ui.form.on('Septic Sewerage Application', {
    refresh: function (frm) { 
        frm.page.actions.remove();    
        disableSaveButton(frm);
        setup_mobile_number_validation(frm);
        setup_alternate_number_validation(frm);
        setup_pin_code_validation(frm);
        set_query_for_service_type(frm);

        if (!frm.doc.application_datetime) {
            frm.set_value("application_datetime", get_formatted_datetime());
        }

        if (frm.doc.ulb_city_code && frm.doc.service_required_date && frm.doc.tank_size) {
            fetch_service_charge(frm);
        }

        if (frm.is_new()) {
            addPreviewButton(frm);
        }
    },

    onload: function(frm) {
        setup_mobile_number_validation(frm);
        set_query_for_service_type(frm);
        frm.is_verified = false; 
        validate_service_required_date(frm); 

        frm.set_query("ward", function() {
            return {
                query: "property_tax.controllers.queries.get_ward_filter",
                filters: {
                    "ulb_city_code": frm.doc.ulb_city_code
                }
            };
        });
    },

    service_required_date: function(frm) {
        validate_service_required_date(frm);
        fetch_service_charge(frm);
    },

    alternate_number: function (frm) {
        setup_alternate_number_validation(frm);
    },

    mobile_number:function (frm) {
        setup_mobile_number_validation(frm);
    },

    pin_code:function(frm) {
        setup_pin_code_validation(frm);
    },

    ulb_city_code: function(frm) {
        frm.set_value("type_of_service", "");
        frm.set_value("ward", "");

        frm.refresh_field("type_of_service");
        frm.refresh_field("ward");

        fetch_service_charge(frm);        
        set_query_for_service_type(frm);
    },

    type_of_service: function(frm) {
        fetch_service_charge(frm);
    },

    email_address(frm) {
        setTimeout(() => {
        const $input = frm.fields_dict.email_address?.$wrapper?.find('input');
        if (!$input) return;

        // On blur → validate email
        $input.off('blur').on('blur', function () {
            const email = frm.doc.email_address;
            const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

            if (email && !pattern.test(email)) {
                frappe.msgprint({
                    title: "Invalid Email",
                    message: "Please enter a valid email address.",
                    indicator: "red"
                });

                frm.set_value("email_address", "");
            }
        });

    }, 300);
    }

});




function set_query_for_service_type(frm) {
    frm.set_query('type_of_service', () => {
        return {
            query: 'citizen_services.sewerage_cleaning.doctype.septic_sewerage_application.septic_sewerage_application.get_types_of_service',
            filters: {
                ulb: frm.doc.ulb_city_code,
                doctype: frm.doc.doctype
            }
        };
    });
}


// -------------------------------------------------------------------
function disableSaveButton(frm) {
    frm.disable_save();
}

// ----------------------------------------------------------------------
function validate_service_required_date(frm) {
    if (!frm.is_new()) return;

    let selected = frm.doc.service_required_date;
    let today = frappe.datetime.get_today();

    if (selected) {
        let selected_date = frappe.datetime.str_to_obj(selected);
        let today_date = frappe.datetime.str_to_obj(today);

        if (selected_date < today_date) {
            frm.set_value('service_required_date', null);
            frappe.throw(__('Service Required Date cannot be in the past.'));
        }
    }
}



// Add Preview Button 
function addPreviewButton(frm) {
    frm.preview_btn = frm.add_custom_button(__('Preview'), () => {
        let missing_fields = [];

        // Step 1: Check mandatory fields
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
            frappe.msgprint({
                title: "Please Fill Mandatory Fields",
                indicator: "red",
                message: `You must fill the following mandatory field(s) before preview:<br><ul>${missing_fields.map(f => `<li>${f}</li>`).join('')}</ul>`
            });
            return;
        }

        // Step 2: Custom validations for mobile_number, alternate_number, pin_code
        const mobile = frm.doc.mobile_number || "";
        const alternate = frm.doc.alternate_number || "";
        const pincode = frm.doc.pin_code || "";

        if (mobile.length !== 10) {
            frappe.msgprint("Mobile Number must be exactly 10 digits.");
            return;
        }

        if (alternate && alternate.length !== 10) {
            frappe.msgprint("Alternate Number must be exactly 10 digits if filled.");
            return;
        }

        if (pincode.length !== 6) {
            frappe.msgprint("Pin Code must be exactly 6 digits.");
            return;
        }

        // Step 3: All validations passed — Proceed to Preview
        sessionStorage.setItem("septic_preview_data", JSON.stringify(frm.doc));
        frappe.set_route('septic-tank-preview');
    });

    // Button styling (unchanged)
    frm.preview_btn.css({
        fontSize: '16px',
        fontWeight: '500',
        padding: '8px 20px',
        border: '1px solid #003366',
        borderRadius: '6px',
        backgroundColor: '#ffffff',
        color: '#003366',
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '40px',
        lineHeight: '1.2',
    });

    frm.preview_btn.hover(
        function () {
            $(this).css({
                backgroundColor: '#003366',
                color: '#ffffff'
            });
        },
        function () {
            $(this).css({
                backgroundColor: '#ffffff',
                color: '#003366'
            });
        }
    );
}


function setup_mobile_number_validation(frm) {
    const $input = frm.fields_dict.mobile_number?.$wrapper?.find('input');
    if (!$input) return;

    $input.off('input blur');

    $input.on('input', function () {
        this.value = this.value.replace(/\D/g, '');
        if (this.value.length > 10) this.value = this.value.slice(0, 10);
    });

    $input.on('blur', function () {
        let val = this.value;
        frm.set_value('mobile_number', val);

        if (val.length !== 10) {
            frappe.msgprint(__('Mobile number must be exactly 10 digits.'));
            return;
        }

        // must start with 9, 8, 7, or 6
        if (!/^[9876]\d{9}$/.test(val)) {
            frm.set_value('mobile_number', null);
            frappe.throw(__('Mobile number must start with 9, 8, 7, or 6.'));
        }
    });
}

function setup_alternate_number_validation(frm) {
    const $input = frm.fields_dict.alternate_number?.$wrapper?.find('input');
    if (!$input) return;

    $input.off('input blur');

    $input.on('input', function () {
        this.value = this.value.replace(/\D/g, '');
        if (this.value.length > 10) this.value = this.value.slice(0, 10);
    });

    $input.on('blur', function () {
        let val = this.value;
        frm.set_value('alternate_number', val);

        if (val && val.length !== 10) {
            frappe.msgprint(__('Alternate Number must be exactly 10 digits.'));
            return;
        }

        // must start with 9, 8, 7, or 6
        if (val && !/^[9876]\d{9}$/.test(val)) {
            frm.set_value('alternate_number', null);
            frappe.throw(__('Alternate Number must start with 9, 8, 7, or 6.'));
        }
    });
}


function setup_pin_code_validation(frm) {
    const $input = frm.fields_dict.pin_code?.$wrapper?.find('input');
    if (!$input) return;

    $input.off('input blur');

    $input.on('input', function () {
        this.value = this.value.replace(/\D/g, '');
        if (this.value.length > 6) this.value = this.value.slice(0, 6);
    });

    $input.on('blur', function () {
        frm.set_value('pin_code', this.value);
    });
}




// --------------------DateTime ---------------------------
function get_formatted_datetime() {
    const now = new Date();

    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = now.getFullYear();

    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';

    hours = hours % 12;
    hours = hours ? hours : 12; 
    const strTime = `${hours}:${minutes}:${seconds} ${ampm}`;

    return `${day}/${month}/${year}${strTime}`;
}


// -------------------------Rate Config-----------------------------

function fetch_service_charge(frm) {
    console.log("Fetching Service Charge with:", {
        ulb: frm.doc.ulb_city_code,
        service_required_date: frm.doc.service_required_date,
        tank_size_liters: frm.doc.type_of_service
    });

    if (frm.doc.ulb_city_code && frm.doc.service_required_date && frm.doc.type_of_service) {
        frappe.call({
            method: "citizen_services.sewerage_cleaning.doctype.septic_sewerage_application.septic_sewerage_application.get_service_charge",
            args: {
                ulb: frm.doc.ulb_city_code,
                service_required_date: frm.doc.service_required_date,
                tank_size_liters: frm.doc.type_of_service
            },
            callback: function(r) {
                frm.set_value("total_service_charge", r.message);
            }
        });
    }
}



//-----------------SAMAGRA INTEGRATION-------------------------//
// function Samagra_verfication(frm) {
//     console.log("Samagra_verfication")
//     let id = frm.doc.samagra_no_aadhar_no;

//     if (!id) {
//         frappe.msgprint(__('Please enter ID first.'));
//         return;
//     }

//     if (!isValidDigit(id, 9)) {
//         frappe.msgprint(__('Please enter a valid 9-digit Samagra ID.'));
//         return;
//     }

//     // Call API to fetch Samagra details and send OTP
//     frappe.call({
//         method: 'enp_integration.samagra.get_details',
//         args: {
//             samagra_no: id,
//             internal: true
//         },
//         callback: function (r) {
//             if (r.message && r.message.status !== 500) {
//                 show_otp_dialog_with_api(frm, r.message);
//             } else {
//                 frappe.show_alert({
//                     message: __("Invalid Samagra ID or server error."),
//                     indicator: 'red'
//                 });
//             }
//         }
//     });
// }

// function isValidDigit(value, count) {
//     console.log("isValidDigit")
//     const pattern = new RegExp(`^\\d{${count}}$`);
//     return pattern.test(String(value));
// }


// function render_inline_verify_button(frm) {
//     console.log("render_inline_verify_button");

//     if (frm.verify_button_appended) return;

//     const $control = frm.fields_dict.samagra_no_aadhar_no.$wrapper.find('.control-input');
//     const $input = $control.find('input');

//     // Create a flex container with spacing
//     const $flexContainer = $(`
//         <div style="display: flex; align-items: center; gap: 8px; width: 100%;">
//         </div>
//     `);

//     // Wrap input in a container that can grow
//     const $inputWrapper = $('<div style="flex: 1;"></div>');
//     $input.detach().appendTo($inputWrapper);

//     const $btn = $(`
//         <button type="button" class="btn btn-primary" id="main_verify_btn" style="height: 35px; white-space: nowrap;">
//             Verify
//         </button>
//     `);

//     // Append input and button to flex container
//     $flexContainer.append($inputWrapper).append($btn);

//     // Clear old control and insert the new layout
//     $control.empty().append($flexContainer);

//     // Button click logic
//     $btn.on("click", function () {
//         const id = frm.doc.samagra_no_aadhar_no;

//         // if (!id) {
//         //     frappe.msgprint("Please enter the Samagra Number first.");
//         //     return;
//         // }

//         // console.log("Button pressed");

//         // if (!isValidDigit(id, 9)) {
//         //     frappe.msgprint(__('Please enter a valid 9-digit Samagra ID.'));
//         //     return;
//         // }

//         // API call to send OTP and fetch details
//         // frappe.call({
//         //     method: 'enp_integration.samagra.get_details',
//         //     args: {
//         //         samagra_no: id,
//         //         internal: true
//         //     },
//         //     callback: function (r) {
//         //         if (r.message && r.message.status !== 500) {
//         //             show_otp_dialog_with_api(frm, r.message);
//         //         } else {
//         //             frappe.show_alert({
//         //                 message: __("Invalid Samagra ID or server error."),
//         //                 indicator: 'red'
//         //             });
//         //         }
//         //     }
//         // });
        
//     });

//     frm.verify_button_appended = true;
// }



//  OTP Dialog from API response
// function show_otp_dialog_with_api(frm, samagra_details) {
//     console.log("show_otp_dialog_with_api")
//     const mobile = samagra_details.mobileNumber;

//     const dialog = new frappe.ui.Dialog({
//         title: '',
//         fields: [{ fieldtype: 'HTML', fieldname: 'otp_box' }],
//         size: 'small'
//     });

//     dialog.show();

//     setTimeout(() => {
//         const html = `
//             <div class="text-center" style="padding: 20px;">
//                 <img src="https://cdn-icons-png.flaticon.com/512/3064/3064197.png" width="50" />
//                 <div style="font-size: 20px; font-weight: 600; margin-top: 10px;">Verification Code</div>
//                 <p>We have sent an OTP to your mobile ******${mobile.slice(-4)}</p>
//                 <div style="display: flex; justify-content: center; gap: 10px; margin: 15px 0;">
//                     ${Array.from({ length: 6 }, (_, i) => `
//                         <input type="text" maxlength="1" id="otp_digit_${i}" style="width: 40px; height: 40px; text-align: center; font-size: 20px; border: 1px solid #ccc; border-radius: 5px;" />
//                     `).join("")}
//                 </div>
//                 <button class="btn btn-primary" id="verify_otp_btn" style="width: 100%;">Verify</button>
//                 <div class="mt-2">Didn’t receive the OTP? <a href="#" style="color: #007bff;" onclick="resendOTP()">Resend OTP</a></div>
//             </div>
//         `;

//         const $wrapper = dialog.fields_dict.otp_box.$wrapper;
//         $wrapper.html(html);

//         for (let i = 0; i < 6; i++) {
//             const input = $wrapper.find(`#otp_digit_${i}`)[0];
//             input?.addEventListener("input", function () {
//                 if (this.value.length === 1 && i < 5) {
//                     $wrapper.find(`#otp_digit_${i + 1}`)[0]?.focus();
//                 }
//             });
//         }

//         $wrapper.find('#verify_otp_btn').on('click', function () {
//             const otp = get_combined_otp($wrapper);
//             if (otp.length !== 6) {
//                 frappe.msgprint("Please enter a valid 6-digit OTP");
//                 return;
//             }

//             // Verify OTP via API
//             frappe.call({
//                 method: 'enp_integration.controllers.otp.validate_otp',
//                 args: {
//                     purpose: "Samagra",
//                     otp: otp,
//                     mobile: mobile
//                 },
//                 callback: function (r) {
//                     console.log("otp111")
//                     if (r.message) {
//                         console.log("otp",r.message)
//                         dialog.hide();
//                         show_success_icon_after_verification(frm);
//                         frm.is_verified = true;
//                         frm.preview_btn
//                             .removeClass('btn-disabled')
//                             .css({ 'background-color': '#007bff', 'color': '#fff' });                        
//                         frappe.msgprint("OTP Verified Successfully!");
//                         map_samagra_details_to_form(frm, samagra_details);
//                     } else {
//                         frappe.msgprint("Invalid OTP. Please try again.");
//                     }
//                 }
//             });
//         });

//     }, 100);
// }

// function show_success_icon_after_verification(frm) {
//     console.log("show_success_icon_after_verification")
//     $('#main_verify_btn').replaceWith(`
//         <div id="verified_icon_wrapper" style="
//             display: flex;
//             align-items: center;
//             border: 1px solid #ced4da;
//             border-radius: 4px;
//             padding: 6px 10px;
//             height: 38px;
//         ">
//             <div style="flex: 1;"></div>
//             <div style="
//                 width: 24px;
//                 height: 24px;
//                 background-color: #28a745;
//                 border-radius: 50%;
//                 display: flex;
//                 align-items: center;
//                 justify-content: center;
//                 margin-left: 0px;
//             ">
//                 <i class="fa fa-check" style="color: white; font-size: 12px;"></i>
//             </div>
//         </div>
//     `);

//     frm.set_value("is_id_verified", 1);
// }

// function map_samagra_details_to_form(frm, samagra_details) {
//     // console.log("SAMAGRA DETAILS RECEIVED", samagra_details);

//     frm.set_value("first_name", samagra_details.firstName || "");
//     frm.set_value("middle_name", samagra_details.middleName || "");
//     frm.set_value("last_name", samagra_details.lastName || "");
//     frm.set_value("mobile_number", samagra_details.mobileNumber || "");
//     frm.set_value("address", samagra_details.homeAddress || "");
//     frm.set_value("ward", samagra_details.ward || "");
//     frm.set_value("city", samagra_details.city || "");
//     frm.set_value("pin_code", samagra_details.Pincode || "");
//     frm.set_value("email_address", samagra_details.emailAddress || "");
//     frm.set_value("landmark", samagra_details.landmark || "")

//     const fields_to_readonly = [
//         "first_name", "middle_name", "last_name", "mobile_number", "address",
//         "pin_code",
//     ];
 
//     fields_to_readonly.forEach(field => {
//         if (frm.doc[field]) {
//             frm.set_df_property(field, "read_only", 1);
//         }
//     });

// }


// function get_combined_otp($wrapper) {
//     console.log("get_combined_otp")
//     let otp = "";
//     for (let i = 0; i < 6; i++) {
//         otp += $wrapper.find(`#otp_digit_${i}`).val() || "";
//     }
//     return otp;
// }

// function resendOTP() {
//     console.log("resendOTP")
//     frappe.msgprint("OTP resent to your registered mobile number.");
// }


