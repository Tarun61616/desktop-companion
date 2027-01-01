const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen, shell, net } = require('electron');
const path = require('path');
const fs = require('fs');
const { setAutostart } = require('./autostart');

let petWin = null;
let panelWin = null;
let tray = null;
let saveTimer = null;
let panelRoute = 'pet';
const hasSingleInstance = app.requestSingleInstanceLock();

if (!hasSingleInstance) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (panelWin && !panelWin.isDestroyed()) {
      panelWin.show();
      panelWin.focus();
    } else {
      showPanel();
    }
  });
}

const POS_FILE = () => path.join(app.getPath('userData'), 'pet-position.json');
const SETTINGS_FILE = () => path.join(app.getPath('userData'), 'desktop-settings.json');
function loadDesktopSettings() {
  try { return JSON.parse(fs.readFileSync(SETTINGS_FILE(), 'utf8')); } catch { return { alwaysOnTop: true }; }
}
function saveDesktopSettings(settings) {
  try { fs.writeFileSync(SETTINGS_FILE(), JSON.stringify(settings)); } catch { /* profile may be read-only */ }
}

function loadPosition() {
  try {
    return JSON.parse(fs.readFileSync(POS_FILE(), 'utf8'));
  } catch {
    return null;
  }
}

function savePosition() {
  if (!petWin || petWin.isDestroyed()) return;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const [x, y] = petWin.getPosition();
    fs.writeFileSync(POS_FILE(), JSON.stringify({ x, y }));
  }, 300);
}

function flushPosition() {
  if (!petWin || petWin.isDestroyed()) return;
  clearTimeout(saveTimer);
  const [x, y] = petWin.getPosition();
  try { fs.writeFileSync(POS_FILE(), JSON.stringify({ x, y })); } catch { /* profile may be read-only */ }
}

// Transparent, frameless, always-on-top companion that lives on the desktop.
function createPetWindow() {
  const saved = loadPosition();
  const display = screen.getPrimaryDisplay().workArea;
  const savedVisible = saved && screen.getAllDisplays().some(d => saved.x >= d.bounds.x - 120 && saved.x < d.bounds.x + d.bounds.width && saved.y >= d.bounds.y - 120 && saved.y < d.bounds.y + d.bounds.height);
  const targetArea = savedVisible
    ? screen.getDisplayMatching({ x:saved.x, y:saved.y, width:190, height:204 }).workArea
    : display;
  const x = Math.max(targetArea.x, Math.min(targetArea.x + targetArea.width - 190,
    savedVisible ? saved.x : display.x + display.width - 220));
  const y = Math.max(targetArea.y, Math.min(targetArea.y + targetArea.height - 204,
    savedVisible ? saved.y : display.y + display.height - 240));

  petWin = new BrowserWindow({
    width: 190,
    height: 204,
    x,
    y,
    frame: false,
    transparent: true,
    hasShadow: false,
    alwaysOnTop: loadDesktopSettings().alwaysOnTop !== false,
    skipTaskbar: true,
    resizable: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  if (loadDesktopSettings().alwaysOnTop !== false) petWin.setAlwaysOnTop(true, 'floating');
  petWin.loadFile(path.join(__dirname, 'pet.html'));
  petWin.on('move', savePosition);
  petWin.on('moved', savePosition);
  petWin.on('closed', () => { petWin = null; });
}

function showPanel(route = 'pet') {
  panelRoute = ['pet','collection','inventory','music','tasks','notes','timers','games','settings'].includes(route) ? route : 'pet';
  if (panelWin && !panelWin.isDestroyed()) {
    panelWin.show();
    panelWin.focus();
    if (!panelWin.webContents.isLoading()) panelWin.webContents.send('panel:route', panelRoute);
    return;
  }
  panelWin = new BrowserWindow({
    width: 380,
    height: 700,
    minWidth: 320,
    minHeight: 480,
    frame: false,
    backgroundColor: '#1d1b2e',
    title: 'Companion',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  panelWin.webContents.on('did-finish-load', () => panelWin?.webContents.send('panel:route', panelRoute));
  panelWin.loadFile(path.join(__dirname, 'index.html'));
  panelWin.on('closed', () => { panelWin = null; });
}

function togglePet() {
  if (!petWin) {
    createPetWindow();
  } else if (petWin.isVisible()) {
    petWin.hide();
  } else {
    petWin.show();
  }
  rebuildTrayMenu();
}

function rebuildTrayMenu() {
  if (!tray) return;
  const petVisible = !!(petWin && !petWin.isDestroyed() && petWin.isVisible());
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: petVisible ? 'Hide companion' : 'Show companion', click: togglePet },
    { label: 'Open panel', click: showPanel },
    { type: 'separator' },
    { label: 'Quit', click: () => app.quit() },
  ]));
}

