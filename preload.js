const { contextBridge, ipcRenderer } = require('electron');

// Panel window controls (titlebar buttons).
contextBridge.exposeInMainWorld('windowControls', {
  setAlwaysOnTop: (on) => ipcRenderer.send('win:pin', on),
  minimize: () => ipcRenderer.send('win:min'),
  close: () => ipcRenderer.send('win:close'),
  setLoginItem: (on) => ipcRenderer.send('win:login', on),
  onPanelRoute: (callback) => ipcRenderer.on('panel:route', (_event, route) => callback(route)),
  openYouTube: (videoId, mode = 'video') => ipcRenderer.send('youtube:open', videoId, mode),
  getYouTubeTitle: (videoId) => ipcRenderer.invoke('youtube:title', videoId),
  openAIChat: (name) => ipcRenderer.send('ai:open', name),
  openDailyGame: (game) => ipcRenderer.send('games:open-daily', game),
});

// Desktop pet controls (drag, open panel, quit).
contextBridge.exposeInMainWorld('petControls', {
  moveBy: (dx, dy) => ipcRenderer.send('pet:move-by', dx, dy),
  openPanel: (route = 'pet') => ipcRenderer.send('pet:open-panel', route),
  openYouTube: (videoId, mode = 'video') => ipcRenderer.send('youtube:open', videoId, mode),
  quit: () => ipcRenderer.send('pet:quit'),
  getPosition: () => ipcRenderer.invoke('pet:position'),
  getCursorPosition: () => ipcRenderer.invoke('cursor:position'),
});
