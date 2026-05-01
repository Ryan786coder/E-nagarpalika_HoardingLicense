# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import json
from datetime import datetime, date
from pathlib import Path
from frappe.utils.pdf import get_pdf
from enp_integration.sms import send_sms
from frappe.utils.file_manager import save_file
from enp_integration.emudra import emudra_verification
import qrcode
import base64
import os
from io import BytesIO
from frappe.utils.file_manager import get_file_path


import frappe
from frappe import _
from frappe.utils import now
from frappe.utils import formatdate
from frappe.model.mapper import get_mapped_doc
from frappe.model.document import Document

class MarriageCertificateRegistration(Document):

    def autoname(self):
        year_suffix = frappe.utils.now_datetime().strftime('%y')
        prefix = f"MGR-{year_suffix}-"

        last = frappe.db.sql(f"""
            SELECT name FROM `tabMarriage Certificate Registration`
            WHERE name LIKE %s
            ORDER BY CAST(SUBSTRING(name, LENGTH(%s) + 1) AS UNSIGNED) DESC
            LIMIT 1
        """, (prefix + "%", prefix))

        if last:
            last_name = last[0][0]
            last_number = int(last_name.split('-')[-1])
            next_number = last_number + 1
        else:
            next_number = 1

        new_name = f"{prefix}{str(next_number).zfill(10)}"

        while frappe.db.exists("Marriage Certificate Registration", new_name):
            next_number += 1
            new_name = f"{prefix}{str(next_number).zfill(10)}"

        self.name = new_name


    # def validate_mandatory_fields(self):
    #     for df in self.meta.get("fields"):
    #         if df.reqd and not self.get(df.fieldname):
    #             frappe.throw(_(f"Mandatory field missing: <b>{df.label}</b>"))

    #     for df in self.meta.get("fields"):
    #         if df.fieldtype == "Table" and self.get(df.fieldname):
    #             for child in self.get(df.fieldname):
    #                 for cdf in child.meta.get("fields"):
    #                     if cdf.reqd and not child.get(cdf.fieldname):
    #                         frappe.throw(_(
    #                             f"Mandatory field missing in <b>{df.label}</b>: "
    #                             f"<b>{cdf.label}</b>"
    #                         ))

    # def validate_attachment(self):
    #     attachment_fields = [
    #         "bride_doc_attachment",
    #         "groom_doc_attachment",
    #         "venue_doc_attachment",
    #         "witness_one_doc_attachment",
    #         "witness_two_doc_attachment",
    #     ]

    #     for field in attachment_fields:
    #         invalid = next(
    #             (child for child in self.get(field, []) if child.mandatory and not child.attachment_action),
    #             None
    #         )
    #         if invalid:
    #             frappe.throw(
    #                 _("Please attach the following document: <b>{}</b>".format(invalid.attachment_type))
    #             )

    # def before_save(self):
    #     self.validate_mandatory_fields()
    #     self.validate_attachment()

    def validate(self):
        self.create_payment_demand()
        self.sms_for_pending()

    def after_insert(self):
        self.db_set("application_datetime", self.creation)

    def sms_for_pending(self):
        if self.workflow_state == "Pending":
            today_date = formatdate(frappe.utils.nowdate(), "mm-dd-yyyy")

            citizen_url = frappe.db.get_value("Website Settings", "Website Settings","custom_enp_citizen_url")

            message = (
                f"प्रिय नागरिक, विवाह पंजीयन हेतु आपका आवेदन क्र. "
                f"{self.name} दिनांक {today_date} को सफलतापूर्वक प्राप्त हो गया है। "
                f"अधिक जानकारी हेतु {citizen_url} पर क्लिक करें। "
                f"नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
            )

            mobiles = [self.bride_mobile_no, self.groom_mobile_no]
            mobiles = [m for m in mobiles if m]

            for mobile in mobiles:
                send_sms_otp(
                    mobile=mobile,
                    message=message,
                    template_id="1007998564438499586"
                )

    @frappe.whitelist()
    def insert_additional_certificate(self):
        updates = []

        for row in self.bride_doc_attachment:
            if self.bride_marital_status == "Divorcee" and "Divorce Certificate of Spouse" in row.attachment_type:
                row.mandatory = 1
                updates.append(dict(name=row.name, mandatory=row.mandatory))
            elif self.bride_marital_status == "Widow" and "Death Certificate of Spouse" in row.attachment_type:
                row.mandatory = 1
                updates.append(dict(name=row.name, mandatory=row.mandatory))
            elif self.bride_marital_status not in ["Divorcee", "Widow"] and (
                "Divorce Certificate of Spouse" in row.attachment_type
                or "Death Certificate of Spouse" in row.attachment_type
            ):
                row.mandatory = 0
                updates.append(dict(name=row.name, mandatory=row.mandatory))

        for row in self.groom_doc_attachment:
            if self.groom_marital_status == "Divorcee" and "Divorce Certificate of Spouse" in row.attachment_type:
                row.mandatory = 1
                updates.append(dict(name=row.name, mandatory=row.mandatory))
            elif self.groom_marital_status == "Widower" and "Death Certificate of Spouse" in row.attachment_type:
                row.mandatory = 1
                updates.append(dict(name=row.name, mandatory=row.mandatory))
            elif self.groom_marital_status not in ["Divorcee", "Widower"] and (
                "Divorce Certificate of Spouse" in row.attachment_type
                or "Death Certificate of Spouse" in row.attachment_type
            ):
                row.mandatory = 0
                updates.append(dict(name=row.name, mandatory=row.mandatory))

        return updates


    @frappe.whitelist()
    def mt_handler(self):
        updates = []
        if self.marriage_tradition == "Arya Samaj":
            for row in self.venue_doc_attachment:
                if row.attachment_type and "arya samaj" in row.attachment_type.lower():
                    row.mandatory = 1
                    updates.append(dict(name=row.name, mandatory=row.mandatory))
        else:
            for row in self.venue_doc_attachment:
                if row.attachment_type and "arya samaj" in row.attachment_type.lower():
                    row.mandatory = 0
                    updates.append(dict(name=row.name, mandatory=row.mandatory))
        return updates
    
    @frappe.whitelist()
    def affidavit_pastdays_handler(self):
        updates = []
        if not self.date_of_marriage:
            return
        if isinstance(self.date_of_marriage, str):
            dom = datetime.strptime(self.date_of_marriage, "%Y-%m-%d").date()
        else:
            dom = self.date_of_marriage

        today = datetime.today().date()
        total_days = (today - dom).days

        if total_days > 21:
            for row in self.venue_doc_attachment:
                if row.attachment_type and "oath" in row.attachment_type.lower():
                    row.mandatory = 1
                    updates.append(dict(name=row.name, mandatory=row.mandatory))
        else:
            for row in self.venue_doc_attachment:
                if row.attachment_type and "oath" in row.attachment_type.lower():
                    row.mandatory = 0
                    updates.append(dict(name=row.name, mandatory=row.mandatory))

        return updates
        

    @frappe.whitelist()
    def vt_handler(self):
        updates = []
        if self.venue_type == "House":
            for row in self.venue_doc_attachment:
                if row.attachment_type and "punchnama" in row.attachment_type.lower():
                    row.mandatory = 1
                    updates.append(dict(name=row.name, mandatory=row.mandatory))
        else:
            for row in self.venue_doc_attachment:
                if row.attachment_type and "punchnama" in row.attachment_type.lower():
                    row.mandatory = 0
                    updates.append(dict(name=row.name, mandatory=row.mandatory))

        if self.venue_type == "Marriage Garden":
            for row in self.venue_doc_attachment:
                if row.attachment_type and "marriage garden" in row.attachment_type.lower():
                    row.mandatory = 1
                    updates.append(dict(name=row.name, mandatory=row.mandatory))
        else:
            for row in self.venue_doc_attachment:
                if row.attachment_type and "marriage garden" in row.attachment_type.lower():
                    row.mandatory = 0
                    updates.append(dict(name=row.name, mandatory=row.mandatory))
        return updates

    def create_payment_demand(self):

        try:
            if self.workflow_state == "Approved":
                
                exists = frappe.db.exists("Marriage Certificate Demand", {"application_id": self.name})
                if exists:
                    return
                demand_doc = get_mapped_doc(
                    self.doctype,
                    self.name,
                    {
                        self.doctype: {
                            "doctype": "Marriage Certificate Demand"
                        }
                    }
                )

                today_date = datetime.today().date()
                rate_config = frappe.db.get_value('Marriage Amount Configuration', {'ulb_city_code': self.ulb_city_code}, 'name')
                if rate_config:
                    rate_data = frappe.get_all(
                        'Marriage Rate Mapping Table',
                        filters={
                            'parent': rate_config,
                            'valid_from': ('<=', today_date),
                            'valid_to': ('>=', today_date)
                        },
                        fields=['amount'],
                        limit_page_length=1
                    )
                demand_doc.static_amount = rate_data[0].amount
                demand_doc.total_amount = rate_data[0].amount
                self.total_amount = rate_data[0].amount
                demand_doc.application_id = self.name
                demand_doc.insert(ignore_permissions=True, ignore_mandatory=True)

        except Exception:
            pass

    @frappe.whitelist()
    def fetch_and_set_attachment_data(self, config_list):
        type_arrs = ['venue', 'bride', 'groom', 'witness_one', 'witness_two']
        for typ, parent in zip(type_arrs, config_list):

            attachment = frappe.get_all(
                "Marriage Certificate Attachment Table",
                filters={"parent": f"{parent}", "active": 1},
                fields=["attachment", "mandatory", "idx", "upload"],
                order_by="idx asc"
            )

            self.set(f"{typ}_doc_attachment", [])
            for record in attachment:
                # Skip spouse certificates during refresh
                if record.attachment in ["Divorce Certificate of Spouse", "Death Certificate of Spouse"]:
                    continue  

                self.append(f"{typ}_doc_attachment", {
                    "attachment_type": record.attachment,
                    "mandatory": record.mandatory,
                    "attachment_to_download": record.upload
                })



