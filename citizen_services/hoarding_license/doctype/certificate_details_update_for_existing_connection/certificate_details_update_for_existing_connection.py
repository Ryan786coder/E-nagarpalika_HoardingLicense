# Copyright (c) 2026, SRIT and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe.utils import getdate, add_years, today

class CertificateDetailsUpdateforExistingConnection(Document):
		pass


@frappe.whitelist()
def update_child_table():
    # Get all approved master records
    masters = frappe.get_all(
        "Hoarding Non Company License Master",
        filters={"hod_approve": 1},
        fields=[
            "name",
            "connection_date",
            "esigned_certificate_url",
            "ulb",
            "owner"
        ]
    )

    current_date = getdate(today())

    for master in masters:
        if not master.connection_date:
            continue

        doc = frappe.get_doc("Hoarding Non Company License Master", master.name)

        # Skip if child table already has rows
        if doc.table_wsxu:
            continue

        connection_date = getdate(master.connection_date)

        # Calculate end_date (3 years from connection_date)
        end_date = add_years(connection_date, 3)

        # Certificate year format (e.g., 2026-29)
        start_year = connection_date.year
        end_year = start_year + 3
        certificate_year = f"{start_year}-{str(end_year)[-2:]}"

        # Status Logic
        if end_date < current_date:
            certificate_status = "Expired"
            deleted = 1
        else:
            certificate_status = "Active"
            deleted = 0

        # Append only since child table is empty
        doc.append("table_wsxu", {
            "issue_date": connection_date,
            "end_date": end_date,
            "certificate_with_signature": master.esigned_certificate_url,
            "ulb": master.ulb,
            "signed_by": master.owner,
            "certificate_year": certificate_year,
            "certificate_status": certificate_status,
            "deleted": deleted
        })

        doc.save(ignore_permissions=True)

    frappe.db.commit()

    return "Updated Successfully"