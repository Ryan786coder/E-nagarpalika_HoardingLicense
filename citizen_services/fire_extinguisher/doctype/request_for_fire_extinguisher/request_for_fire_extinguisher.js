frappe.ui.form.on('Request for Fire Extinguisher', {
    refresh: function (frm) {     
        disableSaveButton(frm);
        setup_mobile_number_validation(frm);

        setup_alternate_number_validation(frm);
        setup_pin_code_validation(frm);
        set_query_for_service_type(frm);
        frm.page.actions.remove();

        if (!frm.doc.application_datetime) {
            frm.set_value("application_datetime", get_formatted_datetime());
        }

        if (frm.doc.ulb_city_code && frm.doc.service_required_date && frm.doc.tank_size) {
            fetch_service_charge(frm);
        }

        //Preview button only for NEW forms
        if (frm.is_new()) {
            addPreviewButton(frm);
        }
    },

    onload: function(frm) {
        frm.is_verified = false; 
        setup_mobile_number_validation(frm);
        validate_service_required_date(frm); 
        set_query_for_service_type(frm);
        

        const ward_fields = ['ward', 'ward1']; 

        ward_fields.forEach(fieldname => {
            frm.set_query(fieldname, function() {
                return {
                    query: "property_tax.controllers.queries.get_ward_filter",
                    filters: {
                        "ulb_city_code": frm.doc.ulb_city_code
                    }
                };
            });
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
        frm.set_value("total_service_charge", "");

        frm.refresh_field("type_of_service");
        frm.refresh_field("ward");
        frm.refresh_field("total_service_charge");
        set_query_for_service_type(frm);
        fetch_service_charge(frm);
    },

    type_of_service: function(frm) {
        console.log("Tank Size Changed:", frm.doc.type_of_service);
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
    frm.set_query("type_of_service", function() {
        return {
            query: "citizen_services.fire_extinguisher.doctype.request_for_fire_extinguisher.request_for_fire_extinguisher.get_types_of_service",
            filters: {
                ulb: frm.doc.ulb_city_code,
                doctype: frm.doc.service   // FIXED HERE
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
        sessionStorage.setItem("fire_preview_data", JSON.stringify(frm.doc));
        frappe.set_route('fire_extinguisher-pr');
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

    // Hover effect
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
        frm.set_value('mobile_number', this.value);
    });

    $input.on('blur', function () {
        const val = this.value;

        if (val && val.length !== 10) {
            frappe.msgprint(__('Mobile number must be exactly 10 digits.'));
            return;
        }

        // Must start with 9, 8, 7, or 6
        if (val && !/^[9876]\d{9}$/.test(val)) {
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
        // Allow only digits
        this.value = this.value.replace(/\D/g, '');
        // Restrict to 10 digits max
        if (this.value.length > 10) this.value = this.value.slice(0, 10);
        frm.set_value('alternate_number', this.value);
    });

    $input.on('blur', function () {
        const val = this.value;

        // Check if length is exactly 10
        if (val && val.length !== 10) {
            frappe.msgprint(__('Alternate Number must be exactly 10 digits.'));
            return;
        }

        // Must start with 9, 8, 7, or 6
        if (val && !/^[9876]\d{9}$/.test(val)) {
            frm.set_value('alternate_number', null);
            frappe.throw(__('Alternate Number must start with 9, 8, 7, or 6.'));
        }
    });
}



function setup_pin_code_validation(frm) {
    setTimeout(() => {
        const pin_fields = ['pincode', 'pin_code']; 

        pin_fields.forEach(fieldname => {
            const $input = frm.fields_dict[fieldname]?.$wrapper?.find('input');
            if (!$input) return;

            $input.on('input', function () {
                // Allow only digits
                this.value = this.value.replace(/\D/g, '');

                // Limit to 6 digits
                if (this.value.length > 6) {
                    this.value = this.value.slice(0, 6);
                }

                // Update the field value
                frm.set_value(fieldname, this.value);
            });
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

    return `${day}/${month}/${year}${strTime}`;
}


// -------------------------Rate Config-----------------------------

function fetch_service_charge(frm) {
    if (frm.doc.ulb_city_code && frm.doc.service_required_date && frm.doc.type_of_service) {
        frappe.call({
            method: "citizen_services.fire_extinguisher.doctype.request_for_fire_extinguisher.request_for_fire_extinguisher.get_service_charge",
            args: {
                ulb: frm.doc.ulb_city_code,
                service_required_date: frm.doc.service_required_date,
                service: frm.doc.type_of_service
            },
            callback: function(r) {
                frm.set_value("total_service_charge", r.message);
            }
        });
    }
}