@frappe.whitelist()
def send_sms_otp(mobile, message, template_id):
    response = send_sms(
        recipient=mobile,
        message=message,
        template_id=template_id
    )
    return response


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
def get_or_generate_certificate_preview(document_name):
    try:
        existing_file = frappe.db.get_value("Marriage Certificate Registration", document_name, "file")
        if existing_file and '/' in existing_file:
            absolute_path = Path(frappe.get_site_path(), existing_file.lstrip('/'))
            if absolute_path.exists():
                return {"file_url": existing_file}
            else:
                delete_existing_file(existing_file)
                frappe.db.set_value("Marriage Certificate Registration", document_name, "file", "")


        _generate_marriage_certificate(
            template_path="citizen_services/templates/includes/marriage_pdf_templates/marriage_certificate.html",
            file_prefix="marriage_certificate",
        )

        new_file = frappe.db.get_value("Marriage Certificate Registration", document_name, "file")

        if new_file:
            return {"file_url": new_file}

        return {"file_url": None}

    except Exception as e:
        frappe.log_error(frappe.get_traceback(), "Certificate Preview Error")
        frappe.throw(f"Error generating certificate preview: {str(e)}")


@frappe.whitelist()
def generate_marriage_certificate():

    return _generate_marriage_certificate(
        template_path="citizen_services/templates/includes/marriage_pdf_templates/marriage_certificate.html",
        file_prefix="marriage_certificate",
    )    

