frappe.ui.form.on("Services On Request Rate List", {
    refresh: function(frm) {
        frm.fields_dict['rate_details'].grid.get_field('type_of_service').get_query = function(doc, cdt, cdn) {
            let row = locals[cdt][cdn];
            if (row.service_name) {
                return {
                    filters: {
                        service_name: row.service_name   
                    }
                };
            } else {
                return {};
            }
        };
    },

	onload: function(frm) {
        frm.fields_dict['rate_details'].grid.get_field('service_name').get_query = function(doc, cdt, cdn) {
            return {
                query: "citizen_services.services_on_request.doctype.services_on_request_rate_list.services_on_request_rate_list.get_allowed_services",
                filters: {}
            };
        };
    }
});



