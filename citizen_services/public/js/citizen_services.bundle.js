frappe.provide('citizen_services');

citizen_services.save_and_call = function (frm, method, args = {}) {
	return frm.save().then(function () {
		return frm.call({
			method: method,
			doc: frm.doc,
			args: args
		});
	});
}

citizen_services.download_pdf = function(doc, marriage_id, lang, auditorium, movie) { // name and marriage id
	if(!lang){
		lang = null
	}

	frappe.dom.freeze(__("Generating PDF, please wait..."));

	let url_path = "/api/method/citizen_services.marriage_certificate.doctype.marriage_certificate_cash_desk.marriage_certificate_cash_desk.download_cash_desk_files"

	if (auditorium) {
		url_path = "/api/method/citizen_services.auditorium.doctype.auditorium_cash_desk.auditorium_cash_desk.download_cash_desk_files"
	}

	if(movie) {
		url_path = "/api/method/citizen_services.movie_shooting.doctype.movie_shooting_cash_desk.movie_shooting_cash_desk.download_cash_desk_files"
	}

	const url = frappe.urllib.get_full_url(url_path);
	fetch(url, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			'X-Frappe-CSRF-Token': frappe.csrf_token
		},
		body: JSON.stringify({
			doc_name: doc,
			marriage_id: marriage_id,
			language: lang
		})
	})
		.then(response => response.blob())
		.then(blob => {
			const file_name = `${marriage_id}.pdf`;
			const link = document.createElement('a');
			link.href = window.URL.createObjectURL(blob);
			link.download = file_name;
			link.click();
		})
		.catch(error => {
			console.error("Error generating PDF:", error);
		})
		.finally(() => {
			// Remove the freeze message
			frappe.dom.unfreeze();
		});
}

citizen_services.show_confirmation_dialog = function (title, message, action_label, callback) {
	let dialog = new frappe.ui.Dialog({
		title: __(title),
		static: true,
		fields: [{
			fieldtype: 'HTML',
			options: __(message)
		}],
		primary_action_label: __(action_label),
		primary_action: function () {
			callback();
			dialog.hide();
		},
		secondary_action_label: __("Close"),
		secondary_action: function () {
			dialog.hide();
		}
	});
	dialog.show();
}


////////////////////////////////
////////////////////////////////
//// Samagra Integration ///////
////////////////////////////////
////////////////////////////////

citizen_services.open_samagra_dialog = function (frm, generic_function_name, samagra_id) {
	let samagra_details = {};
	const dialog = new frappe.ui.Dialog({
		title: __('Enter Samagra ID and OTP'),
		static: true,
		fields: [
			{
				label: __('Samagra ID'),
				fieldname: 'samagra_id',
				fieldtype: 'Data',
				reqd: 1,
				default: samagra_id || "",
				onchange: function () {
					dialog.fields_dict.msgbtn.$wrapper.empty();
				}
			},
			{
				fieldname: 'msgbtn',
				fieldtype: 'HTML'
			},
			{
				label: __('OTP'),
				fieldname: 'otp',
				fieldtype: 'Data',
				hidden: 1
			},
			{
				fieldname: 'error_message',
				fieldtype: 'HTML',
				options: '',
				hidden: 1
			}
		],
		primary_action_label: __('Submit'),
		primary_action: async function (values) {
			dialog.set_message(__('Sending OTP....'));
			if (!dialog.fields_dict.otp.df.hidden) {
				await verifyOtp(
					frm,
					values.otp,
					samagra_details,
					dialog,
					generic_function_name,
				);
			} else {
				samagra_details = await fetch_samagra_details(frm, values.samagra_id, dialog);
			}
			dialog.clear_message();
		},
		secondary_action_label: __("Discard"),
		secondary_action: function () {
			dialog.hide();
		},
	});
	if (samagra_id) {
		dialog.set_value('samagra_id', samagra_id);
		// give a slight delay so UI initializes before running
		setTimeout(() => {
			dialog.primary_action(dialog.get_values());
		}, 300);
	}
	dialog.show();
}

async function fetch_samagra_details(frm, samagra_id, dialog) {
	return new Promise((resolve, reject) => {
		frappe.call({
			method: 'enp_integration.samagra.get_details',
			args: {
				samagra_no: samagra_id,
				internal: true
			},
			callback: function (r) {
				if (r.message.status !== 500) {
					dialog.fields_dict.msgbtn.$wrapper.empty();
					dialog.fields_dict.otp.df.hidden = 0;
					dialog.fields_dict.otp.df.reqd = 1;
					dialog.fields_dict.samagra_id.df.read_only = 1;
					dialog.fields_dict.otp.refresh();
					dialog.fields_dict.samagra_id.refresh();
					dialog.fields_dict.error_message.$wrapper.empty();
					dialog.fields_dict.error_message.df.hidden = 1;
					dialog.fields_dict.error_message.refresh();
					resolve(r.message);
				} else {
					dialog.fields_dict.msgbtn.$wrapper.empty();
					dialog.fields_dict.msgbtn.$wrapper.html(`<div class="alert alert-danger" role="alert">${r.message.msg}</div>`);
					dialog.fields_dict.otp.df.hidden = 1;
					dialog.fields_dict.otp.refresh();
					dialog.fields_dict.samagra_id.refresh();
					resolve(null);
				}
			}
		});
	});
}


