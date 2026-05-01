import json
import frappe
from frappe.utils import now
from frappe import _
from frappe.model.workflow import apply_workflow
from frappe.utils import formatdate


from citizen_services.marriage_certificate.doctype \
    .marriage_certificate_registration.marriage_certificate_registration \
    import send_sms_otp


def generate_vkyc_hash(regid):
    child_fields = ["bride_vkyc_details", "groom_vkyc_details"]
    return [
        1 + frappe.db.count("Marriage VKYC Child", filters={'parent': regid, 'parentfield': field})
        for field in child_fields
    ]

def upsert_vkyc_details(response):

    if isinstance(response, str):
        response = json.loads(response)

    reqid = response.get("RequestId").split('-')[0]

    parent_doc = frappe.get_doc("Marriage Certificate Registration", reqid)

    field_map = {
        "requestid": "RequestId",
        "status": "Status",
        "videourl": "VideoURL",
        "photourl": "PhotoURL",
        "identitydocumenturl": "IdentityDocumentURL",
        "namepercentage": "NamePercentage",
        "dobpercentage": "DOBPercentage",
        "facepercentage": "FacePercentage",
        "statementpercentage": "StatementPercentage"
    }

    child_data = {field_map[k]: v for k, v in response.items() if k in field_map}

    child_table_fieldname = (
        "bride_vkyc_details" if response.get("RequestId").split('-')[1].lower() == "bd"
        else "groom_vkyc_details"
    )

    parent_doc.append(child_table_fieldname, child_data)

    # Here validate the success and check the boxes and move the workflow forward

    apply_workflow(parent_doc, "Approve")
    parent_doc.reload()
    parent_doc.save(ignore_permissions=True)


@frappe.whitelist()
def get_action(doctype,docname):
    from frappe.model.workflow import get_transitions

    doc = frappe.get_doc(doctype, docname)
    transitions = get_transitions(doc)
    actions = []
    for row in transitions:
        actions.append(row.get("action"))
    return actions


@frappe.whitelist()
def update_document_status(
    doctype,
    doc_name,
    action,
    attachment=None,
    remarks=None,
    current_status=None,
):
    from frappe.model.workflow import apply_workflow

    if not remarks:
        frappe.throw(_("Remarks required for updation"))

    doc = frappe.get_doc(doctype, doc_name)
    apply_workflow(doc, action)
    doc.reload()
    doc.append(
        "approval_attachment",
        {
            "attachment": attachment,
            "remark": remarks,
            "action_by": frappe.session.user,
            "submittedcomment_datetime": now(),
            "status": action,
            "verification_type": doc.workflow_state,
        },
    )
    doc.save(ignore_permissions=True)

@frappe.whitelist()
def append_attachment_data(
        docname,
        venue_attachments,
        bride_attachments,
        groom_attachments,
        witness_one_attachments,
        witness_two_attachments
    ):
    try:
        doc = frappe.get_doc("Marriage Certificate Registration", docname)

        venue_attachments = json.loads(venue_attachments) if isinstance(venue_attachments, str) else venue_attachments
        bride_attachments = json.loads(bride_attachments) if isinstance(bride_attachments, str) else bride_attachments
        groom_attachments = json.loads(groom_attachments) if isinstance(groom_attachments, str) else groom_attachments
        witness_one_attachments = json.loads(witness_one_attachments) if isinstance(witness_one_attachments, str) else witness_one_attachments
        witness_two_attachments = json.loads(witness_two_attachments) if isinstance(witness_two_attachments, str) else witness_two_attachments


        for attachment in venue_attachments:
            for child in doc.get("venue_doc_attachment") or []:
                if child.attachment_type == attachment.get("attachment_type"):
                    child.action = attachment.get("action")
                    child.approver_remarks = attachment.get("approver_remarks")

        for attachment in bride_attachments:
            for child in doc.get("bride_doc_attachment") or []:
                if child.attachment_type == attachment.get("attachment_type"):
                    child.action = attachment.get("action")
                    child.approver_remarks = attachment.get("approver_remarks")

        for attachment in groom_attachments:
            for child in doc.get("groom_doc_attachment") or []:
                if child.attachment_type == attachment.get("attachment_type"):
                    child.action = attachment.get("action")
                    child.approver_remarks = attachment.get("approver_remarks")

        for attachment in witness_one_attachments:
            for child in doc.get("witness_one_doc_attachment") or []:
                if child.attachment_type == attachment.get("attachment_type"):
                    child.action = attachment.get("action")
                    child.approver_remarks = attachment.get("approver_remarks")

        for attachment in witness_two_attachments:
            for child in doc.get("witness_two_doc_attachment") or []:
                if child.attachment_type == attachment.get("attachment_type"):
                    child.action = attachment.get("action")
                    child.approver_remarks = attachment.get("approver_remarks")

        doc.save(ignore_permissions=True)
        return {"message": "Data updated successfully"}

    except Exception as e:
        return {
            "status": "error",
            "message": "An error occurred while appending attachments.",
            "error_details": str(e)
        }


