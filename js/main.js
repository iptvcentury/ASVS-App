
function init(){
  initFileDB();
  initVisibleColumns();
  loadPersisted();
  populateFilters();
  initImport();
  wireFilters();
  wireNav();
  wireSettings();
  wireSettingsPortability();
  wireComparaison();
  applyMenuVisibility();
  updateDataChip();
  showPage('dashboard');
  checkAutoBackupReminder();
}
(function checkAuth(){
  if (sessionStorage.getItem('asvs_logged') === 'true'){
    $('#loginScreen').style.display = 'none';
    $('#appContainer').style.display = 'flex';
    init();
  }
})();
