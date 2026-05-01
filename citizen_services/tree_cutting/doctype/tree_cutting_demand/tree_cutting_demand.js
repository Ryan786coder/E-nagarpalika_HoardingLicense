// Copyright (c) 2025, SRIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Tree Cutting Demand", {
	refresh(frm) {
        let attachment_fields = ["demand_atachments"];

        // 🟦 Disable add/delete for both child tables
        attachment_fields.forEach(field_name => {
            frm.set_df_property(field_name, "cannot_add_rows", true);
            frm.set_df_property(field_name, "cannot_delete_rows", true);
        });

        // Fetch default attachment data when form is new
        if (frm.is_new()) {
            frappe.call({
                doc: frm.doc,
                method: "fetch_and_set_attachment_data",
                args: {
                    config_list: [
                        "Demand Attachment"
                    ]
                },
                callback: function (r) {
                    if (!r.exc) {
                        // ✅ Refresh both child tables
                        attachment_fields.forEach(field_name => {
                            frm.refresh_field(field_name);
                        });

                        console.log("✅ Attachments loaded successfully:");
                        console.log("document_attachment:", frm.doc.document_attachment);
                        console.log("attachments_documents:", frm.doc.attachments_documents);
                    } else {
                        console.error("Error loading attachments:", r.exc);
                    }
                }
            });
        }
	},
});

function sync_attachments(frm) {
	frappe.call({
		method: 'citizen_services.tree_cutting.doctype.tree_cutting_demand.tree_cutting_demand.update_file_attachments',
		args: {
			doc: frm.doc
		},
		callback: function (r) {
			if (r.message) {
				frappe.msgprint(r.message);
			} else {
				frappe.msgprint("Failed to sync attachments");
			}
		}
	});
}
