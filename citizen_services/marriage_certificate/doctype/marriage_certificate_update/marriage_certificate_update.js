// Copyright (c) 2025, SRIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Marriage Certificate Update", {
	refresh(frm) {
        frm.set_query("marriage_registration_id", function() {
            return {
                filters: {
                    workflow_state: "Completed"
                }
            };
        });
        frm.disable_save()
        const save_draft = frm.add_custom_button("Save Draft", async function() {
            await frm.call({
                doc: frm.doc,
                method: "application_save_draft",
                args: {
                    docname: frm.doc.marriage_registration_id,
                },
                callback: async function(r) {
                    if(r.message) {
                        frm.trigger("marriage_registration_id");
                        frappe.msgprint("Draft Saved!!!!")
                    }
                }
            })
        }).css({
            "background-color": "#28a745",
            "color": "white",
            "border-radius": "6px",
            "padding": "10px 18px",
            "font-weight": "600",
            "font-size": "14px",
            "border": "none",
        });
        const preview_btn = frm.add_custom_button("Preview", function () {

            const params = new URLSearchParams({
                docname: frm.doc.marriage_registration_id,
                is_preview: 1,
                update_data: JSON.stringify(frm.doc),
                old_files: JSON.stringify(
                    [frm.doc.bride_photo, frm.doc.groom_photo].filter(Boolean)
                )
            });

            const url =
                `/api/method/citizen_services.marriage_certificate.doctype.marriage_certificate_update.marriage_certificate_update.preview_download_marriage_certificate?${params.toString()}`;

            window.open(url, "_blank");

        }).css({
            "background-color": "#007bff",
            "color": "white",
            "border-radius": "6px",
            "padding": "10px 18px",
            "font-weight": "600",
            "font-size": "14px",
            "border": "none",
            "margin-right": "8px"
        });

        const generate_btn = frm.add_custom_button("Generate Certificate", async function () {

            try {

                const save = await frm.call({
                    doc: frm.doc,
                    method: "application_save_draft",
                    args: {
                        docname: frm.doc.marriage_registration_id
                    }
                });

                if (!save.message) {
                    frappe.throw("Draft save failed");
                }

                frm.trigger("marriage_registration_id");
                frappe.msgprint("Draft Saved");

                const preview = await frappe.call({
                    method: "citizen_services.marriage_certificate.doctype.marriage_certificate_update.marriage_certificate_update.preview_download_marriage_certificate",
                    args: {
                        docname: frm.doc.marriage_registration_id,
                        update_data: frm.doc,
                        old_files: JSON.stringify([frm.doc.bride_photo, frm.doc.groom_photo])
                    },
                    freeze: true,
                    freeze_message: __("Preparing your certificate...")
                });

                const esign = await frappe.call({
                    method: "citizen_services.marriage_certificate.doctype.marriage_certificate_update.marriage_certificate_update.e_sign",
                    args: {
                        docname: frm.doc.marriage_registration_id
                    }
                });

                if (!esign.message) {
                    frappe.throw("E-Sign initiation failed");
                }

                const res = await enp_integration.emudra.emudra_status_check(
                    esign.message[1],
                    esign.message[0]
                );

                if (res.status === "Completed") {

                    await frappe.call({
                        method: "citizen_services.marriage_certificate.doctype.marriage_certificate_update.marriage_certificate_update.e_signed_file",
                        args: {
                            docname: esign.message[1],
                            e_signed_file_url: res.file_url
                        }
                    });

                    frm.refresh();

                    frappe.confirm(
                        __('Certificate generated successfully with E-Sign. View it?'),
                        () => window.open(res.file_url, "_blank")
                    );

                    frappe.set_route("/app/marriage-certificates");

                }

            } catch (err) {

                console.error(err);
                frappe.msgprint("Certificate generation failed.");

            }
            
        }).css({
            "background-color": "#28a745",
            "color": "white",
            "border-radius": "6px",
            "padding": "10px 18px",
            "font-weight": "600"
        });
	},
    async marriage_registration_id(frm) {
        if (frm.doc.marriage_registration_id) {
            frm.call({
                method: "set_old_data",
                doc: frm.doc,
                callback: function(r) {
                    frm.refresh_fields();
                }
            });
        }
    }
});

    
