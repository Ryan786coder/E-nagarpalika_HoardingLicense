// Copyright (c) 2025, SRIT and contributors
// For license information, please see license.txt

 frappe.ui.form.on("Hoarding Cash Desk", {
 	refresh(frm) {
        frm.disable_save();
        frm.set_df_property('owners_details', "cannot_add_rows", true);
        frm.set_df_property('owners_details', "cannot_delete_rows", true);

        if (!frm.is_new()) {
            frm.set_df_property("remarks", "read_only", 1)
            frm.set_df_property("cash", "read_only", 1)
            frm.set_df_property("cheque", "read_only", 1)
            frm.set_df_property("pos", "read_only", 1)
            frm.set_df_property("upi", "read_only", 1)
            frm.set_df_property("pay_button", "hidden", 1)  
        }
		if (frm.doc.application_id && frm.is_new()) {
			search_hoarding_application(frm);
		}
       
        frm.fields_dict.upload_document_view.$input.addClass('btn-primary');
        frm.fields_dict.upload_document_view.$wrapper
        .css('width', '100%');
          
        frm.fields_dict.upload_document_view.$input.css({
            'margin-top': '24px',
            'width': '70px',
            'height': '26px',
            'float': 'left',
        });

        frm.fields_dict.attach_one_view.$input.addClass('btn-primary');
        frm.fields_dict.attach_one_view.$wrapper
        .css('width', '100%');
          
        frm.fields_dict.attach_one_view.$input.css({
            'margin-top': '5px',
            'width': '70px',
            'height': '26px',
        });


        frm.fields_dict.attach_two_view.$input.addClass('btn-primary');
        frm.fields_dict.attach_two_view.$wrapper
        .css('width', '100%');
          
        frm.fields_dict.attach_two_view.$input.css({
             'margin-top': '5px',
            'width': '70px',
            'height': '26px',
        });

        frm.fields_dict.attach_three_view.$input.addClass('btn-primary');
        frm.fields_dict.attach_three_view.$wrapper
        .css('width', '100%');
          
        frm.fields_dict.attach_three_view.$input.css({
             'margin-top': '5px',
            'width': '70px',
            'height': '26px',
        });

        frm.fields_dict.attach_four_view.$input.addClass('btn-primary');
        frm.fields_dict.attach_four_view.$wrapper
        .css('width', '100%');
          
        frm.fields_dict.attach_four_view.$input.css({
             'margin-top': '5px',
            'width': '70px',
            'height': '26px',
        });

        frm.fields_dict.attach_five_view.$input.addClass('btn-primary');
        frm.fields_dict.attach_five_view.$wrapper
        .css('width', '100%');
          
        frm.fields_dict.attach_five_view.$input.css({
             'margin-top': '5px',
            'width': '70px',
            'height': '26px',
        });

        frm.fields_dict.attach_six_view.$input.addClass('btn-primary');
        frm.fields_dict.attach_six_view.$wrapper
        .css('width', '100%');
          
        frm.fields_dict.attach_six_view.$input.css({
             'margin-top': '5px',
            'width': '70px',
            'height': '26px',
        });

        frm.fields_dict.pay_button.$input.addClass('btn-primary');
        frm.fields_dict.pay_button.$wrapper
        .css('width', '100%')
          
        frm.fields_dict.pay_button.$input.css({
            'margin-top': '25px',
            'width': '120px',
            'height': '35.38px',
        });

        frm.set_df_property("table_ukni", "cannot_add_rows", true)
        frm.set_df_property("table_ukni", "cannot_delete_rows", true)

        frm.set_df_property("table_lfmt", "cannot_add_rows", true)
        frm.set_df_property("table_lfmt", "cannot_delete_rows", true)

        enp_integration.payment.upi_payment_confirmation(frm);
 	},
    upload_document_view(frm) {
        let file_url = frm.doc.upload_document;
            if (file_url) {
                if (!file_url.startsWith('https')) {
                    file_url = window.location.origin + file_url;
                }

                window.open(file_url, '_blank');
            } else {
                frappe.msgprint(__('No Document uploaded'));
            }
    },
     attach_one_view(frm) {
        let file_url = frm.doc.attach_one;
            if (file_url) {
                if (!file_url.startsWith('https')) {
                    file_url = window.location.origin + file_url;
                }

                window.open(file_url, '_blank');
            } else {
                frappe.msgprint(__('No Document uploaded'));
            }
    },
     attach_two_view(frm) {
        let file_url = frm.doc.attach_two;
            if (file_url) {
                if (!file_url.startsWith('https')) {
                    file_url = window.location.origin + file_url;
                }

                window.open(file_url, '_blank');
            } else {
                frappe.msgprint(__('No Document uploaded'));
            }
    },
     attach_three_view(frm) {
        let file_url = frm.doc.attach_three;
            if (file_url) {
                if (!file_url.startsWith('https')) {
                    file_url = window.location.origin + file_url;
                }

                window.open(file_url, '_blank');
            } else {
                frappe.msgprint(__('No Document uploaded'));
            }
    },
     attach_four_view(frm) {
        let file_url = frm.doc.attach_four;
            if (file_url) {
                if (!file_url.startsWith('https')) {
                    file_url = window.location.origin + file_url;
                }

                window.open(file_url, '_blank');
            } else {
                frappe.msgprint(__('No Document uploaded'));
            }
    },
     attach_five_view(frm) {
        let file_url = frm.doc.attach_five;
            if (file_url) {
                if (!file_url.startsWith('https')) {
                    file_url = window.location.origin + file_url;
                }

                window.open(file_url, '_blank');
            } else {
                frappe.msgprint(__('No Document uploaded'));
            }
    },
     attach_six_view(frm) {
        let file_url = frm.doc.attach_six;
            if (file_url) {
                if (!file_url.startsWith('https')) {
                    file_url = window.location.origin + file_url;
                }

                window.open(file_url, '_blank');
            } else {
                frappe.msgprint(__('No Document uploaded'));
            }
    },
    cash: function(frm) {
        if (frm.doc.cash) {
            frm.set_value('cheque', 0);  
            frm.set_value('pos', 0); 
            frm.set_value('upi', 0);   
        }
    },
    cheque: function(frm) {
        if (frm.doc.cheque) {
            frm.set_value('cash', 0);  
            frm.set_value('pos', 0); 
            frm.set_value('upi', 0);  
        }
    },
    pos: function(frm) {
        if (frm.doc.pos) {
            frm.set_value('cash', 0);  
            frm.set_value('cheque', 0); 
            frm.set_value('upi', 0);  
        }
    },
    upi: function(frm) {
        if (frm.doc.upi) {
            frm.set_value('cash', 0);  
            frm.set_value('pos', 0); 
            frm.set_value('cheque', 0);  
            if(frm.doc.is_non_company==1) {
                enp_integration.payment.upi_popup(frm.doc.mobile_number, frm.doc.total_payable)
            }else{
                enp_integration.payment.upi_popup(frm.doc.owners_details[0].mobile_number, frm.doc.total_payable)
            }
        }
    },
    after_save: frm => {
        if (frm.doc.payment_status == "Completed"){
            frm.trigger("get_payment_confirmation")
        }
    }, 
    pay_button: function(frm) {
        if (!frm.doc.cash && !frm.doc.cheque && !frm.doc.upi && !frm.doc.pos) {
            frappe.msgprint(__('Please select one payment method for pay.'));
            return;
        }

        frappe.confirm(
            __('Are you sure you want to proceed with the payment?'),
            function() {
                frm.save().then((r) => {
                    frappe.call({
                        method: "complete_collection",
                        doc: frm.doc,
                        freeze: true,
                        callback: function(r) {
                            if (r.exc) {
                                frappe.msgprint(_("Payment Collection not completed"));
                            } else {
                                frm.reload_doc(); // because it had been dbset
                                if (frm.doc.payment_status == "Completed") {
                                    let d = frappe.msgprint({
                                        message: __('Your payment has been completed successfully. Thank you for your transaction! Transaction ID : {0}', [frm.doc.name]),
                                        title: __('Success'),
                                        indicator: 'green',
                                        primary_action: {
                                            label: __('OK'),
                                            action: function() {
                                                d.hide();
                                                if (frm.doc.is_non_company == 1) {
                                                    generate_non_signed_certificate(frm);
                                                }
                                                frm.trigger("get_payment_confirmation");
                                            }
                                        }
                                    });
                                }
                            }
                        }
                    });
                }).catch((error) => {
                    // Handle errors during frm.save()
                    frappe.msgprint({
                        title: __("Error"),
                        indicator: "red",
                        message: __("An error occurred while saving the document."),
                    });
                    return false;
                });
            },
            function() {
                frappe.msgprint(__('Payment process cancelled.'));
                return;
            }
        );
    },
     get_payment_confirmation: function(frm) {
        let receipt_dialog = new frappe.ui.Dialog({
            title: __('Payment Successful'),
            static: true,
            fields: [
                {
                    fieldtype: 'HTML',
                    options: `
                         <div class="buttons_cd">
                            <button class="receipt_btn_pay" id="pay-english-lang">${__('Print Receipt In English')}</button>
                            <button class="receipt_btn_pay" id="pay-hindi-lang">${__('Print Receipt In Hindi')}</button>
                            <button class="receipt_btn_pay" id="pay-cancel_btn">${__('Cancel')}</button>
                        </div>
                    `
                }
            ]
        });
    
        // Apply the dialog's CSS dynamically if necessary
        let style = document.createElement('style');
        style.innerHTML = `
             .buttons_cd {
                position: sticky;
                bottom: 0;
                background: white;
                padding: 10px;
                display: flex;
                justify-content: center;
                gap: 10px;
                border-top: 1px solid #ddd;
            }
            .buttons_pay {
                position: sticky;
                bottom: 0;
                background: white;
                padding: 10px;
                display: flex;
                justify-content: center;
                gap: 10px;
                border-top: 1px solid #ddd;
            }
            
            .receipt_btn_pay {
                padding: 10px 20px;
                border: none;
                border-radius: 4px;
                background-color: #007bff; /* Blue color */
                color: white;
                cursor: pointer;
            }
            
            .receipt_btn_pay:hover {
                background-color: #0056b3;
            }
        `;
        document.head.appendChild(style);
    
        receipt_dialog.$wrapper.find('#pay-english-lang').on('click', function () { 
               
                show_hoarding_charges_receipt(frm, lang="en")
                
                receipt_dialog.hide(); 
            
        });
    
        receipt_dialog.$wrapper.find('#pay-hindi-lang').on('click', function () {
               
                show_hoarding_charges_receipt(frm, lang="hi")
                
                receipt_dialog.hide();
            
        });
    
        receipt_dialog.$wrapper.find('#pay-cancel_btn').on('click', function () {
            receipt_dialog.hide()
        });
    
       
        receipt_dialog.show();
    }
 });


