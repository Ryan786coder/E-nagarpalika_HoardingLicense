// Copyright (c) 2025, SRIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Road Cutting Application", {
    onload(frm) {
      //render preview button and terms and condition
      render_html_fields(frm);
      control_ward_for_citizen(frm);
    },
    onload_post_render: function(frm) {

        if (frm.is_new()) return;

        let table_field = "bank_guarantee";
        let grid = frm.fields_dict[table_field]?.grid;
        let is_payment_pending = (frm.doc.workflow_state === "Payment Pending" && frm.doc.ulb != 1);

        //  Disable ALL INPUT fields only
        frm.meta.fields.forEach(df => {

            // skip layout fields
            if (
                df.fieldtype !== "Section Break" &&
                df.fieldtype !== "Column Break" &&
                df.fieldtype !== "Tab Break" &&
                df.fieldtype !== "HTML"
            ) {
                frm.set_df_property(df.fieldname, "read_only", 1);
            }
        });

        // Enable ONLY bank_guarantee in Payment Pending
        if (is_payment_pending) {

            frm.set_df_property(table_field, "read_only", 0);
            frm.set_df_property(table_field, "reqd", is_payment_pending);

            grid.df.read_only = 0;
            grid.df.reqd = 1;
            grid.toggle_enable(true);

            // enable all rows
            grid.grid_rows.forEach(row => {
                row.toggle_editable(true);
            });

            // show buttons
            grid.wrapper.find('.grid-add-row').show();
            grid.wrapper.find('.grid-remove-rows').show();
        }

        frm.refresh_fields();

    },
    validate: function(frm) {

        let is_payment_pending = (frm.doc.workflow_state === "Payment Pending" && frm.doc.ulb != 1);

        if (is_payment_pending) {

            let table = frm.doc.bank_guarantee || [];

            // Check at least one row
            if (table.length === 0) {
                frappe.throw("Bank Guarantee is mandatory");
            }

            // Check attachment in each row
            table.forEach((row, index) => {

                if (!row.attachment_action) {
                    frappe.throw(`Please attach document in Bank Guarantee`);
                }

            });
        }
    },
    refresh: function (frm) {
        // if (!frm.is_new()) {
        //     frm.disable_form();
        // }
        field_validation(frm)
        frm.disable_save();
        

        frm.page.set_title(__("Application for Road Cutting"));

        if (frm.fields_dict.preview) {
            frm.fields_dict.preview.$input
                .removeClass("btn-default btn-xs")
                .addClass("btn-primary");
        }

        let attachment_fields = ["document_attachment","final_inspection_attachments","bank_guarantee"];

        attachment_fields.forEach(field_name => {
            frm.set_df_property(field_name, "cannot_add_rows", true);
            frm.set_df_property(field_name, "cannot_delete_rows", true);
        });
          // if (frm.is_new()){
          // frappe.call({
          //     doc: frm.doc,
          //     method: "fetch_and_set_attachment_data",
          //     args: {
          //         config_list: ["Application Attachments","Final Inspection"]
          //     },
          //     callback: function (r) {
          //       console.log('rrrrrrrrrrrrrrrrrrr',r, attachment_fields)
          //        if (!r.exc) {
          //               // Refresh both child tables
          //               attachment_fields.forEach(field_name => {
          //                   frm.refresh_field(field_name);
          //               });

          //           } else {
          //               console.error("Error loading attachments:", r.exc);
          //           }
          //     }
          // });
          // }

        //  let config_list = [];
        //   if (frm.is_new()) {
        //       config_list = ["Application Attachments"];
        //   } else if (frm.doc.workflow_state === "Approved by HOD" || 
        //             frm.doc.workflow_state === "Final Inspected" || 
        //             frm.doc.workflow_state === "Completed") {
        //       config_list = ["Application Attachments", "Final Inspection","Bank Guarantee"];
        //   } else if (frm.doc.workflow_state === "Payment Received") {
        //       config_list = ["Bank Guarantee", "Application Attachments"]
        //   }

        const bank_guarantee_states = ["Payment Pending","Payment Received","Approved by HOD","Final Inspected","Completed"]
        const final_inspection_states = ["Approved by HOD","Final Inspected","Completed"] 

        if (bank_guarantee_states.includes(frm.doc.workflow_state)) {
            frm.toggle_display('bank_guarantee', true);  // hide field
            frm.toggle_enable('bank_guarantee', true);
        } else {
            frm.toggle_display('bank_guarantee', false);   // show field
        }
        if (final_inspection_states.includes(frm.doc.workflow_state)) {
            frm.toggle_display('section_break_zszq', true);  // hide field
        } else {
            frm.toggle_display('section_break_zszq', false);   // show field
        }

        // Only call server if config_list is not empty
        if (frm.is_new()) {
            frappe.call({
                doc: frm.doc,
                method: "fetch_and_set_attachment_data",
                args: {
                    config_list: ["Application Attachments", "Final Inspection", "Bank Guarantee"]
                },
                freeze: true,
                callback: function (r) {
                    console.log("Fetch attachment data response:", r);
                    if (!r.exc) {
                        // Refresh attachment fields
                        attachment_fields.forEach(field_name => frm.refresh_field(field_name));
                    } else {
                        console.error("Error loading attachments:", r.exc);
                    }
                }
            });
        }
        displayApplicationDateTime(frm)
        control_ward_for_citizen(frm);
        
    },

    setup(frm) {
        frm.set_query("ward", "ward", function() {
            return {
                query: "property_tax.controllers.queries.get_ward_filter",
                filters: {
                    ulb_city_code: frm.doc.select_ulbcity
                }
            };
        });
    },

    requesting_authority(frm) {
        // Run whenever the requesting_authority field changes
        control_ward_for_citizen(frm);
    },

    citizen: function(frm) {
        if (frm.doc.citizen) {
            frm.set_value('ulb', 0);
        }
    },
    ulb: function(frm) {
        if (frm.doc.ulb) {
            frm.set_value('citizen', 0);
            frm.set_value('organisation', 0);
            frm.set_value('company_check', 0);
        }
    },
    organisation: function(frm){
         if (frm.doc.organisation) {
            frm.set_value('ulb', 0);
        }
    },
    company_check: function(frm){
         if (frm.doc.company_check) {
            frm.set_value('ulb', 0);
        }
    },
    preview: function (frm) {
      if(frm.doc.requesting_authority === "Public Sector"){
        if (!frm.doc.organisation_name) {
            frappe.throw("Organisation Name is mandatory!");
        }
        if (!frm.doc.department_name) {
            frappe.throw("Department Name is mandatory!");
        }
        if (!frm.doc.contact_person) {
            frappe.throw("Contact Person is mandatory!");
        }
      }
      if(frm.doc.requesting_authority === "Private Sector"){
        if (!frm.doc.company_name) {
            frappe.throw("Company Name is mandatory!");
        }
        if (!frm.doc.gst_number) {
            frappe.throw("GST Number is mandatory!");
        }
        if (!frm.doc.company_conatct_person) {
            frappe.throw("Contact Person is mandatory!");
        }
      }
      if(frm.doc.requesting_authority === "Private Sector" || frm.doc.requesting_authority === "Public Sector"){
        if (!frm.doc.office_conatct_no) {
            frappe.throw("Office Contact No. is mandatory!");
        }
        if (!frm.doc.office_email_address) {
            frappe.throw("Office Email Address is mandatory!");
        }
        if (!frm.doc.office_address) {
            frappe.throw("Office Address is mandatory!");
        }
        if (!frm.doc.office_pin_code) {
            frappe.throw("Office Pin Code is mandatory!");
        }
      }
      validate_mandatory_attachments(frm);

      // Terms & Conditions check
      const termsCheckbox = document.getElementById("terms-checkbox");
      if (!termsCheckbox || !termsCheckbox.checked) {
          frappe.throw("You must agree to the Terms and Conditions before previewing the application.");
          return;
      }

      // Preview popup
      render_preview_popup(frm);
      
  }
});

