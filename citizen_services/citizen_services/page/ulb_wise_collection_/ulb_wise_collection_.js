frappe.pages['ulb-wise-collection-'].on_page_load = function(wrapper) {

    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'ULB Wise Collection Report',
        single_column: true
    });

    let container = $(`
        <div class="container-fluid p-4 report-container">
        </div>
    `).appendTo(page.body);


    function create_row() {
        return $('<div class="row mb-3"></div>').appendTo(container);
    }

    function create_col(row) {
        return $('<div class="col-md-3"></div>').appendTo(row);
    }

    let row1 = create_row();

    let from_date = frappe.ui.form.make_control({
        parent: create_col(row1),
        df: {
            label: 'From Date',
            fieldname: 'from_date',
            fieldtype: 'Date'
        },
        render_input: true
    });

    let to_date = frappe.ui.form.make_control({
        parent: create_col(row1),
        df: {
            label: 'To Date',
            fieldname: 'to_date',
            fieldtype: 'Date'
        },
        render_input: true
    });


    let service_name = frappe.ui.form.make_control({
        parent: create_col(row1),
        df: {
            label: 'Service Name',
            fieldtype: 'Select',
            options: [
                "All",
                "Services On Request",
                "Marriage Certificate Registration",
                "Hoarding Licence",
                "Tree Cutting Application",
                "Movie Shooting Permission"
            ]
        },
        render_input: true
    });

    let button_row = $(`
        <div class="report-button-row">
        </div>
    `).appendTo(container);


    let export_btn = $(`
        <button class="export-excel-btn">
            📊 Export Excel
        </button>
    `).appendTo(button_row);


    export_btn.on("click", function () {

        let filters = {
            from_date: from_date.get_value(),
            to_date: to_date.get_value(),
            service_name: service_name.get_value()
        };

        if (!filters.from_date || !filters.to_date) {
            frappe.msgprint("Please select From Date and To Date");
            return;
        }

        let query = encodeURIComponent(JSON.stringify(filters));

        window.open(
            `/api/method/citizen_services.citizen_services.page.ulb_wise_collection_.queries.export_ulb_excel?filters=${query}`
        );
    });

    let workflow_state_status_container = $(`
        <div class="container-fluid p-4 report-container">
        <p>ENP 2.0 All Services Workflow States Report</p>
        </div>
    `).appendTo(page.body);

    let workflow_export_btn = $(`
        <button class="export-excel-btn mt-4">
            Worfkflow States Report
        </button>
    `).appendTo(workflow_state_status_container);

    workflow_export_btn.on("click", function () {

        window.open(
            `/api/method/citizen_services.citizen_services.page.ulb_wise_collection_.queries.export_workflow_reports`
        );
    });

    $(`<style>

    .date-note{
        color:#dc3545;
        font-weight:600;
        margin-top:2spx;
    }

    .report-container{
        background:#ffffff;
        border-radius:8px;
        min-height:16vh;
        box-shadow:0 2px 10px rgba(0,0,0,0.08);
    }

    .report-button-row{
        display:flex;
        justify-content:flex-end;
        margin-top:20px;
    }

    .export-excel-btn{
        background:#28a745;
        color:white;
        border:none;
        font-weight:600;
        padding:8px 18px;
        border-radius:6px;
        cursor:pointer;
        transition:all .2s ease;
    }

    .export-excel-btn:hover{
        background:#218838;
        transform:translateY(-1px);
        box-shadow:0 4px 10px rgba(0,0,0,0.2);
    }

    </style>`).appendTo("head");

};