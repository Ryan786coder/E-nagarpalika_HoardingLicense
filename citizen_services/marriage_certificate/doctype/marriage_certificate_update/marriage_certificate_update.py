# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.utils.pdf import get_pdf
from frappe.model.document import Document
from frappe.utils.file_manager import save_file
from enp_integration.emudra import emudra_verification

import os
import json
import qrcode
import base64
from io import BytesIO
from frappe.utils.file_manager import get_file_path


class MarriageCertificateUpdate(Document):
    
    def db_insert(self, *args, **kwargs):
        pass

    def load_from_db(self):
        super(Document, self).__init__({"name": frappe.generate_hash(length=8)})

    def db_update(self):
        pass

    @staticmethod
    def get_list(args):
        pass

    @staticmethod
    def get_count(args):
        pass

    @staticmethod
    def get_stats(args):
        pass

    @frappe.whitelist()
    def set_old_data(self):
        reg_doc = frappe.get_doc("Marriage Certificate Registration", self.marriage_registration_id)

        old_field_map = {
            "old_groom_first_name": "groom_first_name",
            "old_groom_middle_name": "groom_middle_name",
            "old_groom_last_name": "groom_last_name",

            "old_groom_father_first_name": "groom_father_first_name",
            "old_groom_father_middle_name": "groom_father_middle_name",
            "old_groom_father_last_name": "groom_father_last_name",

            "old_groom_mother_first_name": "groom_mother_first_name",
            "old_groom_mother_middle_name": "groom_mother_middle_name",
            "old_groom_mother_last_name": "groom_mother_last_name",

            "old_bride_first_name": "bride_first_name",
            "old_bride_middle_name": "bride_middle_name",
            "old_bride_last_name": "bride_last_name",

            "old_bride_father_first_name": "bride_father_first_name",
            "old_bride_father_middle_name": "bride_father_middle_name",
            "old_bride_father_last_name": "bride_father_last_name",

            "old_bride_mother_first_name": "bride_mother_first_name",
            "old_bride_mother_middle_name": "bride_mother_middle_name",
            "old_bride_mother_last_name": "bride_mother_last_name",

            "old_bride_address": "bride_address",
            "old_groom_address": "groom_address",
        }

        for old_field, reg_field in old_field_map.items():
            self.set(old_field, reg_doc.get(reg_field))

        return int(reg_doc.get("is_old"))
    
    @frappe.whitelist()
    def application_save_draft(self, docname):
        updated_values = {
            "groom_first_name": self.new_groom_first_name if self.new_groom_first_name else self.old_groom_first_name,
            "groom_middle_name": self.new_groom_middle_name if self.new_groom_middle_name else self.old_groom_middle_name,
            "groom_last_name": self.new_groom_last_name if self.new_groom_last_name else self.old_groom_last_name,

            "groom_father_first_name": self.new_groom_father_first_name if self.new_groom_father_first_name else self.old_groom_father_first_name,
            "groom_father_middle_name": self.new_groom_father_middle_name if self.new_groom_father_middle_name else self.old_groom_father_middle_name,
            "groom_father_last_name": self.new_groom_father_last_name if self.new_groom_father_last_name else self.old_groom_father_last_name,

            "groom_mother_first_name": self.new_groom_mother_first_name if self.new_groom_mother_first_name else self.old_groom_mother_first_name,
            "groom_mother_middle_name": self.new_groom_mother_middle_name if self.new_groom_mother_middle_name else self.old_groom_mother_middle_name,
            "groom_mother_last_name": self.new_groom_mother_last_name if self.new_groom_mother_last_name else self.old_groom_mother_last_name,

            "bride_first_name": self.new_bride_first_name if self.new_bride_first_name else self.old_bride_first_name,
            "bride_middle_name": self.new_bride_middle_name if self.new_bride_middle_name else self.old_bride_middle_name,
            "bride_last_name": self.new_bride_last_name if self.new_bride_last_name else self.old_bride_last_name,

            "bride_father_first_name": self.new_bride_father_first_name if self.new_bride_father_first_name else self.old_bride_father_first_name,
            "bride_father_middle_name": self.new_bride_father_middle_name if self.new_bride_father_middle_name else self.old_bride_father_middle_name,
            "bride_father_last_name": self.new_bride_father_last_name if self.new_bride_father_last_name else self.old_bride_father_last_name,

            "bride_mother_first_name": self.new_bride_mother_first_name if self.new_bride_mother_first_name else self.old_bride_mother_first_name,
            "bride_mother_middle_name": self.new_bride_mother_middle_name if self.new_bride_mother_middle_name else self.old_bride_mother_middle_name,
            "bride_mother_last_name": self.new_bride_mother_last_name if self.new_bride_mother_last_name else self.old_bride_mother_last_name,

            "bride_address": self.new_bride_address if self.new_bride_address else self.old_bride_address,
            "groom_address": self.new_groom_address if self.new_groom_address else self.old_groom_address,
        }
        frappe.db.set_value("Marriage Certificate Registration", docname, updated_values)

        return True