function validate_mandatory_attachments(frm) {
    (frm.doc.document_attachment || []).forEach(row => {
        if (row.mandatory == 1 && !row.attachment_action) {
            frappe.throw(
                `Please upload the required document: <b>${row.attachment_type}</b>.`
            );
        }
    });
}



function field_validation(frm) {
    ["mobile_number", "alternate_mobile_no", "office_conatct_no"].forEach(field => {
        if (frm.fields_dict[field]) {
            frm.fields_dict[field].$wrapper.on("focusout", function () {
                validate_mobile_number(frm);
            });
        }
    });
    frm.fields_dict.pin_code.$wrapper.on('focusout', function () {
       	validate_pincode(frm)
    });
    ["lengthin_meter", "widthin_meter", "heightin_meter"].forEach(field => {
      if (frm.fields_dict[field]) {
          frm.fields_dict[field].$wrapper.on("focusout", function () {
              validate_weight(frm);
          });
      }
    });
    ["email_address", "office_email_address"].forEach(field => {
        if (frm.fields_dict[field]) {
            frm.fields_dict[field].$wrapper.on("focusout", function () {
                validate_email(frm);
            });
        }
    })
    // frm.fields_dict.license_plate_no.$wrapper.on('focusout', function () {
    //     validate_plate_no(frm);
    // });
    // frm.fields_dict.pin_code.$wrapper.on('focusout', function () {
    //     trade_license.validate_pincode(frm);
    // });
}