let generate_non_signed_certificate = async (frm) => {
    try {
           
            let registration_number = frm.doc.registration_number;
            
            if (!registration_number) {
                frappe.msgprint(__("No related 'Hoarding Non Company License Master' record found."));
                return;
            }

            let url = frappe.urllib.get_full_url(
                "/api/method/citizen_services.hoarding_license.page.hoarding_certificate.hoarding_certificate.download_custom_pdf"
            );
            const response = await fetch(url, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-Frappe-CSRF-Token': frappe.csrf_token
                },
                body: JSON.stringify({
                    document_ids: [registration_number],
                    certificate_type: "Hoarding License Registration",
                    office_copy: true
                })
            });

            if (!response.ok) {
                throw new Error("Network response was not ok: " + response.statusText);
            }

            const blob = await response.blob();
            /*const filename = "Hoarding_Certificates.pdf";
            const link = document.createElement('a');
            link.href = window.URL.createObjectURL(blob);
            link.download = filename;
            link.click();*/  //if auto download required for certficate at the time of payment uncomment these

           
            const reader = new FileReader();
            reader.onloadend = async function () {
                const base64data = reader.result.split(',')[1]; 

                await frappe.call({
                    method: "citizen_services.hoarding_license.page.hoarding_certificate.hoarding_certificate.save_esigned_certificate",
                    args: {
                        docname: registration_number,
                        pdf_base64: base64data,
                        filename: "Hoarding_Certificates.pdf",
                        cashdesk_id: frm.doc.name,
                        receipt_no: frm.doc.collection_id
                    },
                    callback: function(r) {
                        
                    }
                });
            };
            reader.readAsDataURL(blob);

        } catch (error) {
            console.error("Error generating certificates:", error);
            frappe.msgprint(__("An error occurred while generating the certificates. Please try again."));
        } 
} 

