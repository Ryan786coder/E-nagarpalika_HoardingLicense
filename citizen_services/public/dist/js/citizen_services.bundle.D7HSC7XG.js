(() => {
  // ../citizen_services/citizen_services/public/js/citizen_services.bundle.js
  frappe.provide("citizen_services");
  citizen_services.save_and_call = function(frm, method, args = {}) {
    return frm.save().then(function() {
      return frm.call({
        method,
        doc: frm.doc,
        args
      });
    });
  };
  citizen_services.download_pdf = function(doc, marriage_id, lang, auditorium, movie) {
    if (!lang) {
      lang = null;
    }
    frappe.dom.freeze(__("Generating PDF, please wait..."));
    let url_path = "/api/method/citizen_services.marriage_certificate.doctype.marriage_certificate_cash_desk.marriage_certificate_cash_desk.download_cash_desk_files";
    if (auditorium) {
      url_path = "/api/method/citizen_services.auditorium.doctype.auditorium_cash_desk.auditorium_cash_desk.download_cash_desk_files";
    }
    if (movie) {
      url_path = "/api/method/citizen_services.movie_shooting.doctype.movie_shooting_cash_desk.movie_shooting_cash_desk.download_cash_desk_files";
    }
    const url = frappe.urllib.get_full_url(url_path);
    fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Frappe-CSRF-Token": frappe.csrf_token
      },
      body: JSON.stringify({
        doc_name: doc,
        marriage_id,
        language: lang
      })
    }).then((response) => response.blob()).then((blob) => {
      const file_name = `${marriage_id}.pdf`;
      const link = document.createElement("a");
      link.href = window.URL.createObjectURL(blob);
      link.download = file_name;
      link.click();
    }).catch((error) => {
      console.error("Error generating PDF:", error);
    }).finally(() => {
      frappe.dom.unfreeze();
    });
  };
  citizen_services.show_confirmation_dialog = function(title, message, action_label, callback) {
    let dialog = new frappe.ui.Dialog({
      title: __(title),
      static: true,
      fields: [{
        fieldtype: "HTML",
        options: __(message)
      }],
      primary_action_label: __(action_label),
      primary_action: function() {
        callback();
        dialog.hide();
      },
      secondary_action_label: __("Close"),
      secondary_action: function() {
        dialog.hide();
      }
    });
    dialog.show();
  };
  citizen_services.open_samagra_dialog = function(frm, generic_function_name, samagra_id) {
    let samagra_details = {};
    const dialog = new frappe.ui.Dialog({
      title: __("Enter Samagra ID and OTP"),
      static: true,
      fields: [
        {
          label: __("Samagra ID"),
          fieldname: "samagra_id",
          fieldtype: "Data",
          reqd: 1,
          default: samagra_id || "",
          onchange: function() {
            dialog.fields_dict.msgbtn.$wrapper.empty();
          }
        },
        {
          fieldname: "msgbtn",
          fieldtype: "HTML"
        },
        {
          label: __("OTP"),
          fieldname: "otp",
          fieldtype: "Data",
          hidden: 1
        },
        {
          fieldname: "error_message",
          fieldtype: "HTML",
          options: "",
          hidden: 1
        }
      ],
      primary_action_label: __("Submit"),
      primary_action: async function(values) {
        dialog.set_message(__("Sending OTP...."));
        if (!dialog.fields_dict.otp.df.hidden) {
          await verifyOtp(
            frm,
            values.otp,
            samagra_details,
            dialog,
            generic_function_name
          );
        } else {
          samagra_details = await fetch_samagra_details(frm, values.samagra_id, dialog);
        }
        dialog.clear_message();
      },
      secondary_action_label: __("Discard"),
      secondary_action: function() {
        dialog.hide();
      }
    });
    if (samagra_id) {
      dialog.set_value("samagra_id", samagra_id);
      setTimeout(() => {
        dialog.primary_action(dialog.get_values());
      }, 300);
    }
    dialog.show();
  };
  async function fetch_samagra_details(frm, samagra_id, dialog) {
    return new Promise((resolve, reject) => {
      frappe.call({
        method: "enp_integration.samagra.get_details",
        args: {
          samagra_no: samagra_id,
          internal: true
        },
        callback: function(r) {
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
  async function verifyOtp(frm, otp, samagra_details, dialog, generic_function_name) {
    frappe.call({
      method: "enp_integration.controllers.otp.validate_otp",
      args: {
        purpose: "Samagra",
        otp,
        mobile: samagra_details ? samagra_details.mobileNumber : null
      },
      callback: function(r) {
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
})();
//# sourceMappingURL=citizen_services.bundle.D7HSC7XG.js.map