def delete_existing_file(file_url: str):
    if not file_url:
        return

    files = frappe.get_all(
        "File",
        filters={
            "attached_to_doctype": "Marriage Certificate Registration",
            "file_url": file_url
        },
        pluck="name"
    )

    for file_name in files:
        frappe.delete_doc("File", file_name, ignore_permissions=True)



def _generate_marriage_certificate(template_path, file_prefix, old_files=None):
    try:
        base_url = frappe.utils.get_url()
        docname = frappe.form_dict.get("document_name")

        borderimage = f"{base_url}/assets/trade_license/ss.svg"
        logo_url = frappe.db.get_value("Website Settings", "Website Settings", "app_logo")
        logo_photo = f"{base_url}/{logo_url}"
        citizen_url = frappe.db.get_value("Website Settings", "Website Settings","custom_enp_citizen_url")
        qr_code_image = generate_qr_code(docname, citizen_url)
        language = frappe.form_dict.get("language")

        marriage_data = frappe.form_dict.get("marriage_data")

        old_files = frappe.form_dict.get("old_files") or "[]"

        old_files  = json.loads(old_files)

        if not marriage_data or not docname:
            frappe.throw(_("No data provided"))

        marriage_data = json.loads(marriage_data)

        doc_data = frappe.get_doc("Marriage Certificate Registration", docname)
        ulb_city = doc_data.ulb_city_code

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

        if int(getattr(doc_data, "is_old", 0) or 0) == 1:
            legacy_selected = old_files or []

            if len(legacy_selected) != 2:
                frappe.throw("Exactly 2 Legacy Photos must be selected (Bride & Groom).")

            groom_photo = _full(legacy_selected[0])
            bride_photo = _full(legacy_selected[1])


        else:
            groom_attachments = doc_data.groom_doc_attachment or []
            for child in groom_attachments:
                if child.attachment_action and "groom photograph" in child.attachment_type.lower():
                    groom_photo = _full(child.attachment_action)
                    break

            bride_attachments = doc_data.bride_doc_attachment or []
            for child in bride_attachments:
                if child.attachment_action and "bride photograph" in child.attachment_type.lower():
                    bride_photo = _full(child.attachment_action)
                    break

        if not groom_photo or not bride_photo:
            frappe.throw("Bride/Groom photos not found for certificate generation.")

        ulb_full_name = frappe.db.get_value("ULB", ulb_city, "ulb_name")
        ulb_name_in_hindi = frappe.db.get_value("ULB", ulb_city, "ulb_name_in_hindi")
        ulb_name = ""
        if ulb_full_name:
            ulb_name = ulb_full_name.split()[0]

        marriage_year = doc_data.date_of_marriage.year

        reg_no = f"{ulb_city}/{ulb_name}/{docname}/{marriage_year}"

        state_blurred_logo = frappe.db.get_value("Citizen Services Logo Utils", "Citizen Services Logo Utils", "state_logo")

        state_blurred_logo = f"{base_url}/{state_blurred_logo}"

        context = {
            "state_blurred_logo": state_blurred_logo,
            "groom_photo": groom_photo,
            "bride_photo": bride_photo,
            "reg_no": reg_no,
            "ulb_full_name": ulb_full_name.upper(),
            "ulb_name_in_hindi": ulb_name_in_hindi,
            "borderimage": borderimage,
            "logo_photo": logo_photo,
            "qr_code": qr_code_image,
            **marriage_data
        }

        html_content = frappe.render_template(
            template_path,
            context
        )

        current_language = frappe.local.lang

        if language:
            frappe.local.lang = current_language

        pdf_data = get_pdf(html_content)
        file_name = f"{file_prefix}_{docname}.pdf"

        saved_file = save_file(file_name, pdf_data, "Marriage Certificate Registration", docname, is_private=1)
        frappe.db.set_value("Marriage Certificate Registration", docname, "file", saved_file.file_url)

        return {
            "success": True,
            "file_url": saved_file.file_url
        }

    except Exception as ex:
        frappe.throw(f"Cannot create certificate due to: {str(ex)}")


