frappe.pages['citizen-services-hom'].on_page_load = function(wrapper) {

    const page = frappe.ui.make_app_page({
        parent: wrapper,
        title: 'Citizen Services',
        single_column: true
    });

    // Inject CSS
    const style = `
    .cs-page .cs-panel {
      background: var(--panel-bg);
      border-radius: 12px;
      padding: 20px;
      overflow-x: hidden;
    }
    .cs-page .cs-columns {
      display: flex;
      flex-wrap: wrap;
      gap: 24px;
    }
    .cs-page .cs-card {
      background: #fff;
      border-radius: 10px;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
      flex: 1 1 300px;
      min-width: 280px;
    }
    .cs-page .cs-apply-card {
      flex: 1 1 350px;
      max-width: 400px;
    }
    .cs-page .cs-services-card {
      flex: 2 1 600px;
      max-width: 100%;
    }
    .cs-page .cs-card-header {
      padding: 10px;
      font-size: 20px;
      font-weight: bold;
      border-bottom: 1px solid #e2e8f0;
      margin-top: 12px;
      margin-left: 10px
    }
    .cs-page .cs-list, .cs-page .cs-grid {
      list-style: none;
      padding: 0;
      margin: 0;
    }
    .cs-page .cs-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
      gap: 16px;
    }
    .cs-page .cs-row {
      display: flex;
      align-items: center;
      padding: 16px 20px;
      margin: 10px 0;
      border-bottom: 1px dashed #e2e8f0;
      transition: background 0.2s ease;
      cursor: pointer;
    }
    .cs-page .cs-row:last-child {
      border-bottom: none;
    }
    .cs-page .cs-row:hover {
      background: #174897;
    }
    .cs-page .cs-row:hover .cs-row-text {
      color: #fff;
    }
    .cs-page .cs-row:hover .cs-icon-box {
      background-color: #f0f4f8;
      color: #fff;
    }
    .cs-page .cs-row-text {
      font-size: 18px;
      color: #1f2937;
      white-space: normal;
      word-break: break-word;
      flex: 1;
      max-width: 100%;
    }
    .cs-page .cs-icon-box {
      margin-left: 12px;
      width: 40px;
      height: 40px;
      background-color: #f1f5f9;
      color: #64748b;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 6px;
      font-size: 18px;
      transition: background 0.2s ease, color 0.2s ease;
    }
    `;
    $('<style>').html(style).appendTo(wrapper);

    // ROLE CHECK
    let collection_reports_block = "";

    if (frappe.user_roles.includes("System Manager")) {
        collection_reports_block = `
        <li class="cs-row" onclick="frappe.set_route('ulb-wise-collection-')">
            <span class="cs-row-text">Collection Reports</span>
            <span class="cs-icon-box" style="font-size: 28px;">📝</span>
        </li>
        `;
    }

    // Inject HTML
    const html = `
    <div class="cs-page">
      <div class="cs-panel">
        <div class="cs-columns">

          <!-- Apply Card -->
          <section class="cs-apply-card cs-card">
            <header class="cs-card-header"><h2>Apply</h2></header>
            <ul class="cs-list">

              <li class="cs-row" onclick="frappe.set_route('marriage-certificates')">
                <span class="cs-row-text">Marriage Certificate</span>
                <span class="cs-icon-box">
                  <img src="/files/wedding-rings.png" style="width:30px;height:30px;">
                </span>
              </li>

              <li class="cs-row" onclick="frappe.set_route('road-cutting')">
                <span class="cs-row-text">Road Cutting</span>
                <span class="cs-icon-box">
                  <img src="/files/road-repair.png" style="width:30px;height:30px;">
                </span>
              </li>

              <li class="cs-row" onclick="frappe.set_route('hoarding-license')">
                <span class="cs-row-text">Hoarding License</span>
                <span class="cs-icon-box">
                  <img src="/files/billboard.png" style="width:30px;height:30px;">
                </span>
              </li>

              <li class="cs-row" onclick="frappe.set_route('tree-cutting-tree-transit')">
                <span class="cs-row-text">Tree Cutting/Tree Transit</span>
                <span class="cs-icon-box" style="font-size:28px;">🌳</span>
              </li>

              <li class="cs-row" onclick="frappe.set_route('auditorium-public-amusement-public-garden')">
                <span class="cs-row-text">Auditorium/Amusement Park/ Public Gardens</span>
                <span class="cs-icon-box" style="font-size:28px;">🏛️</span>
              </li>

              <li class="cs-row" onclick="frappe.set_route('movie-shooting')">
                <span class="cs-row-text">Permission for Movie Shooting</span>
                <span class="cs-icon-box" style="font-size:28px;">🎬</span>
              </li>

            </ul>
          </section>

          <!-- Services Card -->
          <section class="cs-services-card cs-card">
            <header class="cs-card-header"><h2>Services on Request</h2></header>

            <ul class="cs-grid">

              <li class="cs-row" onclick="frappe.set_route('water-tanker')">
                <span class="cs-row-text">Water Tanker</span>
                <span class="cs-icon-box">
                  <img src="/files/tank-truck.png" style="width:30px;height:30px;">
                </span>
              </li>

              <li class="cs-row" onclick="frappe.set_route('septic-tank-and-sewerage-cleaning')">
                <span class="cs-row-text">Septic Tank & Sewerage Cleaning</span>
                <span class="cs-icon-box">
                  <img src="/files/laptop_car.jpg" style="width:30px;height:30px;">
                </span>
              </li>

              <li class="cs-row" onclick="frappe.set_route('litter-collection')">
                <span class="cs-row-text">Litter Collection</span>
                <span class="cs-icon-box">
                  <img src="/files/no-littering.png" style="width:35px;height:35px;">
                </span>
              </li>

              <li class="cs-row" onclick="frappe.set_route('debris-collection')">
                <span class="cs-row-text">Debris Collection</span>
                <span class="cs-icon-box">
                  <img src="/files/auto_towing.jpg" style="width:30px;height:30px;">
                </span>
              </li>

              <li class="cs-row" onclick="frappe.set_route('fire-extinguisher')">
                <span class="cs-row-text">Fire Extinguishing Services</span>
                <span class="cs-icon-box" style="font-size:35px;">🧯</span>
              </li>

              <li class="cs-row" onclick="frappe.set_route('mobile-toilet')">
                <span class="cs-row-text">Mobile Toilet</span>
                <span class="cs-icon-box" style="font-size:28px;">🚻</span>
              </li>

              <li class="cs-row" onclick="frappe.set_route('funeral-van-(hearse)')">
                <span class="cs-row-text">Funeral Van (Hearse)</span>
                <span class="cs-icon-box">
                  <img src="/files/siren.png" style="width:30px;height:30px;">
                </span>
              </li>

              <li class="cs-row" onclick="frappe.set_route('grievance-main-page')">
                <span class="cs-row-text">Citizen Grievances</span>
                <span class="cs-icon-box" style="font-size:28px;">🙋</span>
              </li>

              ${collection_reports_block}

            </ul>

          </section>

        </div>
      </div>
    </div>
    `;

    $(wrapper).append(html);
};