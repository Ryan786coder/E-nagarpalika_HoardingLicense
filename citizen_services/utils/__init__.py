import frappe
from frappe.utils import today

from enp_integration.sms import send_sms


@frappe.whitelist()
def create_payment_request(
    payment_type,
    mobile_no,
    amount,
    customer_name=None,
    email=None,
    document_type=None,
    document_name=None,
    ref_document=None,
    ref_name=None,
):
    request_doc = frappe.new_doc("ENP Payment Request")
    request_doc.payment_type = payment_type
    request_doc.full_name = customer_name or ''
    request_doc.phone = mobile_no
    request_doc.email = email
    request_doc.amount = amount
    request_doc.razorpay_type = "Payment Link"
    request_doc.date = today()
    request_doc.purpose = "Cashdesk"
    request_doc.document_type = document_type
    request_doc.document_name = document_name
    request_doc.ref_document = ref_document
    request_doc.ref_name = ref_name
    request_doc.source = "ERP ULB"
    request_doc = request_doc.insert(ignore_permissions=True)
    msg = (
        f"Dear citizen,Your {ref_document} service amount {amount} is dues. "
        f"Kindly make payment to avoid penalty. "
        f"Please visit nagar nigam office or Click to pay: {request_doc.payment_link} Thanks MP-Enagarpalika"
        )
    send_sms(mobile_no, msg, "1007335270269737159")
    return request_doc.name


@frappe.whitelist()
def payment_status_check(request_id):
    enp_request_doc = frappe.get_doc("ENP Payment Request", request_id)
    if enp_request_doc.status == "Completed":
        return enp_request_doc
    elif enp_request_doc.status == "Failed":
        return enp_request_doc
    else:
        return enp_request_doc