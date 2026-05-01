from __future__ import annotations
import frappe
from frappe.model.document import Document
from enp_integration.sms import send_sms
from frappe.utils import now_datetime
from typing import Optional, List, Dict, Any
from citizen_services.funeral_van.doctype.funeral_van.funeral_van import auto_fill_mandatory_na



class ApplicationforCitizenGrievance(Document):
    def validate(self):
        auto_fill_mandatory_na(self)

    # Lifecycle hook
    def before_save(self):
        status_field = None
        if hasattr(self, "workflow_state"):
            status_field = "workflow_state"
        elif hasattr(self, "status"):
            status_field = "status"
        else:
            return

        is_new_doc = self.is_new()

        # 3) get the new status value from the in-memory doc
        new_status = (self.get(status_field) or "").strip() or "Pending"

        # 4) If new document -> append initial log row (creator)
        if is_new_doc:
            level = self.get_log_level()
            user = frappe.session.user
            if not self._has_recent_similar_log(level, new_status, user):
                self.append_log(level, new_status, user)
            return

        try:
            old_status = frappe.db.get_value(self.doctype, self.name, status_field) or ""
        except Exception:
            return

        if str(old_status).strip() != str(new_status).strip():
            level = self.get_log_level()
            user = frappe.session.user
            if not self._has_recent_similar_log(level, new_status, user):
                self.append_log(level, new_status, user)

    # Append a child row to log_details
    def append_log(self, level: str, status: str, approve_id: str, dt: Optional[str] = None):
        if not dt:
            dt = now_datetime()

        self.append("log_details", {
            "level": level,
            "status": status,
            "approve_id": approve_id,
            "datetime": dt
        })

    # Check duplicate: memory-first, DB fallback
    def _has_recent_similar_log(self, level: str, status: str, approve_id: str) -> bool:
        try:
            # 1) in-memory child rows (preferred)
            if getattr(self, "log_details", None):
                last = self.log_details[-1]
                if last and str(last.level) == str(level) and str(last.status) == str(status) and str(last.approve_id) == str(approve_id):
                    return True

            # 2) DB fallback: check last child row for this parent
            # Child Doctype assumed: "Grievance logs" (change if yours differs)
            last_rows = frappe.db.get_all(
                "Grievance logs",
                filters={"parent": self.name},
                fields=["level", "status", "approve_id"],
                order_by="creation desc",
                limit_page_length=1,
            )
            if last_rows:
                last = last_rows[0]
                if str(last.get("level")) == str(level) and str(last.get("status")) == str(status) and str(last.get("approve_id")) == str(approve_id):
                    return True

            return False
        except Exception:
            return False


    def is_citizen_request(self) -> bool:
        try:
            req = getattr(frappe, "request", None) or getattr(frappe.local, "request", None)
            if not req:
                return False

            headers = req.headers or {}

            # Condition 1: Third-party includes Bearer Token
            auth = headers.get("Authorization", "")
            if auth.startswith("Bearer "):
                return True

            # Condition 2: Frappe local requests use session cookie `sid`
            cookie = headers.get("Cookie", "")
            if "sid=" in cookie:
                return False

            # Condition 3: Third-party Origin is different domain/subdomain
            origin = headers.get("Origin", "")
            if origin and "uatctz.uatenagarpalika.in" in origin:
                return True

            # Condition 4: missing Frappe csrf token → external request
            if not headers.get("X-Frappe-Csrf-Token"):
                return True

        except Exception:
            pass

        return False

    def get_log_level(self) -> str:
        if self.is_citizen_request():
            return "Applied By Citizen"

        return self.get_role_label_for_user(frappe.session.user)


    def get_role_label_for_user(self, user: str) -> str:
        role_map: Dict[str, str] = {
            "Grievance Clerk": "Clerk Verification",
            "Grievance CMO": "CMO Verification",
            "Administrator": "Admin Review"
        }

        try:
            roles: List[str] = frappe.get_roles(user) or []
        except Exception:
            roles = []

        for r in roles:
            if r in role_map:
                return role_map[r]

        if roles:
            return f"{roles[0]} Verification"

        return "System Verification"
    
    def on_update(self):
        if not self.workflow_state:
            return

        var_name = self.name
        var_date = now_datetime().strftime("%d-%m-%Y")
        mobile = self.mobile_number

        if self.workflow_state == "Pending":
            message = f"प्रिय नागरिक, आपकी शिकायत क्र. {var_name} दिनांक {var_date} को म.प्र. ई-नगरपालिका पोर्टल पर सफलतापूर्वक प्राप्त हो गया है। नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
            template_id = "'1007330445030318670"

        elif self.workflow_state == "Forwarded to CMO":
            message = f"प्रिय नागरिक,आपकी शिकायत क्र. {var_name} के संबंध में कार्य प्रगति पर है। नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
            template_id = "1007003564589742703"

        elif self.workflow_state == "Closed":
            message = f"प्रिय नागरिक, आपकी शिकायत क्र. {var_name} का समाधान कर दिया गया है। नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
            template_id = "1007833736308282279"

        elif self.workflow_state == "Rejected":
            message = f"प्रिय नागरिक, आपकी शिकायत क्र. को close कर दिया गया है| कारण: {self.remark} | अधिक जानकारी हेतु {var_name} पर क्लिक करें। नगरीय विकास एवं आवास विभाग, म.प्र. शासन द्वारा सूचनार्थ|"
            template_id = "1007629289947345100"

        # Send SMS
        print("SMS:", message)
        send_sms_otp(mobile, message, template_id)

@frappe.whitelist()
def get_subtypes_for_type(doctype, txt, searchfield, start, page_len, filters):
    # filters comes as JSON string → convert to dict

    complaint_type = filters.get("complaint_type")
    is_hindi = int(filters.get("is_hindi"))

    if not complaint_type:
        return []

    subtypes = frappe.get_all(
        "Grievance Sub Type",
        filters={"complaint_type": complaint_type, "is_hindi": is_hindi},
        fields=["name", "sub_type_description"],
    )

    # Return format required by search_link
    return [
        [
            d.get("name"),
            d.get("sub_type_description")
        ]
        for d in subtypes
    ]


@frappe.whitelist()
def get_types(doctype, txt, searchfield, start, page_len, filters):
    is_hindi = int(filters.get("is_hindi"))

    types = frappe.get_all(
        "Grievance Complaint Type",
        filters={"is_hindi": is_hindi},
        fields=["name", "complaint_type_description"],
    )

    return [
        [
            d.get("name"),
            d.get("complaint_type_description")
        ]
        for d in types
    ]


@frappe.whitelist()
def send_sms_otp(mobile, message, template_id):
    response = send_sms(
        recipient=mobile,
        message=message,
        template_id=template_id
    )
    return response
