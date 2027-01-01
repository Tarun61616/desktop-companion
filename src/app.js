// Boot: tab switching, window controls, and module init.
function showTab(name) {
  document.querySelectorAll('.tabs button').forEach((b) =>
    b.classList.toggle('active', b.dataset.tab === name));
  document.querySelectorAll('main .tab').forEach((t) =>
    t.classList.toggle('active', t.id === 'tab-' + name));
}

document.querySelectorAll('.tabs button').forEach((btn) => {
  if (btn.dataset.tab) btn.addEventListener('click', () => showTab(btn.dataset.tab));
});

document.getElementById('minBtn').addEventListener('click', () => windowControls.minimize());
document.getElementById('closeBtn').addEventListener('click', () => windowControls.close());

const settingsOverlay = document.getElementById('settingsOverlay');
function openSettings() { settingsOverlay.classList.remove('hidden'); document.getElementById('settingsClose').focus(); }
function closeSettings() { settingsOverlay.classList.add('hidden'); document.getElementById('settingsBtn').focus(); }
document.getElementById('settingsBtn').addEventListener('click', openSettings);
document.getElementById('headerSettingsBtn').addEventListener('click', openSettings);
document.getElementById('settingsClose').addEventListener('click', closeSettings);
settingsOverlay.addEventListener('click', (e) => { if (e.target === settingsOverlay) closeSettings(); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !settingsOverlay.classList.contains('hidden')) closeSettings(); });
windowControls.onPanelRoute((route) => {
  if (route === 'settings') { showTab('pet'); openSettings(); return; }
  showTab(route);
  if (route === 'tasks') setTimeout(() => document.getElementById('taskInput').focus(), 80);
  if (route === 'notes') setTimeout(() => document.getElementById('noteTitle').focus(), 80);
});

const pinBtn = document.getElementById('pinBtn');
function applyPin(on) {
  pinBtn.classList.toggle('active', on);
  windowControls.setAlwaysOnTop(on);
  if (PetSystem.data) { PetSystem.data.settings.alwaysOnTop = on; PetSystem.save(); }
  const setting = document.getElementById('settingPin');
  if (setting) setting.checked = on;
}
pinBtn.addEventListener('click', () => {
  const on = !pinBtn.classList.contains('active');
  Companion.settings.pinned = on;
  Companion.save();
  applyPin(on);
});

Companion.init();
Create.init();
Tasks.init();
Music.init();
Games.init();
applyPin(PetSystem.data.settings.alwaysOnTop);
