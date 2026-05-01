frappe.listview_settings['Application for Citizen Grievance'] = {
    onload: function (listview) {
        // PDF Button
        listview.page.add_inner_button(
            `<img src="https://cdn-icons-png.flaticon.com/512/337/337946.png" 
                  style="width:16px; height:16px; margin-right:6px; vertical-align:middle;" />
             Download PDF`, 
            function () {
            const filters = get_filters_as_dict(listview);
            

            frappe.call({
                method: 'citizen_services.api.cg_download_pdf_report',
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
        listview.page.add_inner_button(
            `<img src="/files/excel.png" 
                  style="width:16px; height:16px; margin-right:6px; vertical-align:middle;" />
             Export to Excel`, 
            function () {
            const filters = get_filters_as_dict(listview);
            console.log("Excel Filters sent to backend:", filters);

            frappe.call({
                method: 'citizen_services.api.cg_download_excel_report',
                args: { filters },
                callback: (r) => {
                    if (r.message) {
                        window.open(r.message);
                    } else {
                        frappe.msgprint("No Excel file returned");
                    }
                }
            });
        }).attr('id', 'btn-custom-excel');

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

// Function to extract applied filters from the list view
function get_filters_as_dict(listview) {    
    return listview.filter_area.get();
}
