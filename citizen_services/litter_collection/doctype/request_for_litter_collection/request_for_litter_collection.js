frappe.ui.form.on("Request for Litter Collection", {
	refresh(frm) {
        disableSaveButton(frm);
        setup_pin_code_validation(frm);
        set_query_for_service_type(frm);

        setup_mobile_number_validation(frm);
        setup_alternate_number_validation(frm);
        frm.page.actions.remove();

        if (!frm.doc.application_datetime) {
            frm.set_value("application_datetime", get_formatted_datetime());
        }

        if (frm.doc.ulb_city_code && frm.doc.service_required_date && frm.doc.type_of_service) {
            fetch_service_charge(frm);
        }

        if (frm.is_new()) {
            addPreviewButton(frm);
        }
	},

    onload: function(frm){
        set_query_for_service_type(frm);
        setup_mobile_number_validation(frm);
        setup_alternate_number_validation(frm);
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

    ulb_city_code: function(frm) {
        frm.set_value("type_of_service", "");
        frm.set_value("ward", "");
        frm.set_value("total_service_charge", "");

        frm.refresh_field("type_of_service");
        frm.refresh_field("ward");
        frm.refresh_field("total_service_charge");
        fetch_service_charge(frm);
        set_query_for_service_type(frm);
    },

    alternate_number: function (frm) {
        setup_alternate_number_validation(frm);
    },

    mobile_number:function (frm) {
        setup_mobile_number_validation(frm);
    },

    pin_code:function(frm){
        setup_pin_code_validation(frm);
    },

    service_required_date: function(frm) {
        validate_service_required_date(frm);
        fetch_service_charge(frm);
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

// -------------------------------------------------------------------
function disableSaveButton(frm) {
    frm.disable_save();
}

// --------------------------------------------------------------------------------------------------------------------------------------------------
function set_query_for_service_type(frm) {
    frm.set_query('type_of_service', () => {
        return {
            query: 'citizen_services.litter_collection.doctype.request_for_litter_collection.request_for_litter_collection.lc_get_types_of_service',
            filters: {
                ulb: frm.doc.ulb_city_code,
                doctype: frm.doc.doctype
            }
        };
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

    return `${day}/${month}/${year} ${strTime}`;
}


// -------------------------Rate Config-----------------------------
function fetch_service_charge(frm) {
    if (frm.doc.ulb_city_code && frm.doc.service_required_date && frm.doc.type_of_service) {
        frappe.call({
            method: "citizen_services.litter_collection.doctype.request_for_litter_collection.request_for_litter_collection.lc_get_service_charge",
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

// ----------------------------------Date Validation------------------------------------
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

// -------------------------------------Digit Validation--------------------------------------------
function setup_mobile_number_validation(frm) {
    const $input = frm.fields_dict.mobile_number?.$wrapper?.find('input');
    if (!$input) return;

    // Remove old handlers
    $input.off('keydown input blur');

    // BLOCK non-digits before they appear
    $input.on('keydown', function (e) {
        const allowedKeys = [
            "Backspace", "Delete", "ArrowLeft", "ArrowRight", "Tab"
        ];

        if (allowedKeys.includes(e.key)) return;

        if (!/^[0-9]$/.test(e.key)) {
            e.preventDefault();   // BLOCK letters instantly
        }
    });

    // Auto-clean value always
    $input.on('input', function () {
        this.value = this.value.replace(/\D/g, '').slice(0, 10);
        frm.set_value("mobile_number", this.value);
    });

    // Final validation
    $input.on('blur', function () {
        const val = this.value;

        if (val && val.length !== 10) {
            frm.set_value("mobile_number", null);
            frappe.throw("Mobile Number must be exactly 10 digits.");
        }

        if (val && !/^[9876]/.test(val)) {
            frm.set_value("mobile_number", null);
            frappe.throw("Mobile Number must start with 9, 8, 7, or 6.");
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
    const $input = frm.fields_dict.pin_code?.$wrapper?.find('input');
    if (!$input) return;

    $input.off('input'); 

    $input.on('input', function () {
        this.value = this.value.replace(/\D/g, ''); // digits only
        if (this.value.length > 6) this.value = this.value.slice(0, 6);
        frm.set_value('pin_code', this.value);
    });
}


// ------------------------------------------------------------------- Add Preview Button --------------------------------------------------------------
function addPreviewButton(frm) {
  frm.preview_btn = frm.add_custom_button(__('Preview'), () => {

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

    sessionStorage.setItem("litter_preview_data", JSON.stringify(frm.doc));
    frappe.set_route('litter-collection-pr');    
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
    function() { 
      $(this).css({
        backgroundColor: '#003366',
        color: '#ffffff'
      });
    },
    function() { 
      $(this).css({
        backgroundColor: '#ffffff',
        color: '#003366'
      });
    }
  );
}