def generate_qr_code(app_no, base_url):
    citizen_url = f"{base_url}/marriageqr?application_id={app_no}" 
    qr = qrcode.QRCode(version=1, box_size=10, border=4)
    qr.add_data(citizen_url)
    qr.make(fit=True)
    img = qr.make_image(fill='black', back_color='white')
    buffer = BytesIO()
    img.save(buffer, format="PNG")
    img_str = base64.b64encode(buffer.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{img_str}"


@frappe.whitelist()
def preview_download_marriage_certificate(docname, update_data=None, old_files=None, language=None, is_preview=False):
    try:
        if not docname:
            frappe.throw(_("No Document Name Provided"))

        base_url = frappe.utils.get_url()

        # fetch doc
        doc = frappe.get_doc("Marriage Certificate Registration", docname)
        update_doc = frappe.parse_json(update_data) if update_data else None


        def pick(old_val, new_val):
            """Return new_val if present, else old_val"""
            return new_val.strip() if new_val and new_val.strip() else old_val

        # helper: build full name
        def full_name(old_first, old_middle, old_last, new_first=None, new_middle=None, new_last=None):
            def clean(value):
                if not value:
                    return ""
                v = value.strip()
                return "" if v.upper() == "NA" else v

            first = clean(pick(old_first, new_first))
            middle = clean(pick(old_middle, new_middle))
            last = clean(pick(old_last, new_last))

            return " ".join([p for p in [first, middle, last] if p])

        new_bride_address = getattr(update_doc, "new_bride_address", None)
        new_groom_address = getattr(update_doc, "new_groom_address", None)

        groom_address = (new_groom_address.strip()
                                if isinstance(new_groom_address, str) and new_groom_address.strip()
                                else doc.groom_address)
        bride_address = (new_bride_address.strip()
                                if isinstance(new_bride_address, str) and new_bride_address.strip()
                                else doc.bride_address)

        marriage_data = {
            "application_id": doc.name,
            "issued_date": frappe.utils.nowdate(),
            "date_of_marriage": doc.date_of_marriage,

            # Groom + Parents
            "groom_name": full_name(doc.groom_first_name, doc.groom_middle_name, doc.groom_last_name,
                                    getattr(update_doc, "new_groom_first_name", None) if update_doc else None,
                                    getattr(update_doc, "new_groom_middle_name", None) if update_doc else None,
                                    getattr(update_doc, "new_groom_last_name", None) if update_doc else None),

            "groom_father_name": full_name(doc.groom_father_first_name, doc.groom_father_middle_name, doc.groom_father_last_name,
                                           getattr(update_doc, "new_groom_father_first_name", None) if update_doc else None,
                                           getattr(update_doc, "new_groom_father_middle_name", None) if update_doc else None,
                                           getattr(update_doc, "new_groom_father_last_name", None) if update_doc else None),

            "groom_mother_name": full_name(doc.groom_mother_first_name, doc.groom_mother_middle_name, doc.groom_mother_last_name,
                                           getattr(update_doc, "new_groom_mother_first_name", None) if update_doc else None,
                                           getattr(update_doc, "new_groom_mother_middle_name", None) if update_doc else None,
                                           getattr(update_doc, "new_groom_mother_last_name", None) if update_doc else None),

            # Bride + Parents
            "bride_name": full_name(doc.bride_first_name, doc.bride_middle_name, doc.bride_last_name,
                                    getattr(update_doc, "new_bride_first_name", None) if update_doc else None,
                                    getattr(update_doc, "new_bride_middle_name", None) if update_doc else None,
                                    getattr(update_doc, "new_bride_last_name", None) if update_doc else None),

            "bride_father_name": full_name(doc.bride_father_first_name, doc.bride_father_middle_name, doc.bride_father_last_name,
                                           getattr(update_doc, "new_bride_father_first_name", None) if update_doc else None,
                                           getattr(update_doc, "new_bride_father_middle_name", None) if update_doc else None,
                                           getattr(update_doc, "new_bride_father_last_name", None) if update_doc else None),

            "bride_mother_name": full_name(doc.bride_mother_first_name, doc.bride_mother_middle_name, doc.bride_mother_last_name,
                                           getattr(update_doc, "new_bride_mother_first_name", None) if update_doc else None,
                                           getattr(update_doc, "new_bride_mother_middle_name", None) if update_doc else None,
                                           getattr(update_doc, "new_bride_mother_last_name", None) if update_doc else None),

            "groom_age": doc.groom_years,
            "groom_ssmid_no": doc.groom_samagra,
            "groom_address": f"{groom_address} {doc.groom_pincode}",

            "bride_age": doc.bride_years,
            "bride_ssmid_no": doc.bride_samagra,
            "bride_address": f"{bride_address} {doc.bride_pincode}",

            "venue": doc.venue_address
        }

        # Branding + image paths
        borderimage = f"{base_url}/assets/trade_license/ss.svg"
        logo_url = frappe.db.get_value("Website Settings", "Website Settings", "app_logo")
        logo_photo = f"{base_url}/{logo_url}"
        citizen_url = frappe.db.get_value("Website Settings", "Website Settings","custom_enp_citizen_url")
        qr_code_image = generate_qr_code(docname, citizen_url)

        def _full(path):
            if not path:
                return None

            full_path = get_file_path(path)  

            if not os.path.exists(full_path):
                frappe.throw(f"File not found: {path}")

            with open(full_path, "rb") as f:
                encoded = base64.b64encode(f.read()).decode()

            ext = path.split(".")[-1]
            return f"data:image/{ext};base64,{encoded}"


        groom_photo = bride_photo = None


        legacy_selected = json.loads(old_files) or []

        print(int(getattr(doc, "is_old")), print(legacy_selected))

        if int(getattr(doc, "is_old", 0) or 0) == 1 or legacy_selected:
            frappe.flags.ignore_permissions = True

            if len(legacy_selected) != 2:
                frappe.throw("Exactly 2 Legacy Photos must be selected (Bride & Groom).")

            groom_photo = _full(legacy_selected[0])
            bride_photo = _full(legacy_selected[1])

            frappe.flags.ignore_permissions = True

        else:
            # Normal attachment search logic
            groom_attachments = doc.groom_doc_attachment or []
            for child in groom_attachments:
                if child.attachment_action and "groom photograph" in child.attachment_type.lower():
                    groom_photo = _full(child.attachment_action)
                    break

            bride_attachments = doc.bride_doc_attachment or []
            for child in bride_attachments:
                if child.attachment_action and "bride photograph" in child.attachment_type.lower():
                    bride_photo = _full(child.attachment_action)
                    break

        if not groom_photo or not bride_photo:
            frappe.throw("Bride/Groom photos not found for certificate generation.")

        ulb_city = doc.ulb_city_code
        ulb_full_name = frappe.db.get_value("ULB", ulb_city, "ulb_name")
        ulb_name_in_hindi = frappe.db.get_value("ULB", ulb_city, "ulb_name_in_hindi")

        ulb_name = ""
        if ulb_full_name:
            ulb_name = ulb_full_name.split()[0]

        reg_no = f"{ulb_city}/{ulb_name}/{docname}/{doc.date_of_marriage.year}"

        state_blurred_logo = frappe.db.get_value("Citizen Services Logo Utils", "Citizen Services Logo Utils", "state_logo")

        state_blurred_logo = f"{base_url}/{state_blurred_logo}"

        # merge context
        context = {
            "state_blurred_logo": state_blurred_logo,
            "groom_photo": groom_photo,
            "bride_photo": bride_photo,
            "reg_no": reg_no,
            "ulb_full_name": ulb_full_name,
            "ulb_name_in_hindi": ulb_name_in_hindi,
            "borderimage": borderimage,
            "logo_photo": logo_photo,
            "qr_code": qr_code_image,
            **marriage_data
        }

        template_path = "citizen_services/templates/includes/marriage_pdf_templates/marriage_certificate.html"
        html_content = frappe.render_template(template_path, context)

        # Language context fix
        current_language = frappe.local.lang
        if language:
            frappe.local.lang = language

        pdf_data = get_pdf(html_content)

        # restore language
        frappe.local.lang = current_language

        if is_preview:
            frappe.local.response.filename = f"Marriage_Certificate_{docname}.pdf"
            frappe.local.response.filecontent = pdf_data
            frappe.local.response.type = "pdf"
            frappe.local.response.headers = {
                "Content-Disposition": f"inline; filename=Marriage_Certificate_{docname}.pdf"
            }
            return

        
        file_name = f"Marriage_Certupt_{docname}.pdf"

        saved_file = save_file(file_name, pdf_data, "Marriage Certificate Registration", f"{docname}_updated", is_private=1)
        frappe.db.set_value("Marriage Certificate Registration", docname, "updated_file", saved_file.file_url)

        return {
            "success": True,
            "file_url": saved_file.file_url
        }

    except Exception as ex:
        frappe.throw(f"Cannot create certificate due to: {str(ex)}")


@frappe.whitelist()
def e_sign(docname):
    try:
        doc = frappe.get_doc("Marriage Certificate Registration", docname)
        if isinstance(doc, str):
            doc = frappe.parse_json(doc)

        emudra_details = emudra_verification(
            doc.get("ulb_city_code"),
            doc.get("doctype"),
            doc.get("name"),
            "updated_file"
        )
        return emudra_details, doc.get("name")

    except Exception as ex:
        frappe.throw(f"failed due to: {str(ex)}")


@frappe.whitelist()
def e_signed_file(docname, e_signed_file_url):
    try:
        doc = frappe.get_doc("Marriage Certificate Registration", docname)
        doc.updated_file = e_signed_file_url
        doc.flags.ignore_permissions = True
        doc.workflow_state = "Updated"
        doc.save(ignore_permissions=True)

    except Exception:
        frappe.throw(_("An error occurred during e-signing. Please contact support."))


