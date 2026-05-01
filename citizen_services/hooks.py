app_name = "citizen_services"
app_title = "Citizen Services"
app_publisher = "SRIT"
app_description = "Citizen Services Development"
app_email = "info@sritindia.com"
app_license = "mit"

# Apps
# ------------------

# required_apps = []

# Each item in the list will be shown as an app in the apps page
# add_to_apps_screen = [
# 	{
# 		"name": "citizen_services",
# 		"logo": "/assets/citizen_services/logo.png",
# 		"title": "Citizen Services",
# 		"route": "/citizen_services",
# 		"has_permission": "citizen_services.api.permission.has_app_permission"
# 	}
# ]

# Includes in <head>
# ------------------

# include js, css files in header of desk.html
# app_include_css = "/assets/citizen_services/css/citizen_services.css"
app_include_js = [
    "/assets/citizen_services/js/citizen_services.bundle.js", 
    "/assets/citizen_services/js/attachment_override.js",
    "/assets/citizen_services/js/common_validation.js",
    "/assets/citizen_services/js/workspace_sidebar_override.js"
]
# app_include_js = "/assets/citizen_services/js/citizen_services.js"

# include js, css files in header of web template
# web_include_css = "/assets/citizen_services/css/citizen_services.css"
# web_include_js = "/assets/citizen_services/js/citizen_services.js"

# include custom scss in every website theme (without file extension ".scss")
# website_theme_scss = "citizen_services/public/scss/website"

# include js, css files in header of web form
# webform_include_js = {"doctype": "public/js/doctype.js"}
# webform_include_css = {"doctype": "public/css/doctype.css"}

# include js in page
# page_js = {"page" : "public/js/file.js"}

# include js in doctype views
# doctype_js = {"doctype" : "public/js/doctype.js"}
# doctype_list_js = {"doctype" : "public/js/doctype_list.js"}
# doctype_tree_js = {"doctype" : "public/js/doctype_tree.js"}
# doctype_calendar_js = {"doctype" : "public/js/doctype_calendar.js"}

# Svg Icons
# ------------------
# include app icons in desk
# app_include_icons = "citizen_services/public/icons.svg"

# Home Pages
# ----------

# application home page (will override Website Settings)
# home_page = "login"

# website user home page (by Role)
# role_home_page = {
# 	"Role": "home_page"
# }

# Generators
# ----------

# automatically create page for each record of this doctype
# website_generators = ["Web Page"]

# Jinja
# ----------

# add methods and filters to jinja environment
# jinja = {
# 	"methods": "citizen_services.utils.jinja_methods",
# 	"filters": "citizen_services.utils.jinja_filters"
# }

# Installation
# ------------

# before_install = "citizen_services.install.before_install"
# after_install = "citizen_services.install.after_install"

# Uninstallation
# ------------

# before_uninstall = "citizen_services.uninstall.before_uninstall"
# after_uninstall = "citizen_services.uninstall.after_uninstall"

# Integration Setup
# ------------------
# To set up dependencies/integrations with other apps
# Name of the app being installed is passed as an argument

# before_app_install = "citizen_services.utils.before_app_install"
# after_app_install = "citizen_services.utils.after_app_install"

# Integration Cleanup
# -------------------
# To clean up dependencies/integrations with other apps
# Name of the app being uninstalled is passed as an argument

# before_app_uninstall = "citizen_services.utils.before_app_uninstall"
# after_app_uninstall = "citizen_services.utils.after_app_uninstall"

# Desk Notifications
# ------------------
# See frappe.core.notifications.get_notification_config

# notification_config = "citizen_services.notifications.get_notification_config"

# Permissions
# -----------
# Permissions evaluated in scripted ways

# permission_query_conditions = {
# 	"Event": "frappe.desk.doctype.event.event.get_permission_query_conditions",
# }
#
# has_permission = {
# 	"Event": "frappe.desk.doctype.event.event.has_permission",
# }

