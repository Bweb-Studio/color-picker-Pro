const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    minimize: () => ipcRenderer.invoke('minimize-app'),
    close: () => ipcRenderer.invoke('close-app'),
    setMode: (mode) => ipcRenderer.invoke('set-mode', mode),
    moveWindow: (x, y) => ipcRenderer.send('window-move', { x, y }),

    // Picking Methods
    startPicking: () => ipcRenderer.invoke('start-picking'),
    stopPicking: () => ipcRenderer.invoke('stop-picking'),
    colorPicked: (hex) => ipcRenderer.invoke('color-picked', hex),
    sendHoverColor: (hex) => ipcRenderer.send('hover-color', hex),

    // Listeners
    onShowOverlay: (callback) => ipcRenderer.on('show-overlay', (event, url) => callback(url)),
    onColorSelected: (callback) => { const fn = (e, hex) => callback(hex); ipcRenderer.on('color-selected', fn); return () => ipcRenderer.removeListener('color-selected', fn); },
    onColorHover: (callback) => { const fn = (e, hex) => callback(hex); ipcRenderer.on('color-hover', fn); return () => ipcRenderer.removeListener('color-hover', fn); },

    // NEW: Sync UI state when picking starts/stops externally
    onStartPickingUI: (callback) => { const fn = () => callback(); ipcRenderer.on('start-picking-ui', fn); return () => ipcRenderer.removeListener('start-picking-ui', fn); },
    onStopPickingUI: (callback) => { const fn = () => callback(); ipcRenderer.on('stop-picking-ui', fn); return () => ipcRenderer.removeListener('stop-picking-ui', fn); },

    // Updates
    onUpdateProgress: (callback) => { const fn = (e, percent) => callback(percent); ipcRenderer.on('update-progress', fn); return () => ipcRenderer.removeListener('update-progress', fn); },
    onUpdateError: (callback) => { const fn = (e, err) => callback(err); ipcRenderer.on('update-error', fn); return () => ipcRenderer.removeListener('update-error', fn); }
});