async function verifyOtp(
	frm,
	otp,
	samagra_details,
	dialog,
	generic_function_name,
) {
	frappe.call({
		method: 'enp_integration.controllers.otp.validate_otp',
		args: {
			purpose: "Samagra",
			otp: otp,
			mobile: samagra_details ? samagra_details.mobileNumber : null
		},
		callback: function (r) {
			if (r.message) {
				generic_function_name(frm, samagra_details);
				dialog.hide();
			} else {
				dialog.fields_dict.error_message.$wrapper.html(`<div class="alert alert-danger" role="alert">Invalid OTP, please try again.</div>`);
				dialog.fields_dict.error_message.df.hidden = 0;
				dialog.fields_dict.error_message.refresh();
			}
		}
	});
}


function groomDetailsMapping(frm, samagra_details){
	let saluation = getSalutation(samagra_details)

	let fatherDetails = splitName(samagra_details.fatherName)
	let motherDetials = splitName(samagra_details.motherName)

	const groom_state =
    samagra_details.SamagraTypeDescription === "NonResident"
        ? (samagra_details.stateName?.trim() || "Madhya Pradesh")
        : "Madhya Pradesh";


	const fields_mapping = {
		"groom_salutation": saluation,
		"groom_first_name": samagra_details.firstName,
		"groom_middle_name": samagra_details.MiddleName,
		"groom_last_name": samagra_details.lastName,
		// "groom_marital_status": samagra_details.maritalStatus,
		"groom_dob": convertToFrappeDate(samagra_details.DOB),
		"groom_nationality": "Indian",
		"groom_mobile_no": samagra_details.mobileNumber,
		"groom_email_id": samagra_details.emailAddress,
		"groom_father_salutation": "Mr.",
		"groom_father_first_name": fatherDetails.firstName,
		"groom_father_middle_name": fatherDetails.middleName,
		"groom_father_last_name": fatherDetails.lastName,
		"groom_mother_salutation": "Mrs.",
		"groom_mother_first_name": motherDetials.firstName,
		"groom_mother_middle_name": motherDetials.middleName,
		"groom_mother_last_name": motherDetials.lastName,
		"groom_address": samagra_details.homeAddress,
		"groom_landmark": samagra_details.landmark,
		"groom_city": samagra_details.LocalBody,
		"groom_district": samagra_details.district,
		"groom_state": groom_state,
		"groom_pincode": samagra_details.pincode,
		"groom_is_verified": 1
	}
	Object.entries(fields_mapping).forEach(([field, value]) => {
		frm.set_value(field, value);
	});
	Object.keys(fields_mapping).forEach(field => {
	    if (frm.doc[field]) {
	        frm.set_df_property(field, "read_only", 1);
	    }
	});
}

function brideDetailsMapping(frm, samagra_details) {

	let saluation = getSalutation(samagra_details)

	let fatherDetails = splitName(samagra_details.fatherName)
	let motherDetials = splitName(samagra_details.motherName)

	const bride_state =
    samagra_details.SamagraTypeDescription === "NonResident"
        ? (samagra_details.stateName?.trim() || "Madhya Pradesh")
        : "Madhya Pradesh";

	const fields_mapping = {
		"bride_salutation": saluation,
		"bride_first_name": samagra_details.firstName,
		"bride_middle_name": samagra_details.MiddleName,
		"bride_last_name": samagra_details.lastName,
		// "bride_marital_status": samagra_details.maritalStatus,
		"bride_dob": convertToFrappeDate(samagra_details.DOB),
		"bride_nationality": "Indian",
		"bride_mobile_no": samagra_details.mobileNumber,
		"bride_email_id": samagra_details.emailAddress,
		"bride_father_salutation": "Mr.",
		"bride_father_first_name": fatherDetails.firstName,
		"bride_father_middle_name": fatherDetails.middleName,
		"bride_father_last_name": fatherDetails.lastName,
		"bride_mother_salutation": "Mrs.",
		"bride_mother_first_name": motherDetials.firstName,
		"bride_mother_middle_name": motherDetials.middleName,
		"bride_mother_last_name": motherDetials.lastName,
		"bride_address": samagra_details.homeAddress,
		"bride_landmark": samagra_details.landmark,
		"bride_city": samagra_details.LocalBody,
		"bride_district": samagra_details.district,
		"bride_state": bride_state,
		"bride_pincode": samagra_details.pincode,
		"bride_is_verified": 1
	}

	Object.entries(fields_mapping).forEach(([field, value]) => {
		frm.set_value(field, value);
	});
	Object.keys(fields_mapping).forEach(field => {
	    if (frm.doc[field]) {
	        frm.set_df_property(field, "read_only", 1);
	    }
	});
}


