frappe.ui.form.on("Request for Water Tanker Supply", {
	refresh(frm) {
        disableSaveButton(frm);
        wt_updatePreviewBtnStyle(frm);
        wt_mobile_number_validation(frm);

        wt_alternate_number_validation(frm);
        wt_pin_code_validation(frm);
        set_query_for_sub_service(frm)

        if (!frm.doc.application_date_time) {
            frm.set_value("application_date_time", wt_get_formatted_datetime());
        }

        if (frm.doc.ulb_city_code && frm.doc.service_required_date && frm.doc.type_of_service) {
            wt_fetch_service_charge(frm);
        }

        if (frm.is_new()) {
            wt_addPreviewButton(frm);
        } 

        frm.page.actions.remove();
	},

    ulb_city_code(frm){
        frm.set_value("type_of_service", "");
        frm.set_value("ward", "");
        frm.set_value("total_service_charge", "");

        frm.refresh_field("type_of_service");
        frm.refresh_field("ward");
        frm.refresh_field("total_service_charge");

        set_query_for_sub_service(frm);
        wt_fetch_service_charge(frm);
    },

    alternate_number: function (frm) {
        wt_alternate_number_validation(frm);
    },

    mobile_number:function (frm) {
        wt_mobile_number_validation(frm);
    },

    pin_code:function(frm){
        wt_pin_code_validation(frm);
    },

    service_required_date:function(frm){
        wt_service_required_date(frm);
        wt_fetch_service_charge(frm);
    },

    onload: function(frm) { 
        set_query_for_sub_service(frm);
        wt_mobile_number_validation(frm);
        wt_alternate_number_validation(frm);
        

        frm.set_query("ward", function() {
            return {
                query: "property_tax.controllers.queries.get_ward_filter",
                filters: {
                    "ulb_city_code": frm.doc.ulb_city_code
                }
            };
        });

        frm.set_query("zone", function() {
            return {
                query: "property_tax.controllers.queries.get_zone_filter",
                filters: {
                    "ulb_city_code": frm.doc.ulb_city_code
                }
            };
        });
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

// /.....................................................................
function set_query_for_sub_service(frm) {
    frm.set_query('type_of_service', () => {
        return {
            query: 'citizen_services.water_tanker.doctype.request_for_water_tanker_supply.request_for_water_tanker_supply.wt_get_types_of_service',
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
// -------------------------------------------------------------------------
function wt_fetch_service_charge(frm) {
    if (frm.doc.ulb_city_code && frm.doc.type_of_service) { 
        frappe.call({
            method: "citizen_services.water_tanker.doctype.request_for_water_tanker_supply.request_for_water_tanker_supply.wt_get_service_charge",
            args: {
                ulb: frm.doc.ulb_city_code,
                service_required_date: frm.doc.service_required_date,
                type_of_service: frm.doc.type_of_service   
            },
            callback: function(r) {
                frm.set_value("total_service_charge", r.message);
            }
        });
    }
}

// ------------------------------Contact Number Validation---------------------------------
function wt_alternate_number_validation(frm) {
    const $input = frm.fields_dict.alternate_number?.$wrapper?.find('input');
    if (!$input) return;

    $input.off('input blur'); // Remove previous handlers

    $input.on('input', function () {
        this.value = this.value.replace(/\D/g, ''); // Allow only digits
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

function wt_mobile_number_validation(frm) {
    const $input = frm.fields_dict.mobile_number?.$wrapper?.find('input');
    if (!$input) return;

    $input.off('input blur');

    $input.on('input', function () {
        this.value = this.value.replace(/\D/g, ''); // Allow only digits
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


function wt_pin_code_validation(frm) {
    const $input = frm.fields_dict.pin_code?.$wrapper?.find('input');
    if (!$input) return;

    $input.off('input');

    $input.on('input', function () {
        this.value = this.value.replace(/\D/g, '');
        if (this.value.length > 6) this.value = this.value.slice(0, 6);
        frm.set_value('pin_code', this.value);
    });
}


// --------------------DateTime ---------------------------
function wt_get_formatted_datetime() {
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

// ----------------------------------------------------------------------
function wt_service_required_date(frm) {
    let selected = frm.doc.service_required_date;
    let today = frappe.datetime.get_today();

    if (selected) {
        let selected_date = frappe.datetime.str_to_obj(selected);
        let today_date = frappe.datetime.str_to_obj(today);

        if (selected_date < today_date) {
            frm.set_value('service_required_date', null);
            frappe.throw(__('Booking Date cannot be in the past Date.'));
        }
    }
}


// Add Preview Button 
function wt_addPreviewButton(frm) {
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


    sessionStorage.setItem("waterTanker_preview_data", JSON.stringify(frm.doc));
    frappe.set_route('watertanker-preview-');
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


function wt_updatePreviewBtnStyle(frm) {
  const $btn = frm.preview_btn;
  if (!$btn) return;
  }

