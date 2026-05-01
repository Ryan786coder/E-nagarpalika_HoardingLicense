frappe.ui.form.on("Request For Mobile Toilet", {
	refresh(frm) {
        disableSaveButton(frm);
        setup_pin_code_validation(frm);
        setup_alternate_number_validation(frm);
        setup_mobile_number_validation(frm);   
        setup_alternate_number_validation(frm);
        set_query_for_service_type(frm);

        //Preview button only for NEW forms
        if (frm.is_new()) {
            addPreviewButton(frm);
        }

        frm.page.actions.remove();
    
	},

    ulb_city_code: function(frm) {
        frm.set_value("type_of_service", "");
        frm.set_value("ward_no", "");

        frm.refresh_field("type_of_service");
        frm.refresh_field("ward_no");

        fetch_service_charge(frm);        
        set_query_for_service_type(frm);
    },

    onload: function(frm) {    
        set_query_for_service_type(frm);
        setup_mobile_number_validation(frm);
        setup_alternate_number_validation(frm);

        if (!frm.doc.application_datetime) {
            frm.set_value("application_datetime", get_formatted_datetime());
        }

        setup_service_date_validations(frm);

        frm.set_query("ward_no", function() {
            return {
                query: "property_tax.controllers.queries.get_ward_filter",
                filters: {
                    "ulb_city_code": frm.doc.ulb_city_code
                }
            };
        });

    },

    terms__conditions: function(frm) {
        style_preview_button(frm);
    },

    no_of_mobile_toilet_required: function(frm) {
        calculate_total_charges(frm);
    },

    mobile_toilet_required: function(frm) {
        calculate_total_charges(frm);
    },

    service_required_date: function(frm) {
        update_days(frm);
        calculate_total_charges(frm);
    },
    service_required_to_date: function(frm) {
        update_days(frm);
        calculate_total_charges(frm);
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

// ---------------------------------------------------------------------------------------
function set_query_for_service_type(frm) {
    frm.set_query('type_of_service', () => {
        return {
            query: 'citizen_services.mobile_toilet.doctype.request_for_mobile_toilet.request_for_mobile_toilet.get_types_of_service',
            filters: {
                ulb: frm.doc.ulb_city_code,
                doctype: frm.doc.doctype
            }
        };
    });
}

// -------------------------------------------------------------------------------------
function update_days(frm) {
    const from_date = frm.doc.service_required_date;
    const to_date = frm.doc.service_required_to_date;

    if (from_date && to_date) {
        const start = frappe.datetime.str_to_obj(from_date);
        const end = frappe.datetime.str_to_obj(to_date);

        if (end >= start) {
            const diff = frappe.datetime.get_diff(end, start) + 1; 
            frm.set_value("day", diff);
        } else {
            frappe.msgprint("‘Service Required To Date’ cannot be earlier than ‘Service Required Date’.");
            frm.set_value("day", 0);
        }
    } else {
        frm.set_value("day", 0);
    }
}


// ------------------------------------------------------------------------------------
function calculate_total_charges(frm) {
    if (!frm.doc.ulb_city_code) {
        frm.set_value("total_service_charge", 0);
        return;
    }

    frappe.call({
        method: "citizen_services.mobile_toilet.doctype.request_for_mobile_toilet.request_for_mobile_toilet.mt_get_service_charge",
        args: {
            ulb_city_code: frm.doc.ulb_city_code,
            no_of_mobile_toilet_required: frm.doc.no_of_mobile_toilet_required,
            mobile_toilet_required: frm.doc.mobile_toilet_required || null,
            day: frm.doc.day,
            type_of_service: frm.doc.type_of_service,
            from_date: frm.doc.service_required_date,
            to_date: frm.doc.service_required_to_date

        },
        callback: function(r) {
            console.log("here is the deal", )
            if (r.message && r.message.total_service_charge !== undefined) {
                frm.set_value("total_service_charge", r.message.total_service_charge);
            } else {
                frm.set_value("total_service_charge", 0);
            }
        }
    });
}



// -------------------------------------------------------------------

function disableSaveButton(frm) {
    frm.disable_save();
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

// ---------------------------------------Digit Validation-----------------------------------
function setup_mobile_number_validation(frm) {
    const $input = frm.fields_dict.mobile_number?.$wrapper?.find('input');
    if (!$input) return;

    $input.off('input blur'); // Remove previously attached handlers

    $input.on('input', function () {
        this.value = this.value.replace(/\D/g, ''); // Allow digits only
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

// --------------------Alternate Number Validation------------------------
function setup_alternate_number_validation(frm) {
    const $input = frm.fields_dict.alternate_number?.$wrapper?.find('input');
    if (!$input) return;

    $input.off('input blur');

    $input.on('input', function () {
        this.value = this.value.replace(/\D/g, ''); // Allow digits only
        if (this.value.length > 10) this.value = this.value.slice(0, 10);
        frm.set_value('alternate_number', this.value);
    });

    $input.on('blur', function () {
        const val = this.value;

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


// --------------------Pin Code Validation------------------------
function setup_pin_code_validation(frm) {
    const $input = frm.fields_dict.pin_code?.$wrapper?.find('input');
    if (!$input) return;

    $input.off('input'); // Pin code doesn't need blur validation

    $input.on('input', function () {
        this.value = this.value.replace(/\D/g, ''); // digits only
        if (this.value.length > 6) this.value = this.value.slice(0, 6);
        frm.set_value('pin_code', this.value);
    });
}


// ------------------------------------------------------------------------------------
function setup_service_date_validations(frm) {
    frm.fields_dict.service_required_date.df.onchange = () => {
        const from_date = frm.doc.service_required_date;
        const today = frappe.datetime.get_today();

        if (from_date && from_date < today) {
            frappe.msgprint(__('Service Required From Date cannot be before today.'));
            frm.set_value('service_required_date', '');
        }
    };

    frm.fields_dict.service_required_to_date.df.onchange = () => {
        const from_date = frm.doc.service_required_date;
        const to_date = frm.doc.service_required_to_date;

        if (from_date && to_date && to_date < from_date) {
            frappe.msgprint(__('Service Required To Date cannot be before Service Required From Date.'));
            frm.set_value('service_required_to_date', '');
        }
    };
}



// /-------------------Add Preview Button (Directly visible)------------------------------
function addPreviewButton(frm) {
    if (!frm.is_new()) return;

    frm.preview_btn = frm.add_custom_button(__('Preview'), function () {        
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

        sessionStorage.setItem("mobile_preview_data", JSON.stringify(frm.doc));
        frappe.set_route('mobile-toilet-previe');
    });

    style_preview_button(frm);
}

function style_preview_button(frm) {
    if (!frm.preview_btn) return;

    if (frm.doc.terms__conditions) {
        frm.preview_btn
            .removeClass('btn-default')
            .addClass('btn-primary')
            .css({
                'background-color': '#003366',
                'color': '#fff',
                'padding': '10px 20px',
                'font-size': '16px',
                'border-radius': '6px',
                'margin-left': '10px'
            });
    } else {
        frm.preview_btn
            .removeClass('btn-primary')
            .css({
                'background-color': '#ffffff',
                'color': '#0645AD',
                'padding': '10px 20px',
                'font-size': '16px',
                'border-radius': '6px',
                'border': '1px solid #ccc',
                'margin-left': '10px'
            });
    }
}