// Mobile number validation (6-9 and 10 digits)
function validate_mobile_number(frm) {
    const mobilePattern = /^[6-9]\d{9}$/;

    const mobile_fields = {
        "Mobile Number": "mobile_number",
        "Alternate Mobile Number": "alternate_mobile_no",
        "Office Contact Number": "office_conatct_no",
    };

    for (const [label, fieldname] of Object.entries(mobile_fields)) {
        const value = frm.doc[fieldname];
        if (value && !mobilePattern.test(value)) {
            frappe.throw(
                __(`Invalid ${label}: ${value}. Please enter a 10-digit number starting with 6, 7, 8, or 9.`)
            );
            frm.set_value(fieldname, "");
        }
    }
}

// Pincode validation (6 digits only)
function validate_pincode(frm) {
    if (frm.doc.pin_code) {
        const pincodePattern = /^[0-9]{6}$/;
        if (!pincodePattern.test(frm.doc.pin_code)) {
            frappe.throw(__('Invalid Pincode number. Please provide a valid 6-digit Pincode.'));
            frm.set_value("pin_code", "");
        }
    }
}
function validate_weight(frm) {
    const weightPattern = /^(?:\d+)(?:\.\d{1,2})?$/;

    const weight_fields = {
        "Length in Meter": "lengthin_meter",
        "Width in Meter": "widthin_meter",
        "Height in Meter": "heightin_meter",
    };

    for (const [label, fieldname] of Object.entries(weight_fields)) {
        let value = frm.doc[fieldname];

        if (value) {
            value = value.toString().trim();

            if (!weightPattern.test(value)) {
                
                const num = parseFloat(value);

                if (!isNaN(num)) {
                    const fixedValue = num.toFixed(2);
                    frm.set_value(fieldname, fixedValue);

                    frappe.msgprint(
                        __(`${label} was adjusted to ${fixedValue} (max 2 decimal places allowed).`)
                    );
                } else {
                    frappe.throw(
                        __(`Invalid ${label}: ${value}. Please enter a valid number (e.g. 1, 1.1, 1.23).`)
                    );
                    frm.set_value(fieldname, "");
                }
            }
        }
    }
}

function validate_email (frm) {
  const emailPattern = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  
  const email_fields = {
      "Email Address" : "email_address",
      "Office Email Address" : "office_email_address"
  };
  for (const [label, fieldname] of Object.entries(email_fields)) {
	  const value = frm.doc[fieldname];
    if (value && !emailPattern.test(value)) {
		  frappe.throw(__('Invalid email address. Please provide a valid email.'));
			frm.set_value(fieldname, "");
		}
	}
}


function render_html_fields(frm){
    var htmlTermElement = frm.get_field("html_term");
    if (htmlTermElement) {
        var isNewForm = frm.is_new(); //form is new so default it will unchecked otherwise checked
        htmlTermElement.html(`
            <p>
                <input type="checkbox" id="terms-checkbox" style="margin-right: 10px;" ${isNewForm ? '' : 'checked'}>
                I hereby confirm that the above information is true and correct to the best of my knowledge.
            </p>
        `);
        document.getElementById("terms-checkbox").addEventListener("change", function (event) {
        // Validate mandatory fields before allowing checkbox to be checked
        let meta = frappe.get_meta(frm.doc.doctype);
        let missingFields = [];
        var allFieldsValid = true;

        meta.fields.forEach((value) => {
            if (!["Section Break", "Column Break"].includes(value.fieldtype)) {
            // Check if the field is required, visible, and empty
            if (value.reqd && value.hidden == 0 && !frm.doc[value.fieldname]) {
                allFieldsValid = false;
                missingFields.push(value.label);
            }

            }
        });

        // If all fields are valid, allow checkbox to be checked, otherwise show a message
        if (!allFieldsValid) {
            event.preventDefault();
            frappe.msgprint({
            title: __('Missing Fields'),
            message: __('Please fill in the following mandatory fields:') + '<br><br>' + missingFields.join('<br>'),
            indicator: 'red'
            });
            this.checked = false;
            frm.termsChecked = false;
        } else {
            frm.termsChecked = this.checked;
        }
        });
    }

}

