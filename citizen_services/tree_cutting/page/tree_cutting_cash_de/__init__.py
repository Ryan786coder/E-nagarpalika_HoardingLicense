from datetime import datetime
import frappe
from frappe.model.document import _
from frappe.utils.pdf import get_pdf

@frappe.whitelist()
def cash_desk_list(page=1, page_size=20, for_excel=False, filters=None):
    page = int(page)
    page_size = int(page_size)
    start = (page - 1) * page_size
    limit_page_length = page_size

    filters = frappe.parse_json(filters) if filters else {}
    filter_conditions = get_filters(filters)

    # ✅ Force workflow_state = "Payment Pending"
    filter_conditions["workflow_state"] = "Payment Pending"

    records = frappe.get_list(
        "Tree Cutting Application",
        filters=filter_conditions,
        fields=[
            "name",
            "first_name", "middle_name", "last_name","creation",
            "mobile_number", "select_ulbcity", "address",
            "workflow_state", "concatenation_name","requesting_authority"
        ],
        limit_start=start,
        limit_page_length=limit_page_length,
    )

    # Collect application_ids for bulk demand lookup
    app_ids = [rec["name"] for rec in records]
    demand_map = {}
    if app_ids:
        demands = frappe.get_all(
            "Tree Cutting Demand",
            filters={"application_id": ["in", app_ids]},
            fields=[
                "application_id",
                "tree_cutting_charges",
                "tree_trimming_charges",
                "tree_transplant_charges",
                "compensatory_afforestation_charges"
            ]
        )
        for d in demands:
            demand_map[d.application_id] = d

    for rec in records:
        demand = demand_map.get(rec["name"])
        if demand:
            rec.update(demand)
        else:
            rec.update({
                "tree_cutting_charges": 0,
                "tree_trimming_charges": 0,
                "tree_transplant_charges": 0,
                "compensatory_afforestation_charges": 0
            })

    total_results = frappe.db.count("Tree Cutting Application", filters=filter_conditions)
    return {
        "results": records or [],
        "total_results": total_results,
    }


def get_filters(filters):
    filter_conditions = {}
    if isinstance(filters, list):
        filters = {f.get("fieldname"): f.get("value") for f in filters if f.get("fieldname")}

    if isinstance(filters, dict):
        if filters.get("select_ulbcity"):
            filter_conditions["select_ulbcity"] = filters["select_ulbcity"]
        if filters.get("name"):
            filter_conditions["name"] = filters["name"]
        if filters.get("concatenation_name"):
            filter_conditions["concatenation_name"] = ["like", f"%{filters['concatenation_name']}%"]
        if filters.get("mobile_number"):
            filter_conditions["mobile_number"] = filters["mobile_number"]

    return filter_conditions


@frappe.whitelist()
def download_duplicate_receipt(name, citizen=False):
    doc = frappe.get_doc("Tree Cutting Application", name)
    # application = frappe.db.get_value('Tree Cutting Application',{'name':name},['name'],as_dict=1)
    collection = frappe.db.get_value("Tree Cutting Collection",{'application_id':name,
                                                                "doctype_name":"Tree Cutting Application"},
                                     ["*"],as_dict=1)
    
    if collection.payment_mode == "UPI":
        user_fullname = "Online"
    
    else:
        user_fullname = frappe.get_value("User",collection.user_id,"full_name")

    if not user_fullname:
        user_fullname = frappe.get_value("User", frappe.session.user, "full_name") or frappe.session.user

    base_url = frappe.utils.get_url()
    logo_url = frappe.db.get_value("Website Settings", "Website Settings", "app_logo")
    logo_photo = f"{base_url}/{logo_url}"

    template_path = "citizen_services/templates/tree_cutting_duplicate_receipt/tree_cutting_duplicate_receipt.html"

    if citizen:
        template_path = "citizen_services/templates/includes/tree_cutting_pdf_templates/tree_cutting_application_citizen_receipt.html"
    
    html = frappe.render_template(template_path,
        {
            "doc": doc,
            "user_fullname": user_fullname,
            "collection":collection,
            "logo_photo": logo_photo
            # application :application
        }
    )
    pdf_data = get_pdf(html)

    frappe.local.response.filename = f"Receipt-{name}.pdf"
    frappe.local.response.filecontent = pdf_data
    frappe.local.response.type = "download"