@frappe.whitelist()
def get_old_marriage_attachments(docname):
    import frappe, os
    
    base_path = frappe.get_site_path("private", "files", "citizen_services", "marriage_certificate", "attachments")

    if not os.path.exists(base_path):
        return []

    matched_files = []
    for fname in os.listdir(base_path):
        if docname in fname:
            matched_files.append({
                "file_name": fname,
                "file_url": f"/private/files/citizen_services/marriage_certificate/attachments/{fname}",
                "mandatory": 1,
            })

    return matched_files


@frappe.whitelist()
def secure_old_attachment_download(docname: str, filename: str):
    import frappe, os, urllib.parse

    filename = urllib.parse.unquote(filename or "")

    base_path = frappe.get_site_path(
        "private", "files",
        "citizen_services", "marriage_certificate", "attachments"
    )

    path = os.path.join(base_path, filename)

    docname = (docname or "").lower()
    fname = (filename or "").lower()

    if not os.path.exists(path) or docname not in fname:
        frappe.throw("Not permitted", frappe.PermissionError)

    with open(path, "rb") as f:
        data = f.read()

    frappe.local.response.filename = filename
    frappe.local.response.filecontent = data
    frappe.local.response.type = "download"




@frappe.whitelist()
def view_certificate_url(file_url):
    return frappe.utils.get_url(file_url)


@frappe.whitelist()
def e_sign(doc):
    try:
        if isinstance(doc, str):
            doc = frappe.parse_json(doc)

        emudra_details = emudra_verification(
            doc.get("ulb_city_code"),
            doc.get("doctype"),
            doc.get("name"),
            "file"
        )
        return emudra_details, doc.get("name")

    except Exception as ex:
        frappe.throw(f"failed due to: {str(ex)}")


@frappe.whitelist()
def e_signed_file(docname,e_signed_file_url):
    try:
        doc = frappe.get_doc("Marriage Certificate Registration", docname)
        doc.e_signed = 1
        doc.file = e_signed_file_url
        doc.flags.ignore_permissions = True
        # doc.workflow_state = "Completed" // will be done in update_doc_function called after this
        doc.save(ignore_permissions=True, ignore_version=True)

    except Exception:
        frappe.throw(_("An error occurred during e-signing. Please contact support."))