let render_preview_popup = function (frm) {
  let d = new frappe.ui.Dialog({
    title: "Preview",
    fields: [
      {
        fieldname: "preview_html",
        fieldtype: "HTML",
        options: render_owner_details(frm), // main preview HTML
      },
    ],
    size: "extra-large",
    primary_action_label: __('Submit'),
		primary_action() {

        // frm.call({
        //   doc: frm.doc,
        //   method: "save_road_cutting_application",
        //   callback: function(r) {
        //     if (r.message) {
        //       let dialog = frappe.msgprint({
        //         title: __('Application Submitted'),
        //         message: __("Your application has been successfully submitted."),
        //         primary_action: {
        //           'label': 'Ok',
        //           action() {
        //             // Redirect to the route after clicking 'Ok'
        //             window.location.href = "/app/road-cutting";
        //             dialog.hide(); // Hide the dialog after the user clicks 'Ok'
        //           }
        //         }
        //       });            
        //     }
        //   }
        // })
   
        // Save the document first, ensuring all data is filled and valid
        frm.save()
            .then(function () {

                let is_payment_pending = (frm.doc.workflow_state === "Payment Pending" && frm.doc.ulb != 1);

                let title = "";
                let message = "";

                if (frm.is_new()) {

                    title = __('Application Submitted');
                    message = __("Your application <b style='color: var(--primary-color); text-decoration: underline;'>{0}</b> has been successfully submitted.", [frm.doc.name]);
                }

                else if (is_payment_pending) {

                    title = __('Application Updated');
                    message = __("Your application <b style='color: var(--primary-color); text-decoration: underline;'>{0}</b> has been successfully updated.", [frm.doc.name]);
                }

                else {

                    title = __('Application Submitted');
                    message = __("Your application <b style='color: var(--primary-color); text-decoration: underline;'>{0}</b> has been successfully submitted.", [frm.doc.name]);
                }

    let dialog = frappe.msgprint({
        title: title,
        message: message,
        primary_action: {
            label: 'Ok',
            action() {
                window.location.href = "/app/road-cutting";
                dialog.hide();
            }
        }
    });

})
        .catch(function () {
            frappe.msgprint(__('Error saving document. Please try again.'));
        });
      },

      secondary_action_label: __("Close"),
					secondary_action: function() {
						d.hide();
					}
				
  });
  

  if (!d) return;

// Condition to show button
let show_button = false;

// 1. New form → show
if (frm.is_new()) {
    show_button = true;
}

// 2. Existing form
else {
    if (frm.doc.workflow_state === "Payment Pending") {
        // Show only when ulb is 0 / empty
        if (!frm.doc.ulb) {
            show_button = true;
        }
    }
}

// Apply result
if (show_button) {
    d.get_primary_btn().show();
} else {
    d.set_primary_action('', null);
    d.get_primary_btn().hide();
}

  d.$wrapper.find(".modal-title").css({
    display: "block",
    width: "100%",
    "text-align": "center",
    color: "#0d6efd",
    "font-weight": "600",
  });


  d.$wrapper.find(".modal-footer").css({
    display: "flex",
    "justify-content": "center",
    "align-items": "center",
  });

  d.$wrapper.modal({
    backdrop: "static",
    keyboard: false,
  });

  d.show();
};

