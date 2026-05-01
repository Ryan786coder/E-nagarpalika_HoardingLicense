frappe.pages['hoarding-application'].on_page_show = function(wrapper) {
	$(wrapper).empty();
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'Application for Hoarding Registration',
		single_column: true
	});

	frappe.new_doc('Application For Hoarding Registration', {
	});

	window.addEventListener('popstate', function(event) {
		window.location.href = "/app/hoarding-license";
    });
}