@frappe.whitelist()
def append_movie_attachment_data(
        docname,
        applicant_attachments,
        route_attachments,
        explosive_attachments,
        noise_attachments,
        app_attachments
    ):
    try:
        doc = frappe.get_doc("Movie Shooting Permission", docname)

        applicant_attachments = json.loads(applicant_attachments) if isinstance(applicant_attachments, str) else applicant_attachments
        route_attachments = json.loads(route_attachments) if isinstance(route_attachments, str) else route_attachments
        explosive_attachments = json.loads(explosive_attachments) if isinstance(explosive_attachments, str) else explosive_attachments
        noise_attachments = json.loads(noise_attachments) if isinstance(noise_attachments, str) else noise_attachments
        app_attachments = json.loads(app_attachments) if isinstance(app_attachments, str) else app_attachments


        for attachment in applicant_attachments:
            for child in doc.get("applicant_doc_attachment") or []:
                if child.attachment_type == attachment.get("attachment_type"):
                    child.action = attachment.get("action")
                    child.approver_remarks = attachment.get("approver_remarks")

        for attachment in route_attachments:
            for child in doc.get("route_doc_attachment") or []:
                if child.attachment_type == attachment.get("attachment_type"):
                    child.action = attachment.get("action")
                    child.approver_remarks = attachment.get("approver_remarks")

        for attachment in explosive_attachments:
            for child in doc.get("explosive_doc_attachment") or []:
                if child.attachment_type == attachment.get("attachment_type"):
                    child.action = attachment.get("action")
                    child.approver_remarks = attachment.get("approver_remarks")

        for attachment in noise_attachments:
            for child in doc.get("noise_doc_attachment") or []:
                if child.attachment_type == attachment.get("attachment_type"):
                    child.action = attachment.get("action")
                    child.approver_remarks = attachment.get("approver_remarks")

        for attachment in app_attachments:
            for child in doc.get("app_doc_attachment") or []:
                if child.attachment_type == attachment.get("attachment_type"):
                    child.action = attachment.get("action")
                    child.approver_remarks = attachment.get("approver_remarks")

        doc.save(ignore_permissions=True)
        return {"message": "Data updated successfully"}

    except Exception as e:
        return {
            "status": "error",
            "message": "An error occurred while appending attachments.",
            "error_details": str(e)
        }
    

@frappe.whitelist()
def mv_update_document_status(
    doctype,
    doc_name,
    action,
    attachment=None,
    remarks=None,
    current_status=None,
    permission_charges=None,
    other_charges=None
):
    from frappe.model.workflow import apply_workflow

    if not remarks:
        frappe.throw(_("Remarks required for updation"))

    doc = frappe.get_doc(doctype, doc_name)

    apply_workflow(doc, action)
    doc.reload()

    if permission_charges and other_charges:
        doc.permission_charges = int(permission_charges)
        doc.other_charges = int(other_charges)
        doc.total_amount = int(permission_charges) + int(other_charges)

    doc.append(
        "approval_attachment",
        {
            "attachment": attachment,
            "remark": remarks,
            "action_by": frappe.session.user,
            "submittedcomment_datetime": now(),
            "status": doc.workflow_state,
            "verification_type": doc.workflow_state,
        },
    )

    doc.save(ignore_permissions=True)

    if doc.workflow_state == "Payment Pending":
        doc.create_payment_demand()

    if doc.workflow_state == "Rejected":
        mv_send_rejection_sms_to_applicant(doc, remarks)
    elif doc.workflow_state == "Payment Pending":
        mv_send_approved_sms_to_applicant(doc)
    elif doc.workflow_state == "Completed":
        mv_send_certificate_download_sms_to_applicant(doc)

def mv_send_approved_sms_to_applicant(doc):

    citizen_url = frappe.db.get_value("Website Settings", "Website Settings","custom_enp_citizen_url")


    message = (
        f"फ़िल्म शूटिंग की अनुमति हेतु आपके आवेदन क्र. {doc.name} का सत्यापन पूर्ण कर लिया गया है| "
        f"कृप्या सेवा प्राप्ति हेतु अनिवार्य शुल्क राशि रु {citizen_url} का भुगतान करने हेतु {doc.total_amount} पर क्लिक करें। "
        f"नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
    )

    send_sms_otp(
        mobile=doc.applicant_mobile_number,
        message=message,
        template_id="1007935790840520597"
    )

def mv_send_certificate_download_sms_to_applicant(doc):

    date_str = formatdate(doc.creation, "dd-MM-yyyy")

    message = (
        f"फ़िल्म शूटिंग की अनुमति हेतु आपके आवेदन क्र. "
        f"{doc.name} के संबंध में दिनांक {date_str} को कार्यवाही पूर्ण की गयी है| "
        f"नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
    )

    send_sms_otp(
        mobile=doc.applicant_mobile_number,
        message=message,
        template_id="1007935790840520597"
    )