// Main HTML Layout for Preview
let render_owner_details = (frm) => {
  let pubilc_sector_fields = "";
  let private_sector_fields = "";
  let citizen_extra_fields = "";

  if (frm.doc.requesting_authority === "Citizen") {
    citizen_extra_fields += render_details_block("Alternate Mobile Number", frm.doc.alternate_mobile_no);
    citizen_extra_fields += render_details_block("Email Address", frm.doc.email_address);
  }
  else if(frm.doc.requesting_authority === "Public Sector"){
    pubilc_sector_fields += `
    <h5 class="fw-semibold mb-2">Department Details</h5>
    <div class="row mb-3">
        ${render_details_block("Organisation Name", frm.doc.organisation_name)}
        ${render_details_block("Department Name", frm.doc.department_name)}
        ${render_details_block("Contact Person", frm.doc.contact_person)}
        ${render_details_block("Office Contact No.", frm.doc.office_conatct_no)}
        ${render_details_block("Email Address", frm.doc.office_email_address)}
        ${render_details_block("Address", frm.doc.applicant_address)}
        ${render_details_block("Landmark", frm.doc.applicant_landmark)}
        ${render_details_block("Pin Code",frm.doc.office_pin_code)}
    </div>
    <hr/>
  `;

  }
  else if(frm.doc.requesting_authority === "Private Sector"){
    private_sector_fields += `
    <h5 class="fw-semibold mb-2">Company Details</h5>
    <div class="row mb-3">
        ${render_details_block("Company Name", frm.doc.company_name)}
        ${render_details_block("GST Number", frm.doc.gst_number)}
        ${render_details_block("Contact Person", frm.doc.company_conatct_person)}
        ${render_details_block("Office Contact No.", frm.doc.office_conatct_no)}
        ${render_details_block("Email Address", frm.doc.office_email_address)}
        ${render_details_block("Address", frm.doc.applicant_address)}
        ${render_details_block("Landmark", frm.doc.applicant_landmark)}
        ${render_details_block("Pin Code",frm.doc.office_pin_code)}

    </div>
    <hr/>
  `;
  }

  let road_cutting_by = "";

    if (frm.doc.citizen) {
    road_cutting_by = frm.doc.ulb ? "Citizen / ULB" : "Citizen";
    } 
    else if (frm.doc.organisation) {
    road_cutting_by = frm.doc.ulb ? "Organisation / ULB" : "Organisation";
    }
    else if (frm.doc.company_check) {
    road_cutting_by = frm.doc.ulb ? "Company / ULB" : "Company";
    }
    else if(frm.doc.ulb) {
        road_cutting_by = frm.doc.ulb ? "ULB" : "ULB";
    }

  return `
  <div class="preview-container" style="font-size:14px; line-height:1.6;">
    <!-- Header -->
    <div class="row mb-3">
      ${render_details_block("City/ULB", [frm.doc.select_ulbcity,frm.doc.ulb_name].filter(Boolean).join(" "))}
      ${render_details_block("Requesting Authority", frm.doc.requesting_authority)}
    </div>

    <hr/>

    <!-- Applicant Details -->
    <h5 class="fw-semibold mb-2">Applicant Details</h5>
    <div class="row mb-3">
      ${render_details_block(
        "Name",
        [frm.doc.first_name, frm.doc.middle_name, frm.doc.last_name].filter(Boolean).join(" ")
      )}
      ${render_details_block("Mobile Number", frm.doc.mobile_number)}
      ${citizen_extra_fields}
    </div>
    <div class="row mb-3">
      ${render_details_block("Address", frm.doc.address)}
      ${render_details_block("Landmark", frm.doc.landmark)}
      ${render_details_block("Pin Code", frm.doc.pin_code)}
    </div>

    <hr/>
       ${pubilc_sector_fields}
       ${private_sector_fields}
    
    <!-- Road Description -->
    <h5 class="fw-semibold mb-2">Description of Road</h5>
    <div class="row mb-3">
      ${render_details_block("Road Type", frm.doc.road_type)}
      ${render_details_block("Road/Lane Name", frm.doc.road_name)}
      ${render_details_block("Grade", frm.doc.grade)}
      ${render_details_block("From House No./Location", frm.doc.from_house_nolocation)}
    </div>
    <div class="row mb-3">
      ${render_details_block("To House No./Location", frm.doc.to_house_nolocation)}
      ${render_details_block("Length (in Meter)", frm.doc.lengthin_meter)}
      ${render_details_block("Width (in Meter)", frm.doc.widthin_meter)}
      ${render_details_block("Depth (in Meter)", frm.doc.heightin_meter)}
    </div>
    <div class="row mb-3">
      ${render_ward_child_table(frm)}
      ${render_details_block("Zone", frm.doc.zone)}
      ${render_details_block("Purpose of Road Cutting", frm.doc.purpose_of_road_cutting)}
      ${
          frm.doc.purpose_of_road_cutting === "Other"
          ? render_details_block("Specify", frm.doc.specify)
          : ""
      }
    </div>
    <hr/>
    ${render_details_full("Description of Work", frm.doc.description_of_work)}

    <hr/>

    <!-- Road Cutting Responsibility -->
        ${render_details_full("Road Cutting to Be Done By", road_cutting_by)}
    <hr/>

    <!-- Attachments -->
    <h5 class="fw-semibold mb-2">Attachments</h5>
    <div class="row mb-2">
    ${render_attachments_child(frm)}
    </div>
  </div>`;
};

