# import frappe

# def execute():

#     frappe.enqueue(
#         "citizen_services.citizen_services.patches.tree_cutting_workflow.process_tree_cutting_workflow",
#         queue="default",
#         job_name="Process Tree Cutting Workflow States",
#         now=False
#     )

#     frappe.log_error(
#         title="Tree Cutting Workflow Patch",
#         message="Background job enqueued."
#     )



# def process_tree_cutting_workflow():

#     frappe.log_error(
#         title="Tree Cutting Workflow Patch",
#         message="Started Processing..."
#     )

#     try:
#         applications = frappe.db.get_all(
#             "Tree Cutting Application",
#             fields=["name"]
#         )

#         for app in applications:
#             try:
#                 workflow = frappe.db.get_value(
#                     "Tree Cutting ENP 1",
#                     {"name": app.name},
#                     ["zclkapp", "zinspapp", "zgardapp", "zgardrej", "zinsprej", "zclkrej"],
#                     as_dict=True
#                 )

#                 if not workflow:
#                     frappe.log_error(
#                         title=f"Tree Cutting Patch Warning",
#                         message=f"No workflow found for application {app.name}"
#                     )
#                     continue

#                 # Decide workflow state
#                 if workflow.zclkapp and workflow.zinspapp and workflow.zgardapp:
#                     state = "Completed"

#                 elif workflow.zclkapp and workflow.zinspapp and workflow.zgardrej:
#                     state = "Rejected"

#                 elif workflow.zclkapp and workflow.zinspapp:
#                     state = "Payment Pending"

#                 elif workflow.zclkapp and workflow.zinsprej:
#                     state = "Rejected by Inspector"

#                 elif workflow.zclkapp:
#                     state = "Approved by Clerk"

#                 elif workflow.zclkrej:
#                     state = "Rejected"

#                 else:
#                     state = "Pending"
#                 frappe.db.set_value(
#                     "Tree Cutting Application",
#                     app.name,
#                     "workflow_state",
#                     state
#                 )

#             except Exception:
#                 frappe.log_error(
#                     title=f"Tree Cutting Patch Error for {app.name}",
#                     message=frappe.get_traceback()
#                 )

#         frappe.db.commit()

#         frappe.log_error(
#             title="Tree Cutting Workflow Patch",
#             message="Completed Successfully"
#         )

#     except Exception:
#         frappe.log_error(
#             title="Tree Cutting Workflow Patch - Fatal Error",
#             message=frappe.get_traceback()
#         )
#         raise
