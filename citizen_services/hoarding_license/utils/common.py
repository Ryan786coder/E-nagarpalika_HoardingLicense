import frappe
from frappe.utils.pdf import get_pdf
from frappe import _
from frappe.utils import getdate, today,nowdate 
import qrcode
import base64
from io import BytesIO
from erpnext.accounts.utils import get_fiscal_year
import re
import json
from frappe.utils.file_manager import save_file
from enp_integration.sms import send_sms

def hoarding_log_error(method=None, error=None, ulb = None,hoarding_id=None, error_title= "Method",request_data=None):
	"""Log error to Hoarding Error Log"""
	hoarding_log_error = frappe.get_doc(
        doctype="Hoarding Error Log",
        error=error,
        method=method,
        ulb=ulb,
        hoarding_license=hoarding_id,
        error_title=error_title,
        request_data=request_data
	)

	hoarding_log_error.flags.ignore_permissions = True
	hoarding_log_error.insert()
	frappe.db.commit()