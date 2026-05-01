frappe.pages['hoarding-co-applicat'].on_page_show = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Application for Hoarding Company Registration',
		single_column: true
	});

	frappe.new_doc('Hoarding Company Registration', {
	});

	window.addEventListener('popstate', function(event) {
		window.location.href = "/app/hoarding-license";
    });
}