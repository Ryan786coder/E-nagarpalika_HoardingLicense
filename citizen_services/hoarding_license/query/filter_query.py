import frappe
from frappe.query_builder.functions import Concat
from frappe.query_builder.functions import Concat, Locate, Sum, Cast_


@frappe.whitelist()
def get_typology_filter(doctype, txt, searchfield, start, page_len, filters):
    filters = frappe._dict(filters)
    typology = frappe.qb.DocType("Typology")

    query = (
        frappe.qb.from_(typology)
        .select(typology.typology.as_('value'), typology.typology_name.as_('label'))
        .distinct()
        .where(typology.typology.like("%%%s%%" % txt))
        .limit(page_len)
        .offset(start)
    )

    return query.run()


@frappe.whitelist()
def get_workflow_state(doctype, txt, searchfield, start, page_len, filters):
	filters = frappe._dict(filters)
	ulb_mapping = frappe.qb.DocType("Workflow Document State")
	user_roles = frappe.get_roles(frappe.session.user)
	query = (
		frappe.qb.from_(ulb_mapping)
		.select(ulb_mapping.state)
		.where(ulb_mapping.parent == filters.get("work_flow_name"))
		.where(ulb_mapping.allow_edit.isin(user_roles))
	)
	return query.run()



@frappe.whitelist()
def get_typology(doctype, txt, searchfield, start, page_len, filters):
    filters = frappe._dict(filters)
    
    omd = frappe.qb.DocType("OMD Rate Config")
    typology = frappe.qb.DocType("Typology")

    query = (
        frappe.qb.from_(omd)
        .join(typology)
        .on(omd.typology == typology.name)
        .select(
            omd.typology.as_("value"),
            typology.typology_name.as_("label")
        )
        .distinct()
        .where(omd.ulb == filters.get("ulb"))
        .where(typology.typology_name.like(f"%{txt}%"))
        .limit(page_len)
        .offset(start)
    )

    return query.run()


@frappe.whitelist()
def get_type(doctype, txt, searchfield, start, page_len, filters):
    filters = frappe._dict(filters)

    omd = frappe.qb.DocType("OMD Rate Config")
    hoarding_type = frappe.qb.DocType("Hoarding Type")

    query = (
        frappe.qb.from_(omd)
        .join(hoarding_type)
        .on(omd.type == hoarding_type.name)
        .select(
            omd.type.as_("value"),
            hoarding_type.hoarding_type_name.as_("label")
        )
        .distinct()
        .where(omd.ulb == filters.get("ulb"))
        .where(omd.typology == filters.get("typology"))
        .where(hoarding_type.hoarding_type_name.like(f"%{txt}%"))
        .limit(page_len)
        .offset(start)
    )

    return query.run()


@frappe.whitelist()
def get_sub_type(doctype, txt, searchfield, start, page_len, filters):
    filters = frappe._dict(filters)

    omd = frappe.qb.DocType("OMD Rate Config")
    sub_type = frappe.qb.DocType("Hoarding Sub Type")

    query = (
        frappe.qb.from_(omd)
        .join(sub_type)
        .on(omd.sub_type == sub_type.name)
        .select(
            omd.sub_type.as_("value"),
            sub_type.sub_type_name.as_("label")
        )
        .distinct()
        .where(omd.ulb == filters.get("ulb"))
        .where(omd.typology == filters.get("typology"))
        .where(omd.type == filters.get("hoarding_type"))
        .where(sub_type.sub_type_name.like(f"%{txt}%"))
        .limit(page_len)
        .offset(start)
    )

    return query.run()
