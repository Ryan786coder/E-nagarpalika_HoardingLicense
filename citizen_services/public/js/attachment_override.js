// Override the on_upload_complete method to prevent auto-save
frappe.ui.form.ControlAttach.prototype.on_upload_complete = async function(attachment) {
	if (this.frm) {
		await this.parse_validate_and_set_in_model(attachment.file_url);
		this.frm.attachments.update_attachment(attachment);
		// No auto-save - removed these lines:
		// this.frm.doc.docstatus == 1 ? this.frm.save("Update") : this.frm.save();
		
		frappe.show_alert({
			message: __('File attached successfully. Please save the form to persist changes.'),
			indicator: 'green'
		}, 3);
	}
	this.set_value(attachment.file_url);
};

// Override the clear_attachment method to prevent auto-save on clear
frappe.ui.form.ControlAttach.prototype.clear_attachment = function() {
	let me = this;
	if (this.frm) {
		me.parse_validate_and_set_in_model(null);
		me.refresh();
		me.frm.attachments.remove_attachment_by_filename(me.value, async () => {
			await me.parse_validate_and_set_in_model(null);
			me.refresh();
			// No auto-save - removed these lines:
			// me.frm.doc.docstatus == 1 ? me.frm.save("Update") : me.frm.save();
			
			frappe.show_alert({
				message: __('Attachment cleared. Please save the form to persist changes.'),
				indicator: 'orange'
			}, 3);
		});
	} else {
		this.dataurl = null;
		this.fileobj = null;
		this.set_input(null);
		this.parse_validate_and_set_in_model(null);
		this.refresh();
	}
};