function createTray() {
  const icon = nativeImage.createFromPath(path.join(__dirname, 'assets', 'tray.png'));
  tray = new Tray(icon.isEmpty() ? nativeImage.createEmpty() : icon);
  tray.setToolTip('Companion');
  tray.on('click', togglePet);
  rebuildTrayMenu();
}

app.whenReady().then(() => {
  if (!hasSingleInstance) return;
  const winOf = (e) => BrowserWindow.fromWebContents(e.sender);
  ipcMain.on('win:pin', (e, on) => {
    saveDesktopSettings({ ...loadDesktopSettings(), alwaysOnTop: !!on });
    winOf(e)?.setAlwaysOnTop(!!on);
    if (petWin && !petWin.isDestroyed()) petWin.setAlwaysOnTop(!!on, 'floating');
  });
  ipcMain.on('win:login', (_e, on) => {
    if (process.platform !== 'linux') { app.setLoginItemSettings({ openAtLogin: !!on }); return; }
    // An AppImage runs from a temporary mount, so point at the file itself; from source, pass the project folder
    const command = app.isPackaged ? [process.env.APPIMAGE || process.execPath] : [process.execPath, app.getAppPath()];
    try { setAutostart(!!on, { configDir: app.getPath('appData'), command }); } catch { /* config folder may be read-only */ }
  });
  ipcMain.handle('pet:position', () => petWin && !petWin.isDestroyed() ? petWin.getPosition() : [0, 0]);
  ipcMain.handle('cursor:position', () => screen.getCursorScreenPoint());
  ipcMain.on('win:min', (e) => winOf(e)?.minimize());
  ipcMain.on('win:close', (e) => winOf(e)?.close());

  // Drag the pet: renderer sends pixel deltas, main moves the window.
  ipcMain.on('pet:move-by', (e, dx, dy) => {
    const win = winOf(e);
    if (!win) return;
    const [x, y] = win.getPosition();
    const displays = screen.getAllDisplays().map(d => d.bounds);
    const left = Math.min(...displays.map(d => d.x));
    const top = Math.min(...displays.map(d => d.y));
    const right = Math.max(...displays.map(d => d.x + d.width));
    const bottom = Math.max(...displays.map(d => d.y + d.height));
    const [width, height] = win.getSize();
    win.setPosition(
      Math.max(left, Math.min(right - width, Math.round(x + dx))),
      Math.max(top, Math.min(bottom - height, Math.round(y + dy)))
    );
  });
  ipcMain.on('pet:open-panel', (e, route) => showPanel(route));
  ipcMain.on('youtube:open', (_e, id, mode) => {
    const videoId = typeof id === 'string' && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
    if (!videoId) return;
    const mix = mode === 'mix' ? `&list=RD${videoId}&start_radio=1` : '';
    shell.openExternal(`https://www.youtube.com/watch?v=${videoId}${mix}`).catch(() => {});
  });
  ipcMain.handle('youtube:title', async (_e, id) => {
    if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{11}$/.test(id)) return null;
    try {
      const response = await net.fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}&format=json`);
      if (!response.ok) return null;
      const metadata = await response.json();
      return typeof metadata.title === 'string' ? metadata.title.slice(0, 200) : null;
    } catch {
      return null;
    }
  });
  ipcMain.on('ai:open', (_e, name) => {
    const chats = { chatgpt: 'https://chatgpt.com/', gemini: 'https://gemini.google.com/app' };
    if (typeof name === 'string' && Object.hasOwn(chats, name)) shell.openExternal(chats[name]);
  });
  ipcMain.on('games:open-daily', (_e, game) => {
    const urls = {
      wordle: 'https://www.nytimes.com/games/wordle/index.html',
      connections: 'https://www.nytimes.com/games/connections',
    };
    if (typeof game === 'string' && urls[game]) shell.openExternal(urls[game]).catch(() => {});
  });
  ipcMain.on('pet:quit', () => app.quit());

  createTray();
  createPetWindow();
});

// Keep running in the tray when windows close; quit from the tray menu.
app.on('window-all-closed', () => {});
app.on('before-quit', flushPosition);
