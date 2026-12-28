const { contextBridge, ipcRenderer } = require('electron');

// Abonne `callback` au canal et renvoie la fonction de désabonnement.
const subscribe = (channel) => (callback) => {
    const listener = (event, ...args) => callback(...args);
    ipcRenderer.on(channel, listener);
    return () => ipcRenderer.removeListener(channel, listener);
};

contextBridge.exposeInMainWorld('electronAPI', {
    close: () => ipcRenderer.invoke('close-app'),
    setMode: (mode) => ipcRenderer.invoke('set-mode', mode),
    moveWindow: (x, y) => ipcRenderer.send('window-move', { x, y }),

    getSettings: () => ipcRenderer.invoke('get-settings'),
    setSetting: (name, value) => ipcRenderer.invoke('set-setting', name, value),
    pauseShortcut: () => ipcRenderer.invoke('pause-shortcut'),
    resumeShortcut: () => ipcRenderer.invoke('resume-shortcut'),
    setShortcut: (accelerator) => ipcRenderer.invoke('set-shortcut', accelerator),
    setLanguage: (language) => ipcRenderer.send('set-language', language),
    copyText: (text) => ipcRenderer.send('copy-text', text),

    startPicking: () => ipcRenderer.invoke('start-picking'),
    stopPicking: () => ipcRenderer.invoke('stop-picking'),
    colorPicked: (hex) => ipcRenderer.invoke('color-picked', hex),
    sendHoverColor: (hex) => ipcRenderer.send('hover-color', hex),

    onShowOverlay: subscribe('show-overlay'),
    onHideOverlay: subscribe('hide-overlay'),
    onColorSelected: subscribe('color-selected'),
    onColorHover: subscribe('color-hover'),
    onStartPickingUI: subscribe('start-picking-ui'),
    onStopPickingUI: subscribe('stop-picking-ui'),
});
