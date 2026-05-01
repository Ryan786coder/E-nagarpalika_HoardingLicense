// Copyright (c) 2026, SRIT and contributors
// For license information, please see license.txt

frappe.ui.form.on("Tree Cutting Application Correction Tool", {
	refresh (frm) {
        if (!frm.doc.__islocal) {
            frm.fields_dict.document_attachment.grid.update_docfield_property("attachment_type", "read_only", 0);
            // cur_frm.fields_dict.document_attachment.grid.update_docfield_property("mandatory", "read_only", 0);
            // cur_frm.fields_dict.document_attachment.grid.update_docfield_property("attachment_action", "read_only", 0);
            // cur_frm.fields_dict.document_attachment.grid.update_docfield_property("action", "read_only", 0);

            // cur_frm.fields_dict.checklist_respose.grid.update_docfield_property("mandatory", "read_only", 0);
            // cur_frm.fields_dict.checklist_respose.grid.update_docfield_property("action", "read_only", 0);
            
        }
    },
    fetch_data(frm) {
        if (!frm.doc.correction_id) {
            frappe.msgprint(__('Please select Correction ID'));
            return;
        }
        frappe.call({
            method: "get_correction_tool_data",
            doc: frm.doc,
            freeze: true,
            freeze_message: __("Fetching Details..."),
            callback: function (r) {
                console.log("ppppppppp",r)
                // frm.fields_dict.document_attachment.grid.update_docfield_property("attachment_type", "read_only", 0);
                // frm.fields_dict.document_attachment.grid.update_docfield_property("mandatory", "read_only", 0);
                // frm.fields_dict.document_attachment.grid.update_docfield_property("attachment_action", "read_only", 0);
                // frm.fields_dict.document_attachment.grid.update_docfield_property("action", "read_only", 0);


                // frm.fields_dict.checklist_response.grid.update_docfield_property("mandatory", "read_only", 0);
                // frm.fields_dict.checklist_response.grid.update_docfield_property("action", "read_only", 0);
                // frm.fields_dict.checklist_response.grid.update_docfield_property("response", "read_only", 0);

                frm.meta.fields.forEach(df => {
                    if (df.read_only) {
                        frm.set_df_property(df.fieldname, 'read_only', 0);
                    }
                });

                frm.refresh_fields()
            }
        });
    }
});
