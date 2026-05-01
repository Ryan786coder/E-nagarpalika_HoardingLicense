window.setup_number_validation = function (frm, fieldname, label) {
    const $input = frm.fields_dict[fieldname]?.$wrapper?.find('input');
    if (!$input) return;

    $input.off('input blur');

    $input.on('input', function () {
        this.value = this.value.replace(/\D/g, '');
        if (this.value.length > 10) this.value = this.value.slice(0, 10);
        frm.set_value(fieldname, this.value);
    });

    $input.on('blur', function () {
        if (this.value && this.value.length !== 10) {
            frappe.msgprint(__(`${label} must be exactly 10 digits.`));
        }
    });
};
window.setup_pin_code_validation = function (frm, fieldname, label) {
    const $input = frm.fields_dict[fieldname]?.$wrapper?.find('input');
    if (!$input) return;
    $input.off('input blur');
    $input.on('input', function () {
        this.value = this.value.replace(/\D/g, ''); 
        if (this.value.length > 6) this.value = this.value.slice(0, 6);
        frm.set_value(fieldname, this.value);
    });
    $input.on('blur', function () {
        if (this.value && this.value.length !== 6) {
            frappe.msgprint(__(`${label} must be exactly 6 digits.`));
        }
    });
};

window.setup_future_date_validation = function (frm, fieldname, label) {
    frm.fields_dict[fieldname].df.onchange = function () {
        const current_date = frappe.datetime.get_today();
        const selected_date = frm.doc[fieldname];

        if (selected_date && selected_date < current_date) {
            frm.set_value(fieldname, current_date);
            frappe.throw(__(`You cannot select a past date for ${label}.`));
        }
    };
};