def mv_send_rejection_sms_to_applicant(doc, remarks):

    citizen_url = frappe.db.get_value("Website Settings", "Website Settings","custom_enp_citizen_url")

    message = (
        f"फ़िल्म शूटिंग की अनुमति हेतु आपके आवेदन क्र. {doc.name}, को निरस्त किया जाता है। "
        f"कारण:{remarks}|  अधिक जानकारी हेतु {citizen_url} पर क्लिक करें। "
        f"नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
    )

    send_sms_otp(
        mobile=doc.applicant_mobile_number,
        message=message,
        template_id="1007178344070215974"
    )

    
@frappe.whitelist()
def fs_update_document_status(
    doctype,
    doc_name,
    action,
    attachment=None,
    remarks=None,
    current_status=None,
):
    from frappe.model.workflow import apply_workflow

    if not remarks:
        frappe.throw(_("Remarks required for updation"))

    doc = frappe.get_doc(doctype, doc_name)
    apply_workflow(doc, action)
    doc.append(
        "approval_attachment",
        {
            "attachment": attachment,
            "remark": remarks,
            "action_by": frappe.session.user,
            "submittedcomment_datetime": now(),
            "status": doc.workflow_state,
            "verification_type": doc.workflow_state,
        },
    )
    if doc.workflow_state == "Rejected":
        send_rejection_sms_to_applicant(doc)
    elif doc.workflow_state == "Resubmission":
        send_resubmission_sms_to_applicant(doc)
    elif doc.workflow_state == "Approved":
        send_approved_sms_to_applicant(doc)
    elif doc.workflow_state == "Completed":
        send_certificate_download_sms_to_applicant(doc)
    
    doc.save(ignore_permissions=True)



def send_approved_sms_to_applicant(doc):

    citizen_url = frappe.db.get_value("Website Settings", "Website Settings","custom_enp_citizen_url")

    message = (
        f"प्रिय नागरिक, आपके विवाह पंजीयन आवेदन क्र. {doc.name} में "
        f"संलग्न समस्त दस्तावेज का सत्यापन पूर्ण कर लिया गया है| "
        f"कृप्या प्रमाण-पत्र जारी करने हेतु अनिवार्य शुल्क राशि रु {doc.total_amount} "
        f"का भुगतान करने हेतु {citizen_url} पर क्लिक करें। "
        f"नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
    )

    mobiles = [doc.bride_mobile_no, doc.groom_mobile_no]
    mobiles = [m for m in mobiles if m]

    for mobile in mobiles:
        send_sms_otp(
            mobile=mobile,
            message=message,
            template_id="1007276604819836552"
        )

def send_rejection_sms_to_applicant(doc):
    
    date_str = formatdate(doc.creation, "dd-MM-yyyy")

    citizen_url = frappe.db.get_value("Website Settings", "Website Settings","custom_enp_citizen_url")

    message = (
        f"प्रिय नागरिक, विवाह पंजीयन हेतु आपका आवेदन क्र. {doc.name} दिनांक {date_str} "
        f"को दस्तावेज सत्यापित नहीं होने के कारण निरस्त किया गया है। अधिक जानकारी हेतु "
        f"{citizen_url} पर क्लिक करें। नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
    )

    mobiles = [doc.bride_mobile_no, doc.groom_mobile_no]
    mobiles = [m for m in mobiles if m]

    for mobile in mobiles:
        send_sms_otp(
            mobile=mobile,
            message=message,
            template_id="1007276604819836552"
        )


def send_resubmission_sms_to_applicant(doc):
 
    if not doc.bride_mobile_no:
        return
 
    message = (
        f"प्रिय नागरिक, विवाह पंजीयन हेतु आपका आवेदन क्र. {doc.name} दिनांक {doc.name} "
        f"को दस्तावेज सत्यापित नहीं होने के कारण निरस्त किया गया है। अधिक जानकारी हेतु "
        f"{doc.name} पर क्लिक करें। नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
    )

    mobiles = [doc.bride_mobile_no, doc.groom_mobile_no]
    mobiles = [m for m in mobiles if m]

    for mobile in mobiles:
        send_sms_otp(
            mobile=mobile,
            message=message,
            template_id="1007276604819836552"
        )
 
 
def send_certificate_download_sms_to_applicant(doc):

    if not doc.bride_mobile_no:
        return
    
    citizen_url = frappe.db.get_value("Website Settings", "Website Settings","custom_enp_citizen_url")
 
    message = (
        f"प्रिय नागरिक, आपके विवाह पंजीयन आवेदन क्र. {doc.name} "
        f"संबंधी डिजिटली हस्ताक्षरित प्रमाण-पत्र जारी कर दिया गया है। "
        f"कृपया प्रमाण-पत्र डाउनलोड करने हेतु {citizen_url} पर क्लिक करें। "
        f"नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
    )

    mobiles = [doc.bride_mobile_no, doc.groom_mobile_no]
    mobiles = [m for m in mobiles if m]

    for mobile in mobiles:
        send_sms_otp(
            mobile=mobile,
            message=message,
            template_id="1007276604819836552"
        )
