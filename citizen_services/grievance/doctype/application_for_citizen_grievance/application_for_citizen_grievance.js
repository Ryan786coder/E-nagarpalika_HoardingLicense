frappe.ui.form.on("Application for Citizen Grievance", {
    onload(frm) {
        // --- Set queries for Ward and Zone ---
        frm.set_query("ward", function() {
            return {
                query: "property_tax.controllers.queries.get_ward_filter",
                filters: { "ulb_city_code": frm.doc.ulb_city_code }
            };
        });

        frm.set_query("zone", function() {
            return {
                query: "property_tax.controllers.queries.get_zone_filter",
                filters: { "ulb_city_code": frm.doc.ulb_city_code }
            };
        });

        if (frm.is_new() && !frm.doc.application_datetime) {
            frm.set_value("application_datetime", get_formatted_datetime());
        }

        frm.set_df_property("application_datetime", "read_only", 1);
    },

    refresh(frm) {
        get_types(frm)
    },

    // When complaint type changes
    async is_hindi(frm){
        if(frm.doc.is_hindi == "1"){
            frm.set_value("complaint_type", "")
            frm.set_value("complaint_subtype", "")
            get_types(frm)
        }
    },
    async complaint_type(frm) {
        if(frm.doc.complaint_type) {
            get_subtype(frm)
        }
    }

});


function get_types(frm) {
    frm.set_query("complaint_type", function() {
        return {
            query: "citizen_services.grievance.doctype.application_for_citizen_grievance.application_for_citizen_grievance.get_types",
            filters: {
                "is_hindi": frm.doc.is_hindi
            }
        }
        
    })
}


function get_subtype(frm) {
    frm.set_query("complaint_subtype", function() {
        return {
            query: "citizen_services.grievance.doctype.application_for_citizen_grievance.application_for_citizen_grievance.get_subtypes_for_type",
            filters: {
                "complaint_type": frm.doc.complaint_type,
                "is_hindi": frm.doc.is_hindi
            }
        };
    });
}


// -------------------- Helper Function ---------------------------
function get_formatted_datetime() {
    const now = new Date();
    const day = String(now.getDate()).padStart(2, '0');
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const year = now.getFullYear();

    let hours = now.getHours();
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const seconds = String(now.getSeconds()).padStart(2, '0');
    const ampm = hours >= 12 ? 'PM' : 'AM';

    hours = hours % 12;
    hours = hours ? hours : 12;
    const strTime = `${hours}:${minutes}:${seconds} ${ampm}`;

    return `${day}/${month}/${year} ${strTime}`;
}
