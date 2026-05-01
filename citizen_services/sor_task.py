from citizen_services.utils.auto_reject import auto_reject_unpaid_applications


def auto_reject_jobs():
    DOCTYPES = [
        "Septic Sewerage Application",
        "Request For Mobile Toilet",
        "Request for Water Tanker Supply",
        "Request for Litter Collection",
        "Request for Debris Collection",
        "Request for Fire Extinguisher",
    ]

    for doctype in DOCTYPES:
        auto_reject_unpaid_applications(
            doctype=doctype,
            date_field="service_required_date",
        )