# DocType Class
# ---------------
# Override standard doctype classes

# override_doctype_class = {
# 	"ToDo": "custom_app.overrides.CustomToDo"
# }

# Document Events
# ---------------
# Hook on document methods and events

# doc_events = {
# 	"*": {
# 		"on_update": "method",
# 		"on_cancel": "method",
# 		"on_trash": "method"
# 	}
# }
#doc_events = {
#    "*": {
#        "validate": "citizen_services.funeral_van.doctype.funeral_van.funeral_van.auto_fill_mandatory_na"
#    }
#}

# Scheduled Tasks
# ---------------
# scheduler_events = {
#     "cron": {
#         "*/5 * * * *": [   # every 5 minutes (recommended, not every minute)
#             "citizen_services.sor_task.auto_reject_jobs"
#         ]
#     },
#     "daily": [
#         "citizen_services.tree_cutting.doctype.tree_cutting_application.tree_cutting_application.workflow_execute"
#     ],
# }

scheduler_events = {
    "cron": {
        "*/5 * * * *": [
            "citizen_services.sor_task.auto_reject_jobs"
        ],
		"05 00 * * *" : [
			"citizen_services.hoarding_license.page.hoarding_certificate.hoarding_certificate.update_expired_certificates"
		]
        # "0 0 * * *": [
        #     "citizen_services.tree_cutting.doctype.tree_cutting_application.tree_cutting_application.workflow_execute"
        # ]
    }
}


# scheduler_events = {
# 	"all": [
# 		"citizen_services.tasks.all"
# 	],
# 	"daily": [
# 		"citizen_services.tasks.daily"
# 	],
# 	"hourly": [
# 		"citizen_services.tasks.hourly"
# 	],
# 	"weekly": [
# 		"citizen_services.tasks.weekly"
# 	],
# 	"monthly": [
# 		"citizen_services.tasks.monthly"
# 	],
# }

# Testing
# -------

# before_tests = "citizen_services.install.before_tests"

# Overriding Methods
# ------------------------------
#
# override_whitelisted_methods = {
# 	"frappe.desk.doctype.event.event.get_events": "citizen_services.event.get_events"
# }
#
# each overriding function accepts a `data` argument;
# generated from the base implementation of the doctype dashboard,
# along with any modifications made in other Frappe apps
# override_doctype_dashboards = {
# 	"Task": "citizen_services.task.get_dashboard_data"
# }

# exempt linked doctypes from being automatically cancelled
#
# auto_cancel_exempted_doctypes = ["Auto Repeat"]

# Ignore links to specified DocTypes when deleting documents
# -----------------------------------------------------------

# ignore_links_on_delete = ["Communication", "ToDo"]

# Request Events
# ----------------
# before_request = ["citizen_services.utils.before_request"]
# after_request = ["citizen_services.utils.after_request"]

# Job Events
# ----------
# before_job = ["citizen_services.utils.before_job"]
# after_job = ["citizen_services.utils.after_job"]

# User Data Protection
# --------------------

# user_data_fields = [
# 	{
# 		"doctype": "{doctype_1}",
# 		"filter_by": "{filter_by}",
# 		"redact_fields": ["{field_1}", "{field_2}"],
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_2}",
# 		"filter_by": "{filter_by}",
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_3}",
# 		"strict": False,
# 	},
# 	{
# 		"doctype": "{doctype_4}"
# 	}
# ]

# Authentication and authorization
# --------------------------------

# auth_hooks = [
# 	"citizen_services.auth.validate"
# ]

# Automatically update python controller files with type annotations for this app.
# export_python_type_annotations = True

# default_log_clearing_doctypes = {
# 	"Logging DocType Name": 30  # days to retain logs
# }

