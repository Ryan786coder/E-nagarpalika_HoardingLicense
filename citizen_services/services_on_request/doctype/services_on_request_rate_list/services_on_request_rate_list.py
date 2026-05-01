import frappe
from frappe.model.document import Document


class ServicesOnRequestRateList(Document):
	pass

@frappe.whitelist()
def get_allowed_services(doctype, txt, searchfield, start, page_len, filters):
    allowed_modules = [
        "Water Tanker",
        "Auditorium",
        "Funeral Van",
        "Mobile Toilet",
        "Sewerage Cleaning",
        "Litter Collection",
        "Debris Collection",
        "Fire Extinguisher"
    ]

    txt = (txt or "").strip()
    start = int(start or 0)
    page_len = int(page_len or 20)

    results = frappe.get_all(
        "DocType",
        filters={"module": ["in", allowed_modules]},
        fields=["name"],
        order_by="name"
    )

    return [[r["name"]] for r in results]