let show_hoarding_charges_receipt = (frm, lang, name) => {
    if(!lang){ lang = null }
    let url = frappe.urllib.get_full_url("/api/method/citizen_services.hoarding_license.doctype.hoarding_cash_desk.hoarding_cash_desk.duplicate_receipt_pdf");
	param = { doc: frm.doc, language:lang, office_copy: true,}
	if(name){ param["receipt_name"] = name }
    get_pdf(param, url, "hoarding_payment_receipt")
}

function get_pdf(param, url, filename) {
    fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Frappe-CSRF-Token': frappe.csrf_token
        },
        body: JSON.stringify(param)
    })
        .then(response => {
            if (!response.ok) {
                return response.json().then(data => {
                    throw new Error(data.message || "Data Not Found.");
                });
            }
            return response.blob();
        })
        .then(blob => {
            let file_name = `${filename}.pdf`;
            let link = document.createElement('a');
            link.href = window.URL.createObjectURL(blob);
            link.download = file_name;
            link.click();
        })
        .catch(error => {
            frappe.msgprint({
                message: error.message || "An error occurred while generating the PDF.",
                indicator: "red"
            });
            console.error("Error generating PDF:", error);
        });
}

function search_hoarding_application(frm){
    frappe.call({
        method: "upsert_cash_desk_details",
        doc: frm.doc,
        freeze: true,
        freeze_message: __("Calculating Hoarding Charges..."),
        callback: function(r){
            frm.refresh_fields()
            if (frm.doc.total_payable == 0) {
                frm.set_df_property("pay_button", "hidden", 1);
            }else{
                frm.set_df_property("pay_button", "hidden", 0);
            }
        }
    })
}
