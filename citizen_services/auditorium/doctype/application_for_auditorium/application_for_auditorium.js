frappe.ui.form.on("Application for Auditorium", {
    refresh(frm) {
        disableSaveButton(frm);
        updatePreviewBtnStyle(frm);
        set_query_for_sub_service(frm);
        set_query_for_service_time(frm);

        pin_code_validation(frm);

        if (!frm.doc.application_date) {
            frm.set_value("application_date", get_formatted_datetime());
        }

        if (frm.doc.ulb_city_code &&  frm.doc.sub_services && frm.doc.days) {
            fetch_service_charge(frm);
        }

        // Preview button only for NEW forms
        if (frm.is_new()) {
            addPreviewButton(frm);
        }
    },

    terms_conditions(frm) {
        updatePreviewBtnStyle(frm);
    },

    alternate_number: function (frm) {
        setup_alternate_number_validation(frm);
    },

    mobile_number: function (frm) {
        setup_mobile_number_validation(frm);
    },

    pin_code: function (frm) {
        pin_code_validation(frm);
    },

    from_booking_date: function (frm) {
        validate_from_booking_date(frm);
        update_days(frm);
        check_date_conflicts(frm);

    },

    to_booking_date: function(frm) {
        validate_to_booking_date(frm);
        update_days(frm);
        check_date_conflicts(frm);
    },

    ulb_city_code:function(frm){
        frm.set_value("sub_services", "");
        frm.set_value("ward", "");
        frm.set_value("total_service_charges", "");
        frm.set_value("service_time", "");
        frm.set_value("type_of_services", "");

        frm.refresh_field("sub_services");
        frm.refresh_field("ward");
        frm.refresh_field("total_service_charges");
        frm.refresh_field("service_time"); 
        frm.refresh_field("type_of_services");

        set_query_for_sub_service(frm);
        fetch_service_charge(frm);
        set_query_for_service_time(frm);

        frm.set_query("ward", function() {
            return {
                query: "property_tax.controllers.queries.get_ward_filter",
                filters: {
                    "ulb_city_code": frm.doc.ulb_city_code
                }
            };
        });
    },

    sub_services:function(frm){
        fetch_service_charge(frm);
        toggle_total_service_charges(frm);
    },

    days:function(frm){
        fetch_service_charge(frm);
    },

    onload: function (frm) {  
        set_query_for_sub_service(frm);
        set_query_for_service_time(frm);
        toggle_total_service_charges(frm)
       
        sessionStorage.removeItem("auditorium_preview_data");

        if (!frm.doc.application_date) {
            frm.set_value("application_date", get_formatted_datetime());
        }
        
        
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

// -------------------------------------------------------------------------------------
function update_days(frm) {
    const from_date = frm.doc.from_booking_date;
    const to_date = frm.doc.to_booking_date;

    if (from_date && to_date) {
        const start = frappe.datetime.str_to_obj(from_date);
        const end = frappe.datetime.str_to_obj(to_date);

        if (end >= start) {
            const diff = frappe.datetime.get_diff(end, start) + 1; 
            frm.set_value("days", diff);
        } else {
            frappe.msgprint("‘Service Required To Date’ cannot be earlier than ‘Service Required Date’.");
            frm.set_value("days", 0);
        }
    } else {
        frm.set_value("days", 0);
    }
}

// -------------------------------------------------------------------
function disableSaveButton(frm) {
    frm.disable_save();
}

// ----------------------------------------------------------------------------
function set_query_for_sub_service(frm) {
    frm.set_query('sub_services', () => {
        return {
            query: 'citizen_services.auditorium.doctype.application_for_auditorium.application_for_auditorium.get_sub_service',
            filters: {
                ulb: frm.doc.ulb_city_code
            }
        };
    });
}

function set_query_for_service_time(frm) {
    frm.set_query('service_time', () => {
        return {
            query: 'citizen_services.auditorium.doctype.application_for_auditorium.application_for_auditorium.get_service_time',
            filters: {
                ulb: frm.doc.ulb_city_code,
                sub_service: frm.doc.sub_services
            }
        };
    });
}

// ------------------------------Contact Number Validation---------------------------------
function setup_alternate_number_validation(frm) {
    setTimeout(() => {
        const $input = frm.fields_dict.alternate_number?.$wrapper?.find('input');
        if (!$input) return;

        // restrict input to numbers only, max 10 digits
        $input.on('input', function () {
            this.value = this.value.replace(/\D/g, ''); 
            if (this.value.length > 10) {
                this.value = this.value.slice(0, 10); 
            }
            frm.set_value('alternate_number', this.value);
        });

        // validate on blur
        $input.off('blur').on('blur', function () {
            const number = frm.doc.alternate_number;
            if (number && number.length !== 10) {
                frappe.msgprint(__('Alternate Number must be exactly 10 digits.'));
            }
        });

    }, 300);
}


function setup_mobile_number_validation(frm) {
    setTimeout(() => {
        const $input = frm.fields_dict.mobile_number?.$wrapper?.find('input');
        if (!$input) return;

        $input.on('input', function () {
            this.value = this.value.replace(/\D/g, '');

            if (this.value.length > 10) {
                this.value = this.value.slice(0, 10);
            }

            frm.set_value('mobile_number', this.value);
        });

        $input.on('blur', function () {
            if (this.value.length !== 10) {
                frappe.msgprint(__('Mobile number must be exactly 10 digits.'));
            }
        });

    }, 300);
}

function pin_code_validation(frm) {
    setTimeout(() => {
        const $input = frm.fields_dict.pin_code?.$wrapper?.find('input');
        if (!$input) return;

        $input.on('input', function () {
            this.value = this.value.replace(/\D/g, '');
            if (this.value.length > 6) {
                this.value = this.value.slice(0, 6);
            }
            frm.set_value('pin_code', this.value);
        });
    }, 300);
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

    return `${day}/${month}/${year} ${strTime}`;
}


// ----------------------------------------------------------------------
function validate_from_booking_date(frm) {
    let selected = frm.doc.from_booking_date;
    let today = frappe.datetime.get_today();

    if (selected) {
        let selected_date = frappe.datetime.str_to_obj(selected);
        let today_date = frappe.datetime.str_to_obj(today);

        if (selected_date < today_date) {
            frm.set_value('from_booking_date', null);
            frappe.throw(__('Booking Date cannot be in the past Date.'));
        }
    }
}

function validate_to_booking_date(frm) {
    let from_date = frm.doc.from_booking_date;
    let to_date = frm.doc.to_booking_date;

    if (from_date && to_date) {
        let from_date_obj = frappe.datetime.str_to_obj(from_date);
        let to_date_obj = frappe.datetime.str_to_obj(to_date);

        if (to_date_obj < from_date_obj) {
            frm.set_value('to_booking_date', null);
            frappe.throw(__('To Booking Date cannot be earlier than From Booking Date.'));
        }
    }
}

// Add Preview Button 
function addPreviewButton(frm) {
    frm.preview_btn = frm.add_custom_button(__('Preview'), () => {
        //Mandatory field validation on Preview button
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
            frappe.msgprint({
                title: "Please Fill Mandatory Fields",
                indicator: "red",
                message: `You must fill the following mandatory field(s) before preview:<br><ul>${missing_fields.map(f => `<li>${f}</li>`).join('')}</ul>`
            });
            return;
        }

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

        sessionStorage.setItem("auditorium_preview_data", JSON.stringify(frm.doc));
        frappe.set_route('auditorium-preview-p');
    });

    // style button with border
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

    $('.custom-preview-btn-wrapper').css({
        display: 'flex',
        justifyContent: 'center',
        marginTop: '15px',
        marginBottom: '15px'
    });

    // hover effect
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

function updatePreviewBtnStyle(frm) {
    const checked = frm.doc.terms_conditions;
    const $btn = frm.preview_btn;
    if (!$btn) return;

    if (checked) {
        $btn.addClass('btn-primary')
            .css({
                backgroundColor: '#003366',
                color: '#fff',
                borderColor: '#003366'
            });
    }
}


// -----------------------------------------------------------------------------------
function fetch_service_charge(frm) {
    if (frm.doc.ulb_city_code && frm.doc.sub_services && frm.doc.days){
        frappe.call({
            method: "citizen_services.auditorium.doctype.application_for_auditorium.application_for_auditorium.get_service_charge",
            args: {
                ulb: frm.doc.ulb_city_code,
                sub_services: frm.doc.sub_services,
                days: frm.doc.days
            },
            callback: function(r) {
                if (r.message) {
                    frm.set_value("total_service_charges", r.message.total_amount);
                } else {
                    frappe.msgprint("No rate found for given ULB and Sub-Services");
                }
            }
        });

    }
}



// Function to show/hide total_service_charges
function toggle_total_service_charges(frm) {
    if (frm.is_new()) {  
        if (frm.doc.sub_services === "Other") {
            frm.set_df_property("total_service_charges", "hidden", true);   // Hide field
            // frm.set_df_property("total_service_charges", "read_only", true);
        } 
    } 
}

function check_date_conflicts(frm) {
    if (!frm.doc.ulb_city_code || !frm.doc.sub_services || !frm.doc.from_booking_date || !frm.doc.to_booking_date) {
        return;
    }

    frappe.call({
        method: "citizen_services.auditorium.doctype.application_for_auditorium.application_for_auditorium.check_booked_slots",
        args: {
            ulb: frm.doc.ulb_city_code,
            sub_service: frm.doc.sub_services,
            from_date: frm.doc.from_booking_date,
            to_date: frm.doc.to_booking_date
        },
        callback: function (r) {
            if (r.message && r.message.length > 0) {
                let msg = "<b>Slot Already Booked!</b><br><br>";

                r.message.forEach(b => {
                    msg += `📌 <b>${b.from_booking_date}</b> — ${b.service_time}<br>`;
                });

                frappe.msgprint({
                    title: "Booking Conflict",
                    message: msg,
                    indicator: "red"
                });
            }
        }
    });
}
