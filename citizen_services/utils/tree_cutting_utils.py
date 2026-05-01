# import frappe
# from enp_integration.emudra import emudra_verification
# from frappe.utils.pdf import get_pdf
# from frappe.utils.file_manager import save_file_on_filesystem
# from frappe.utils import now_datetime, random_string
# from frappe import _


# @frappe.whitelist()
# def download_custom_format(document_name, doctype):
#     template_path = get_template_path(doctype)
    
#     document = frappe.get_doc(doctype, {'name': document_name})
    
#     if not document.certificate_url:
#         html = frappe.render_template(template_path, {"doc": document})
#         pdf_content = get_pdf(html)
#         file_name = get_unique_file_name("Certificate", "pdf")
#         file = save_file_on_filesystem(file_name, pdf_content)
#         document.certificate_url = file.get("file_url")
#         document.flags.ignore_mandatory = True
#         document.flags.ignore_validation = True
#         document.save()

# @frappe.whitelist()
# def sign_document_digitally(docname, doctype , ulb):
#     print('docname======================',docname,doctype)
#     try:
#         doc = frappe.get_doc(doctype, {"name":docname})
        
#         if doc:
            
#             e_sign_url=emudra_verification(doc.ulb, doc.doctype, doc.name, "certificate_url")
            
#             return e_sign_url, doc.name
#     except Exception as e:
#         frappe.msgprint(_("Digital Signature Failed"))

# def get_template_path(doctype):
#     template_path = "citizen_services/templates/includes/tree_cutting_pdf_templates/tree_cutting_pass.html"

#     return template_path.get(doctype)

# # def get_callback_fn(doctype):
# #     template_path = {
# #         "Bill Payment Advise MM": mm_bill_fn
# #     }

# #     return template_path.get(doctype)

# # def mm_bill_fn():
# #     pass

# @frappe.whitelist()
# def update_digital_sign(docname, doctype, e_sign_url):
    
#         doc = frappe.get_doc(doctype, {"name":docname})
#         doc.is_digitally_signed = 1
#         doc.esigned_cerificate_url = e_sign_url
#         doc.flags.ignore_permissions = True
#         doc.save()
#         frappe.db.commit()
#         return doc.esigned_cerificate_url

#     # except Exception as e:
#     #     print(frappe.get_traceback())
#     #     frappe.msgprint(_("Digital Signature Failed"))

# def get_unique_file_name(file_initials, extension):
#     timestamp = now_datetime().strftime("%Y%m%d%H%M%S")
#     unique_id = random_string(6)
#     filename = f"{file_initials}-{timestamp}-{unique_id}.{extension}"
#     return filename

