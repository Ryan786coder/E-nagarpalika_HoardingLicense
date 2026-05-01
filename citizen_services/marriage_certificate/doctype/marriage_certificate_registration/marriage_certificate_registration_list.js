frappe.listview_settings['Marriage Certificate Registration'] = {
    onload: function (listview) {
        // PDF Button
        // listview.page.remove_inner_button('Approve', 'Reject', 'Return', 'Collect Payment', 'Generate Certificate', 'Update Certificate');
    
        listview.page.add_inner_button("Download PDF", function () {
            const filters = get_filters_as_dict(listview);

            frappe.call({
                method: 'citizen_services.api.mc_download_pdf_report',
                args: { filters },
                callback: (r) => {
                    if (r.message) {
                        window.open(r.message);
                    } else {
                        frappe.msgprint("No PDF file returned");
                    }
                }
            });
        }).attr('id', 'btn-custom-pdf');

        // Excel Button
        listview.page.add_inner_button("Export to Excel", function () {
            const filters = get_filters_as_dict(listview);

            frappe.call({
                method: 'citizen_services.api.mc_download_excel_report',
                args: { filters },
                callback: (r) => {
                    if (r.message) {
                        window.open(r.message.file_url);
                    } else {
                        frappe.msgprint("No Excel file returned");
                    }
                }
            });
        }).attr('id', 'btn-custom-excel');

        // Add Icons with Timeout
        setTimeout(() => {
            $('#btn-custom-pdf').html(`
                <img src="https://cdn-icons-png.flaticon.com/512/337/337946.png" style="width: 16px; height: 16px; margin-right: 6px;" />
                Download PDF
            `);

            $('#btn-custom-excel').html(`
                <img src="/files/excel.png" style="width: 16px; heigget_filters_as_dictht: 16px; margin-right: 6px;" />
                Export to Excel
            `);
        }, 100);
    },
    refresh(listview) {
        setTimeout(async () => {

            const workflow = frappe.workflow.workflows[listview.doctype];
            if (!workflow) return;

            const actions = workflow.transitions.map(t => t.action);

            actions.forEach(action => {
                const encoded = encodeURIComponent(action);

                listview.page.wrapper
                    .find(`.menu-item-label[data-label="${encoded}"],
                           .menu-item-label[data-label="${action}"]`)
                    .closest("li")
                    .remove();
            });

        }, 400);
    }
};

// ✅ Function to extract applied filters from the list view
function get_filters_as_dict(listview) {    
    return listview.filter_area.get();
}
