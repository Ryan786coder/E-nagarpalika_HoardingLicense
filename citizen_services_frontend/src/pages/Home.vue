<template>
  <div class="page">
    <!-- Top Bar -->
    <div class="topbar">
      <div class="title">Services</div>
      <div class="right">
        <span class="breadcrumb">Home / Services</span>
      </div>
    </div>

    <!-- Main Panel -->
    <div class="panel">
      <div class="columns">
        <!-- Apply Card -->
        <section class="apply-card card-base">
          <header class="card-header">
            <h2>Apply</h2>
          </header>
          <ul class="list">
            <li class="row" @click="Navigator('/app/marriage-certificates')">
              <span class="row-text">Marriage Certificate</span>
              <span class="icon-box">💍</span>
            </li>

            <li class="row">
              <span class="row-text">Road Cutting</span>
              <span class="icon-box">🛣️</span>
            </li>
            <li class="row">
              <span class="row-text">Hoarding License</span>
              <span class="icon-box">🪧</span>
            </li>
            <li class="row">
              <span class="row-text">Tree Cutting/Tree Transit</span>
              <span class="icon-box">🌳</span>
            </li>
            <li class="row">
              <span class="row-text">Auditorium/Amusement Park/ Public Gardens</span>
              <span class="icon-box">🏛️</span>
            </li>
            <li class="row">
              <span class="row-text">Permission for Movie Shooting</span>
              <span class="icon-box">🎬</span>
            </li>
          </ul>
        </section>

        <!-- Services on Request Card -->
        <section class="services-card card-base">
          <header class="card-header">
            <h2>Services on Request</h2>
          </header>
          <ul class="grid">
            <li class="row">
              <span class="row-text">Water Tanker</span>
              <span class="icon-box">🚰</span>
            </li>
            <li class="row" @click="Navigator('/app/septic-tank-and-sewerage-cleaning')">
              <span class="row-text">Septic Tank & Sewerage Cleaning</span>
              <span class="icon-box">🚽</span>
            </li>
            <li class="row">
              <span class="row-text">Litter Collection</span>
              <span class="icon-box">🗑️</span>
            </li>
            <li class="row">
              <span class="row-text">Debris Collection</span>
              <span class="icon-box">🚛</span>
            </li>
            <li class="row">
              <span class="row-text">Fire Extinguishing Services</span>
              <span class="icon-box">🧯</span>
            </li>
            <li class="row" @click="Navigator('/app/mobile-toilet')">
              <span class="row-text">Mobile Toilet</span>
              <span class="icon-box">🚻</span>
            </li>
            <li class="row" @click="Navigator('/app/funeral-van-(hearse)')">
              <span class="row-text">Funeral Van (Hearse)</span>
              <span class="icon-box">⚰️</span>
            </li>
            <li class="row">
              <span class="row-text">Service On Request Statistic</span>
              <span class="icon-box">📊</span>
            </li>
            <li class="row">
              <span class="row-text">Citizen Grievances</span>
              <span class="icon-box">🙋</span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup>
function Navigator(path) {
  window.location.href = path
}
</script>


<style scoped>
.page {
  background: #e5e5e5;
  position: fixed;
  top: 0; left: 0; right: 0; bottom: 0;
  overflow-y: auto;
  padding: 20px;
}

html, body {
  height: 100%;
  margin: 0;
  background: var(--page-bg) !important;
}

.topbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.title {
  font-weight: 600;
  font-size: 25px;
  color: var(--text);
  position: relative; /* remove absolute */
  left: auto;
  transform: none;
}

.right {
  display: flex;
  justify-content: flex-end;
}

.breadcrumb {
  font-size: 20px;
  color: #6b7280;
}

.panel {
  background: var(--panel-bg);
  border-radius: 12px;
  padding: 20px;
}

.columns {
  display: flex;
  gap: 24px;
}

/* Shared card styles */
.card-base {
  background: #fff;
  border-radius: 10px;
  overflow: hidden;
  box-shadow: 0 1px 3px rgba(0,0,0,0.05);
}

/* Different widths for the two cards */
.apply-card {
  width: 400px;
}

.services-card {
  width: 1500px;
}

.card-header {
  padding: 30px 16px;
  font-size: 20px;
  font-weight: bold;
  border-bottom: 1px solid #e2e8f0;
}

.list, .grid {
  list-style: none;
  padding: 0;
  margin: 0;
}

.grid {
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
}


.row {
  display: flex;
  align-items: center;
  padding: 24px 20px;
  border-bottom: 1px dashed #e2e8f0;
  transition: background 0.2s ease;
  cursor: pointer;
}
.row:last-child {
  border-bottom: none;
}

.row:hover {
  background: #174897;
}

.row:hover .row-text {
  color: #fff;
}

.row:hover .icon-box {
  background-color: #f0f4f8;
  color: #fff;
}

.row-text {
  font-size: 20px;
  color: #1f2937;
  white-space: normal;
  word-break: break-word;
  flex: 1;
  max-width: 300px;
}

/* Icon box */
.icon-box {
  margin-left: 12px;
  width: 36px;
  height: 36px;
  background-color: #f1f5f9;
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  font-size: 18px;
  transition: background 0.2s ease, color 0.2s ease;
}

.services-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: block; /* No grid */
}


</style>
