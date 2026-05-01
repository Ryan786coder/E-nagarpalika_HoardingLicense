frappe.listview_settings['Request for Litter Collection'] = {
    onload: function (listview) {
        // PDF Button
        listview.page.add_inner_button(
            `<img src="https://cdn-icons-png.flaticon.com/512/337/337946.png" 
                  style="width:16px; height:16px; margin-right:6px; vertical-align:middle;" />
             Download PDF`, 
            function () {
            const filters = get_filters_as_dict(listview);
            

            frappe.call({
                method: 'citizen_services.api.lc_download_pdf_report',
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
                method: 'citizen_services.api.lc_download_excel_report',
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

    }
};

// Function to extract applied filters from the list view
function get_filters_as_dict(listview) {    
    return listview.filter_area.get();
}