// Utility for showing a label + value (quarter width)
let render_details_block = (label, value) => {
  return `<div class="col-md-3 mb-2">
    <span class="text-muted">${label} :</span> 
    <strong>${value || ""}</strong>
  </div>`;
};

// Utility for full-width fields (like Description of Work)
let render_details_full = (label, value) => {
  return `<div class="col-12 mb-2">
    <span class="text-muted">${label} :</span> 
    <strong>${value || ""}</strong>
  </div>`;
};

 // Utility for attachments
    let render_attachment = (label, file_url) => {
    return `
      <div class="col-12 mb-2 d-flex justify-content-between align-items-center">
        <span class="text-muted">${label} :</span>
        <span class="fw-semibold">
          <a href="${file_url}" target="_blank" style="color:#0d6efd;">
            ${file_url.split("/").pop()}
          </a>
        </span>
      </div>`;
  };



    /// Render attachments dynamically from child table
let render_attachments_child = (frm) => {

    const document_attachment = frm.doc.document_attachment || [];
		const bank_guarantee = frm.doc.bank_guarantee || [];
		const final_inspection_attachments = frm.doc.final_inspection_attachments || [];

		const all_attachments = [
			...document_attachment,
			...bank_guarantee,
			...final_inspection_attachments
		];

		if (!all_attachments.length) {
			return `
				<div class="col-12">
					<p class="text-muted">No attachments available.</p>
				</div>
			`;
		}
		const html = all_attachments
			.map(row => {
				const file_url = row.attachment || row.attachment_action;
				if (!file_url) return "";

				return render_attachment(
					row.document_name || row.attachment_type,
					file_url
				);
			})
			.join("");

		return html || `
			<div class="col-12">
				<p class="text-muted">No valid attachments available.</p>
			</div>
		`;
};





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
// Utility for rendering ward details from child table
let render_ward_child_table = (frm) => {
  if (!frm.doc.ward || frm.doc.ward.length === 0) {
    return `<div class="col-md-3 mb-2"><span class="text-muted">Ward :</span> <strong>-</strong></div>`;
  }

  // Collect all ward numbers from the child table
  let ward_numbers = frm.doc.ward
    .map(row => row.ward)
    .filter(Boolean)
    .join(", ");

  return `<div class="col-md-3 mb-2">
    <span class="text-muted">Ward :</span> 
    <strong>${ward_numbers}</strong>
  </div>`;
};


//  // Utility for rendering ward details dynamically (like purpose_of_road_cutting)
//     let render_ward_field = (frm) => {
//     // 🧍 Citizen case → single ward field
//     if (frm.doc.requesting_authority === "Citizen") {
//         return render_details_block("Ward", frm.doc.ward_citizen);
//     }

//     // Public or Private Sector → from child table
//     if (
//         (frm.doc.requesting_authority === "Public Sector" ||
//         frm.doc.requesting_authority === "Private Sector") &&
//         frm.doc.ward &&
//         frm.doc.ward.length > 0
//     ) {
//         let ward_numbers = frm.doc.ward
//         .map((row) => row.ward)
//         .filter(Boolean)
//         .join(", ");

//         return render_details_block("Ward", ward_numbers);
//     }

//     return "";
//     };


// Control Ward Child Table Rows based on Requesting Authority
function control_ward_for_citizen(frm) {
    if (frm.doc.requesting_authority === "Citizen") {

        // Prevent adding new rows if at least one exists
        if (frm.doc.ward.length >= 1) {
            frm.set_df_property('ward', 'cannot_add_rows', true);
        } else {
            frm.set_df_property('ward', 'cannot_add_rows', false);
        }

    } else {
        // For other authorities → allow multiple rows
        frm.set_df_property('ward', 'cannot_add_rows', false);
    }
}

frappe.ui.form.on("Road Cutting Ward", {
    ward_add: function (frm) {
        control_ward_for_citizen(frm);
    },

    async ward(frm, cdt, cdn) {
		let row = locals[cdt][cdn];

		// Fetch zone for ward
		if (row.ward) {
        
      
			let res = await frappe.db.get_value(
				"ULB Ward Zone Mapping",
				{ ulb_city_code: frm.doc.select_ulbcity, ward: row.ward },
				"zone"
			);
			if (res.message && res.message.zone) {
				frappe.model.set_value(cdt, cdn, "zone", res.message.zone);
			}
		}
		
	},
    // property_water_connection_details_remove: function (frm) {
    //     frm.trigger("water_connection_update");
    // }
});