fixtures = [
    {
        "dt": "Workflow",
        "filters": {
            "name": [
                "in",
                [
                    "Marriage Certificate Registration Workflow",
                    "Movie Shooting Workflow",
                    "Septic Tank and Sewerage Cleaning",
                    "Application for Auditorium",
                    "Mobile Toilet",
                    "Water Tanker Supply",
                    "Funeral Van Workflow",
                    "Road Cutting",
                    "Tree Cutting",
                    "Hoarding-License",
                    "Litter Collection",
                    "Debris Collection",
                    "Citizen Grievance Workflow",
                    "Request for Fire Extinguisher",
                    "Application For Hoarding Registration",
                    "Request for Fire Extinguisher"
                ],
            ]
        },
    },
    {
        "dt": "Workflow State",
        "filters": {
            "name": [
                "in",
                [
                    "In Progress",
                    "Complete",
                    "Payment Received",
                    "Payment Pending",
                    "Forwarded to CMO",
                    "Close",
                    "Closed",
                    "Payment Success",
                    "Payment Failed",
                    "Payment Processing",
                    "Rejected by Inspector",
                    "Returned by HOD",
                    "Returned by ER",
                    "Returned by Clerk",
                    "Rejected by HOD",
                    "Rejected by ER",
                    "Reinspected",
                    "Demand Pay Failed",
                    "Demand Pay Processing",
                    "Returned by Inspector",
                    "Pending",
                    "Rejected by Clerk",
                    "Approved by Clerk",
                    "Inspection Done",
                    "Payment Collected",
                    "Approved by HOD",
                    "Approved by ER",
                    "Rejected",
                    "Final Inspected",
                    "Updated"
                ],
            ]
        },
    },
    {
        "dt": "Custom HTML Block",
        "filters": {
            "name": [
                "in",
                [
                    "Septic tank and Sewerage Cleaning Number Card",
                    "Septic & Sewerage Cleaning Pending Applications",
                    "Mobile Toilet Number Card",
                    "Mobile Toilet Pending Applications",
                    "Marriage Certificate Registration Number Card",
                    "Marriage Certificate Pending Application",
                    "Funeral Van",
                    "Funeral Van Number Cards",
                    "Auditorium Pending Applications",
                    "Auditorium Number Card",
                    "Water Tanker Supply Status Count Cards",
                    "Water Tanker Pending Application Card",
                    "Litter Collection Application Status Count",
                    "Litter Collection Pending Application",
                    "Debris Collection Pending Application",
                    "Debris Collection Status Count Block",
                    "Citizen Services",
                    "Citizen Services Home Page",
                    "Road Cutting Number Card",
                    "Road Cutting Pending Application",
                    "Tree Cutting Number Card",
                    "Tree Cutting Pending Application",
                    "Citizen Grievance Status Count Block",
                    "Grievance Application Report",
                    "Fire Extinguisher Pending Applications",
                    "Fire Extinguisher Status Count Card",
                    "Hoarding Status Count Card",
                    "Hoarding Action List",
                    "Hoarding Company Count Card",
                    "Movie Shooting Number Card",
                    "Movie Shooting Pending Application"
                ],
            ]
        },
    },
    {
        "dt": "Workspace",
        "filters": {
            "name": [
                "in",
                [
                    "Citizen Services Workspace",
                ],
            ]
        },
    },
    { 
        "dt": "Role", 
        "filters": {
            "name": 
            ["in",
                [
                    "Road Cutting Clerk",
                    "Road Cutting HOD",
                    "Road Cutting Inspector",
                    "Tree Cutting Clerk",
                    "Tree Cutting HOD",
                    "Tree Cutting Inspector",
                    "Tree Cutting ER",
                    "Hoarding License Clerk",
                    "Hoarding License HOD",
                    "Hoarding License Inspector"
                ]
            ]
        }
    },
    { 
        "dt": "Workflow Action Master", 
        "filters": {
            "name": 
            ["in",
                [
                    "Generate Demand",
                    "Resubmit"
                ]
            ]
        }
    },
]


# website_route_rules = [{'from_route': '/citizen_services_frontend/<path:app_path>', 'to_route': 'citizen_services_frontend'},]