@frappe.whitelist()
def download_Hindi_duplicate_receipt(name, citizen=False):
    doc = frappe.get_doc("Tree Cutting Application", name)
    collection = frappe.db.get_value("Tree Cutting Collection",{'application_id':name,
                                                                "doctype_name":"Tree Cutting Application"},
                                     ["*"],as_dict=1)

    if collection.payment_mode == "UPI":
        user_fullname = "Online"
    
    else:
        user_fullname = frappe.get_value("User",collection.user_id,"full_name")

    if not user_fullname:
        user_fullname = frappe.get_value("User", frappe.session.user, "full_name") or frappe.session.user

    base_url = frappe.utils.get_url()
    logo_url = frappe.db.get_value("Website Settings", "Website Settings", "app_logo")
    logo_photo = f"{base_url}/{logo_url}"

    template_path = "citizen_services/templates/tree_cutting_duplicate_receipt/tree_cutting_duplicate_receipt_hindi.html"

    if citizen:
        template_path = "citizen_services/templates/includes/tree_cutting_pdf_templates/tree_cutting_application_citizen_hindi.html"
    
    html = frappe.render_template(template_path,
        {
            "doc": doc,
            "user_fullname": user_fullname,
            "collection":collection,
            "logo_photo": logo_photo
        }
    )
    pdf_data = get_pdf(html)

    frappe.local.response.filename = f"Receipt-{name}.pdf"
    frappe.local.response.filecontent = pdf_data
    frappe.local.response.type = "download"



@frappe.whitelist()
def download_cash_desk_files(name, citizen=False, language=None):

    report_pdf = generate_cash_desk_pdf(name, citizen, lang=language)
    
    if report_pdf:
        frappe.local.response.filename = f"Receipt-{name}.pdf"
        frappe.local.response.filecontent = report_pdf
        frappe.local.response.type = "download"
    else:
        frappe.throw(_("Could not generate PDF for the selected report type."))


def generate_cash_desk_pdf(doc_name, citizen, lang):

    doc = frappe.get_doc("Tree Cutting Cash Desk", doc_name)
    application = frappe.db.get_value("Tree Cutting Application",{'name':doc.application_id},['name','creation','type_of_service'],as_dict=1)
    collection = frappe.db.get_value("Tree Cutting Collection",{'application_id':doc.application_id,"doctype_name":"Tree Cutting Cash Desk"},["*"],as_dict=1)
    
    if collection.payment_mode == "UPI":
        user_fullname = "Online"
    
    else:
        user_fullname = frappe.get_value("User",collection.user_id,"full_name")

    if not user_fullname:
        user_fullname = frappe.get_value("User", frappe.session.user, "full_name") or frappe.session.user

    # ulb_city = doc.ulb_city_code
    # ulb_name = frappe.get_doc("ULB", ulb_city).ulb_name

    base_url = frappe.utils.get_url()
    logo_url = frappe.db.get_value("Website Settings", "Website Settings", "app_logo")
    logo_photo = f"{base_url}/{logo_url}"

    creation_date = doc.posting_date
    if isinstance(creation_date, str):
        creation_date = datetime.strptime(creation_date, "%Y-%m-%d %H:%M:%S.%f").date()
    else:
        creation_date = creation_date

    template_path = "citizen_services/templates/tree_cutting_duplicate_receipt/tree_cutting_duplicate_receipt.html"

    if lang:
        template_path = "citizen_services/templates/tree_cutting_duplicate_receipt/tree_cutting_duplicate_receipt_hindi.html"

    if citizen:
        template_path = "citizen_services/templates/includes/tree_cutting_pdf_templates/tree_cutting_citizen_bill.html"

    html = frappe.render_template(template_path, {
        "logo_photo": logo_photo,
        "doc": doc,
        "application_date": creation_date,
        "user_fullname": user_fullname,
        "application":application,
        "collection":collection
    })

    if lang:
        current_language = frappe.local.lang
        frappe.local.lang = lang
    if lang:
        frappe.local.lang = current_language

    pdf = get_pdf(html)

    return pdf