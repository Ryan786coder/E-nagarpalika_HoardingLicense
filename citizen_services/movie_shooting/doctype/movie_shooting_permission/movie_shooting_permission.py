# Copyright (c) 2025, SRIT and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.model.document import Document
from frappe.model.mapper import get_mapped_doc
from enp_integration.emudra import emudra_verification


import json
import qrcode
import base64
from io import BytesIO
from datetime import datetime, date
from pathlib import Path
from frappe.utils import today, formatdate
from frappe.utils.pdf import get_pdf
from enp_integration.sms import send_sms
from frappe.utils.file_manager import save_file



class MovieShootingPermission(Document):

    def validate(self):
        # self.validate_attachment()
        self.sms_for_pending()

    def sms_for_pending(self):
        if self.workflow_state == "Pending":
            citizen_url = frappe.db.get_value("Website Settings", "Website Settings","custom_enp_citizen_url")

            message = (
                f"फ़िल्म शूटिंग की अनुमति हेतु आपका आवेदन क्र. "
                f"{self.name} दिनांक {citizen_url} को म.प्र. ई-नगरपालिका पोर्टल पर सफलतापूर्वक प्राप्त हो गया है। "
                f"नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
            )

            send_sms_otp(
                mobile=self.poc_mobile_no,
                message=message,
                template_id="1007998564438499586"
            )


    def create_payment_demand(self):

        try:
            if self.workflow_state == "Payment Pending":
                
                exists = frappe.db.exists("Movie Shooting Demand", {"application_id": self.name})
                if exists:
                    return
                demand_doc = get_mapped_doc(
                    self.doctype,
                    self.name,
                    {
                        self.doctype: {
                            "doctype": "Movie Shooting Demand"
                        }
                    },
                    ignore_permissions=True
                )
                demand_doc.permission_charges = self.permission_charges
                demand_doc.other_charges = self.other_charges
                demand_doc.total_amount = self.permission_charges + self.other_charges
                demand_doc.application_id = self.name
                demand_doc.insert(ignore_permissions=True, ignore_mandatory=True)

        except Exception:
            pass


    def autoname(self):
        year_suffix = frappe.utils.now_datetime().strftime('%y') 
        prefix = f"MV-{year_suffix}-"

        last = frappe.db.sql(f"""
            SELECT name FROM `tabMovie Shooting Permission`
            WHERE name LIKE %s
            ORDER BY CAST(SUBSTRING(name, LENGTH(%s) + 1) AS UNSIGNED) DESC
            LIMIT 1
        """, (prefix + "%", prefix))

        if last:
            last_name = last[0][0]
            last_number_part = last_name.split('-')[-1]
            last_number = int(last_number_part)
            next_number = last_number + 1
        else:
            next_number = 1

        new_name = f"{prefix}{str(next_number).zfill(10)}"

        while frappe.db.exists("Movie Shooting Permission", new_name):
            next_number += 1
            new_name = f"{prefix}{str(next_number).zfill(10)}"

        self.name = new_name


    # def validate_attachment(self):
    #     attachment_fields = [
    #         "applicant_doc_attachment",
    #         "route_doc_attachment",
    #         "explosive_doc_attachment",
    #         "noise_doc_attachment",
    #         "app_doc_attachment",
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

    @frappe.whitelist()
    def fetch_and_set_attachment_data(self, config_list):
        type_arrs = ['applicant', 'route', 'explosive', 'noise', 'app']
        for typ, parent in zip(type_arrs, config_list):

            attachment = frappe.get_all(
                "Movie Shooting Attachment Table",
                filters={"parent": f"{parent}", "active": 1},
                fields=["attachment", "mandatory", "idx", "attachment_action"],
                order_by="idx asc"
            )

            self.set(f"{typ}_doc_attachment", [])
            for record in attachment:

                self.append(f"{typ}_doc_attachment", {
                    "attachment_type": record.attachment,
                    "mandatory": record.mandatory,
                    "attachment_to_download": record.attachment_action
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
    citizen_url = f"{base_url}/moviecertificateqr?application_id={app_no}" 
    qr = qrcode.QRCode(version=1, box_size=10, border=4)
    qr.add_data(citizen_url)
    qr.make(fit=True)
    img = qr.make_image(fill='black', back_color='white')
    buffer = BytesIO()
    img.save(buffer, format="PNG")
    img_str = base64.b64encode(buffer.getvalue()).decode("utf-8")
    return f"data:image/png;base64,{img_str}"


@frappe.whitelist()
def preview_download_movie_certificate(docname, is_preview=False):
    try:
        if not docname:
            frappe.throw("No document name provided")

        base_url = frappe.utils.get_url()
        doc = frappe.get_doc("Movie Shooting Permission", docname)

        borderimage = f"{base_url}/assets/trade_license/ss.svg"
        logo_url = frappe.db.get_value("Website Settings", "Website Settings", "app_logo")
        logo_photo = f"{base_url}/{logo_url}"
        citizen_url = frappe.db.get_value(
            "Website Settings", "Website Settings", "custom_enp_citizen_url"
        )

        qr_code_image = generate_qr_code(docname, citizen_url)

        ulb_name = frappe.db.get_value("ULB", doc.ulb_city_code, "ulb_name")
        ulb_short = ulb_name.split()[0]

        year = frappe.utils.nowdate()[:4]
        certificate_number = f"{doc.ulb_city_code}/{ulb_short}/{docname}/{year}"

        applicant_name = " ".join(
            p for p in [
                doc.applicant_first_name,
                doc.applicant_middle_name,
                doc.applicant_last_name
            ] if p
        )

        camera_logo = frappe.db.get_value(
            "Citizen Services Logo Utils",
            "Citizen Services Logo Utils",
            "movie_logo"
        )
        camera_logo = f"{base_url}/{camera_logo}"

        context = {
            "camera_logo": camera_logo,
            "doc": doc,
            "ulb_name": ulb_name,
            "logo_photo": logo_photo,
            "qr_code": qr_code_image,
            "issued_date": frappe.utils.formatdate(frappe.utils.today()),
            "borderimage": borderimage,
            "year_period": f"{int(year)-1}-{year}",
            "applicant_name": applicant_name,
            "certificate_number": certificate_number,
        }

        html = frappe.render_template(
            "citizen_services/templates/includes/movie_pdf_templates/movie_shooting_certificate.html",
            context,
        )

        pdf = get_pdf(html)

        if is_preview:
            frappe.local.response.filename = f"Movie_Shooting_{docname}.pdf"
            frappe.local.response.filecontent = pdf
            frappe.local.response.type = "pdf"
            frappe.local.response.headers = {
                "Content-Disposition": f"inline; filename=Movie_Shooting_{docname}.pdf"
            }
            return

        file = save_file(
            f"MV_{docname}.pdf",
            pdf,
            "Movie Shooting Permission",
            docname,
            is_private=1,
        )
        frappe.db.set_value("Movie Shooting Permission", docname, "file", file.file_url)

        return {"success": True, "file_url": file.file_url}

    except Exception as e:
        frappe.throw(str(e))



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
        doc = frappe.get_doc("Movie Shooting Permission", docname)
        doc.e_signed = 1
        doc.file = e_signed_file_url
        doc.flags.ignore_permissions = True
        # doc.workflow_state = "Completed" // will be done in update_doc_function called after this
        doc.save(ignore_permissions=True, ignore_version=True)

    except Exception:
        frappe.throw(_("An error occurred during e-signing. Please contact support."))