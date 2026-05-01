# import frappe

# def execute():
#     table = "Road Cutting Document Template"

#     if not frappe.db.has_column(table, "parent"):
#         frappe.db.sql(f"""ALTER TABLE `{table}` ADD COLUMN `parent` VARCHAR(255)""")

#     if not frappe.db.has_column(table, "parenttype"):
#         frappe.db.sql(f"""ALTER TABLE `{table}` ADD COLUMN `parenttype` VARCHAR(255)""")

#     if not frappe.db.has_column(table, "parentfield"):
#         frappe.db.sql(f"""ALTER TABLE `{table}` ADD COLUMN `parentfield` VARCHAR(255)""")