////////////////////////////////
////////////////////////////////
//////////// End ///////////////
////////////////////////////////
////////////////////////////////


function getSalutation(details) {
    const gender = (details.gender || details.Gender || "").toLowerCase();
    const maritalStatus = (details.maritalStatus || "").toLowerCase();

    if (gender === "m" || gender === "male") {
        return "Mr.";
    }

    if (gender === "f" || gender === "female") {
        if (maritalStatus === "unmarried") {
            return "Ms.";
        } else if (maritalStatus === "married") {
            return "Mrs.";
        } else {
            return "Ms.";
        }
    }
    return "";
}

function splitName(fullName) {
    const parts = fullName.trim().split(/\s+/);
    const len = parts.length;

    if (len === 1) {
        return {
            firstName: parts[0],
            middleName: "",
            lastName: ""
        };
    } else if (len === 2) {
        return {
            firstName: parts[0],
            middleName: "",
            lastName: parts[1]
        };
    } else if (len === 3) {
        return {
            firstName: parts[0],
            middleName: parts[1],
            lastName: parts[2]
        };
    } else {
        return {
            firstName: parts.slice(0, len - 2).join(" "),
            middleName: parts[len - 2],
            lastName: parts[len - 1]
        };
    }
}

function convertToFrappeDate(dateStr) {
    const [day, month, year] = dateStr.split('/');
	formatted_date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
    return formatted_date;
}





// citizen_services.save_certificate_details = (document_name, doctype) => {

//     return new Promise((resolve) => {
//         frappe.call({
//         method: "tree_cutting_utils.utils.download_custom_format",
//         args: { document_name, doctype },
//         }).then(r => {
//             frappe.show_alert(__("Certificate Generated"))              
            
//             resolve(r.message)
//         });
//     });
// }

// citizen_services.get_and_save_certificate = (frm, download=true) => {
//     return new Promise((resolve, reject) => {
//         if (frm.doc.is_digitally_signed !== 1) {
//             if(frm.doc.certificate_url){
//                 if(download) {
//                     window.open(frm.doc.certificate_url, '_blank');
//                 }
//                 resolve(frm.doc.certificate_url)
//             } else {
//                 citizen_services.save_certificate_details(frm).then((certificate_url)=> {
//                         if (!certificate_url) {
//                             reject("Certificate URL not returned after save.");
//                             return;
//                         }

//                         frm.doc.certificate_url = certificate_url;

//                         if(download) {
//                             window.open(certificate_url, '_blank');
//                         }
//                         resolve(certificate_url)
//                     })
//                     .catch((err) => {
//                         console.error("Certificate save failed:", err);
//                         reject(err);
//                     });
//             }
//         } else if (frm.doc.is_digitally_signed === 1) {
//             if (frm.doc.esigned_cerificate_url) {
//                 if (download) {
//                     window.open(frm.doc.esigned_cerificate_url, '_blank');
//                 }
//                 resolve(frm.doc.esigned_cerificate_url);
//             } else {
//                 reject("eSigned certificate URL not found.");
//             }
//         }
//     });
// };

// citizen_services.sign_certificate_via_emudra = (docname, doctype, ulb) => {
// 	console.log('docname==================',docname,doctype)
    
//     return new Promise((resolve) => {
//         frappe.call({
//             method: 'tree_cutting_utils.utils.sign_document_digitally',
//             args: {docname, doctype, ulb},
//             callback: (r) => {
                
//                 if (r.message) {
//                     enp_integration.emudra.emudra_status_check(r.message[1], r.message[0])
//                     .then((res) => {
                        
//                         if (res.status == "Completed") {
//                                 frappe.call({
//                                 method: 'tree_cutting_utils.utils.update_digital_sign',
//                                 args: {
//                                     docname: r.message[1], doctype, ulb,
//                                     e_sign_url : res.file_url,
//                                 }
//                             }).then((r) => {
//                                 frappe.show_alert(__("Certificate E-signed Sucessfully"))
//                                 resolve(r.message)
//                             })
//                         }
//                     })
//                 }
//             }
//         });
//     });
// }

