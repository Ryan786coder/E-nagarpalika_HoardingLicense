import frappe
import openpyxl
from io import BytesIO
from openpyxl.styles import PatternFill, Font
from datetime import datetime, timedelta
import pandas as pd



SERVICE_CONFIG = {
    "Marriage Certificate Registration": {
        "table": "tabMarriage Certificate Collection",
        "code_field": "ulb_city_code",
        "amount_field": "total_amount",
        "include_enp": True,
        "process_type": ("ZMRG", "ZMTH")
    },

    "Services On Request": {
        "table": "tabServices On Request Collection",
        "code_field": "ulb_city_code",
        "amount_field": "total_amount",
        "include_enp": True,
        "process_type": ("YTUC",)
    },

    "Tree Cutting Application": {
        "table": "tabTree Cutting Collection",
        "code_field": "ulb_city_code",
        "amount_field": "total_amount",
        "include_enp": True,
        "process_type": ("ZTCR", "ZTCT")
    },

    "Hoarding Licence": {
        "table": "tabHoarding Collection",
        "code_field": "ulb",
        "amount_field": "amount",
        "include_enp": True,
        "process_type": ("ZEHL", "ZHSI", "ZMHA", "ZMHL", "ZMHR")
    },

    "Movie Shooting Permission": {
        "table": "tabMovie Shooting Collection",
        "code_field": "ulb_city_code",
        "amount_field": "total_amount",
        "include_enp": False
    }
}


@frappe.whitelist()
def export_ulb_excel(filters=None):

    filters = frappe.parse_json(filters)

   
    service = filters.get("service_name")
    from_date = filters.get("from_date")
    to_date = filters.get("to_date")

    filename = f"{from_date}_{to_date}_{service}_collection_report.xlsx"

    from_date = datetime.strptime(from_date, "%Y-%m-%d")
    to_date = datetime.strptime(to_date, "%Y-%m-%d") + timedelta(days=1)

    from_date = from_date.strftime("%Y-%m-%d")
    to_date = to_date.strftime("%Y-%m-%d")

    if not from_date or not to_date:
        frappe.throw("From Date and To Date are required")

    queries = []
    params = []

    services = SERVICE_CONFIG.keys() if service == "All" else [service]

    for svc in services:

        config = SERVICE_CONFIG.get(svc)

        if not config:
            frappe.throw(f"Invalid Service Selected: {svc}")

        table = config["table"]
        code_field = config["code_field"]
        amount_field = config["amount_field"]

        queries.append(f"""
            SELECT
                {code_field} AS code,
                {amount_field} AS amount
            FROM `{table}`
            WHERE creation >= %s AND creation < %s
        """)

        params.extend([from_date, to_date])

        if config.get("include_enp"):
            queries.append("""
                SELECT 
                    bukrs AS code,
                    CAST(zzamount AS DECIMAL(18,2)) AS amount
                FROM `tabENP Citizen Services Collection`
                WHERE zzprocess_type IN %s
                AND zzpaid = 'X'
                AND STR_TO_DATE(zzamt_rec_date, '%%Y%%m%%d') >= %s
                AND STR_TO_DATE(zzamt_rec_date, '%%Y%%m%%d') < %s
            """)

            params.extend([
                config["process_type"],
                from_date,
                to_date
            ])

    final_query = f"""
        SELECT
            code,
            SUM(amount) AS total_amount
        FROM (
            {" UNION ALL ".join(queries)}
        ) combined
        WHERE code IS NOT NULL AND TRIM(code) != ''
        GROUP BY code
        ORDER BY code
    """

    result = frappe.db.sql(final_query, params, as_dict=True)


    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "ULB Collection"

    ws.append(["ULB Code", "ULB Name", "Total Collection"])


    header_fill = PatternFill(start_color="D9D9D9", end_color="D9D9D9", fill_type="solid")
    yellow_fill = PatternFill(start_color="FFFF00", end_color="FFFF00", fill_type="solid")
    bold_font = Font(bold=True)


    for col in range(1, 4):
        cell = ws.cell(row=1, column=col)
        cell.fill = header_fill
        cell.font = bold_font


    ulbs = frappe.get_all("ULB", fields=["name", "ulb_name"])
    ulb_map = {u.name: u.ulb_name for u in ulbs}


    grand_total = 0

    for row in result:

        amount = row["total_amount"] or 0
        grand_total += amount

        ws.append([
            row["code"],
            ulb_map.get(row["code"]),
            amount
        ])


    ws.append([])

    total_row = ws.max_row + 1

    ws.cell(row=total_row, column=1, value="")
    ws.cell(row=total_row, column=2, value="Grand Total")
    ws.cell(row=total_row, column=3, value=grand_total)

    for col in range(1, 4):
        cell = ws.cell(row=total_row, column=col)
        cell.fill = yellow_fill
        cell.font = bold_font


    for column_cells in ws.columns:
        length = max(len(str(cell.value)) if cell.value else 0 for cell in column_cells)
        ws.column_dimensions[column_cells[0].column_letter].width = length + 5


    stream = BytesIO()
    wb.save(stream)
    stream.seek(0)

    filename = f"{from_date}_{to_date}_{service}_collection_report.xlsx"

    frappe.response.filename = filename
    frappe.response.filecontent = stream.getvalue()
    frappe.response.type = "download"



@frappe.whitelist()
def export_workflow_reports():
    applications = [
        "Marriage Certificate Registration",
        "Tree Cutting Application",
        "Road Cutting Application",
        "Application For Hoarding Registration",
        "Application for Auditorium",
        "Movie Shooting Permission",
        "Request for Water Tanker Supply",
        "Septic Sewerage Application",
        "Application for Citizen Grievance",
        "Request for Fire Extinguisher",
        "Request for Debris Collection",
        "Request for Litter Collection",
        "Request For Mobile Toilet",
        "Funeral Van"
    ]

    SINCE = "2025-12-18"

    final_data = []

    for doctype in applications:
        rows = frappe.get_all(
            doctype,
            filters={"creation": [">=", SINCE]},
            fields=[
                "workflow_state",
                "COUNT(name) as count"
            ],
            group_by="workflow_state"
        )

        for r in rows:
            final_data.append({
                "Application": doctype,
                "Workflow State": r["workflow_state"],
                "Count": r["count"]
            })

    df = pd.DataFrame(final_data)

    output = BytesIO()
    df.to_excel(output, index=False)
    output.seek(0)

    frappe.response["filename"] = "workflow_report.xlsx"
    frappe.response["filecontent"] = output.getvalue()
    frappe.response["type"] = "binary"