const { app, BrowserWindow, ipcMain, screen, globalShortcut, dialog, desktopCapturer, nativeImage } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const { autoUpdater } = require('electron-updater');

// La mise à jour se télécharge en arrière-plan et s'installe au plus tard à la fermeture
autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;

const APP_URL = app.isPackaged
    ? pathToFileURL(path.join(app.getAppPath(), 'dist', 'index.html')).href
    : 'http://localhost:5173/';

const WEB_PREFERENCES = {
    preload: path.join(__dirname, 'preload.cjs'),
    nodeIntegration: false,
    contextIsolation: true
};

let mainWindow;
const overlayWindows = new Map(); // id d'écran -> fenêtre de capture
let isPicking = false;
let isQuitting = false;

// --- STATE ---
let isMinimized = false;
let expandedBounds = { x: null, y: null, width: 340, height: 600 };
let minimizedBounds = { x: null, y: null, width: 60, height: 60 };

function createWindow() {
    const { width, height } = screen.getPrimaryDisplay().workAreaSize;

    // Defaults
    expandedBounds.x = width - 360;
    expandedBounds.y = height - 600 - 50;
    minimizedBounds.x = width - 80;
    minimizedBounds.y = height - 80;

    // Determine icon path for production vs dev
    const iconPath = !app.isPackaged
        ? path.join(__dirname, '../public/icon.ico')
        : path.join(process.resourcesPath, 'icon.ico');

    // Load icon using nativeImage for better Windows compatibility
    let appIcon = null;
    try {
        appIcon = nativeImage.createFromPath(iconPath);
        if (appIcon.isEmpty()) {
            console.log('Icon not found at:', iconPath);
        }
    } catch (e) {
        console.log('Error loading icon:', e);
    }

    mainWindow = new BrowserWindow({
        width: expandedBounds.width,
        height: expandedBounds.height,
        x: expandedBounds.x,
        y: expandedBounds.y,
        frame: false,
        transparent: true,
        resizable: false,
        alwaysOnTop: true, // BASE LEVEL
        skipTaskbar: false,
        icon: appIcon || iconPath, // Custom icon for taskbar
        webPreferences: WEB_PREFERENCES
    });

    lockNavigation(mainWindow);
    mainWindow.loadURL(APP_URL);

    syncOverlays();

    // Position Tracking
    mainWindow.on('move', () => {
        try {
            const [x, y] = mainWindow.getPosition();
            if (isMinimized) {
                minimizedBounds.x = x;
                minimizedBounds.y = y;
            } else {
                expandedBounds.x = x;
                expandedBounds.y = y;
            }
        } catch { /* fenêtre en cours de fermeture */ }
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
        app.quit();
    });
}

// Un fichier déposé dans la fenêtre ne doit pas remplacer l'application
function lockNavigation(win) {
    win.webContents.on('will-navigate', (event, url) => {
        if (url.split('#')[0] !== APP_URL) event.preventDefault();
    });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
}

function createOverlay(display) {
    const overlay = new BrowserWindow({
        ...display.bounds,
        transparent: true,
        frame: false,
        fullscreen: true,
        show: false, // HIDDEN BY DEFAULT
        skipTaskbar: true,
        resizable: false,
        movable: false,
        alwaysOnTop: true,
        webPreferences: WEB_PREFERENCES
    });

    lockNavigation(overlay);
    overlay.loadURL(`${APP_URL}#/overlay`);

    // Alt+F4 pendant une capture : on l'arrête, sans détruire la fenêtre
    overlay.on('close', (e) => {
        if (!isQuitting && mainWindow) {
            e.preventDefault();
            executeStopPicking();
        }
    });
    return overlay;
}

// Garde une fenêtre de capture par écran branché
function syncOverlays() {
    const displays = screen.getAllDisplays();
    for (const [id, overlay] of overlayWindows) {
        if (!displays.some(d => d.id === id)) {
            overlayWindows.delete(id);
            overlay.destroy();
        }
    }
    for (const display of displays) {
        const overlay = overlayWindows.get(display.id);
        if (overlay) overlay.setBounds(display.bounds);
        else overlayWindows.set(display.id, createOverlay(display));
    }
}

// --- IPC COMMANDS ---

// MODE
ipcMain.handle('set-mode', (event, mode) => {
    if (!mainWindow) return;
    try {
        if (mode === 'minimized') {
            isMinimized = true;
            const x = Math.round(minimizedBounds.x || 0);
            const y = Math.round(minimizedBounds.y || 0);
            mainWindow.setBounds({ x, y, width: 60, height: 60 });
        } else {
            isMinimized = false;
            const x = Math.round(expandedBounds.x || 0);
            const y = Math.round(expandedBounds.y || 0);
            mainWindow.setBounds({ x, y, width: 340, height: 600 });
        }
    } catch { /* fenêtre en cours de fermeture */ }
});

ipcMain.on('window-move', (event, { x, y }) => {
    if (!mainWindow) return;
    try {
        const dx = Math.round(Number(x));
        const dy = Math.round(Number(y));
        if (isNaN(dx) || isNaN(dy)) return;

        const [currX, currY] = mainWindow.getPosition();
        mainWindow.setPosition(currX + dx, currY + dy);

        // Sync
        if (isMinimized) { minimizedBounds.x = currX + dx; minimizedBounds.y = currY + dy; }
        else { expandedBounds.x = currX + dx; expandedBounds.y = currY + dy; }
    } catch { /* fenêtre en cours de fermeture */ }
});

ipcMain.handle('close-app', () => { app.quit(); });


// PICKING LOGIC

// Capture un écran à sa résolution physique : la couleur lue est celle du pixel exact
async function captureDisplay(display, index) {
    const { width, height } = display.bounds;
    const sources = await desktopCapturer.getSources({
        types: ['screen'],
        thumbnailSize: {
            width: Math.round(width * display.scaleFactor),
            height: Math.round(height * display.scaleFactor)
        }
    });
    const source = sources.find(s => s.display_id === String(display.id)) || sources[index];
    if (!source || source.thumbnail.isEmpty()) throw new Error(`Écran ${display.id} non capturé`);
    return source.thumbnail.toDataURL();
}

async function executeStartPicking() {
    if (isPicking) return;
    isPicking = true;
    try {
        const displays = screen.getAllDisplays();
        const images = await Promise.all(displays.map(captureDisplay));
        if (!isPicking) return; // arrêté pendant la capture

        displays.forEach((display, i) => {
            const overlay = overlayWindows.get(display.id);
            if (!overlay) return;
            overlay.webContents.send('show-overlay', images[i]);
            overlay.setAlwaysOnTop(true, 'screen-saver');
            overlay.show();
        });
        const cursorDisplay = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
        overlayWindows.get(cursorDisplay.id)?.focus();

        // Échap n'est réservé que pendant une capture, pour rester libre dans les autres logiciels
        globalShortcut.register('Escape', executeStopPicking);

        // Ensure Main Window is ABOVE overlay
        if (mainWindow) {
            mainWindow.setAlwaysOnTop(true, 'screen-saver');
            mainWindow.moveTop();
            mainWindow.webContents.send('start-picking-ui'); // Tell frontend picking started
        }
    } catch (e) {
        console.error('Capture failed', e);
        executeStopPicking();
    }
}

function executeStopPicking() {
    isPicking = false;
    globalShortcut.unregister('Escape');
    for (const overlay of overlayWindows.values()) {
        overlay.hide();
        overlay.webContents.send('hide-overlay'); // libère la capture d'écran
    }
    if (mainWindow) {
        mainWindow.setAlwaysOnTop(true, 'normal'); // Reset
        mainWindow.focus(); // FOCUS to allow Space-Start
        mainWindow.webContents.send('stop-picking-ui'); // Tell frontend picking stopped
    }
}

ipcMain.handle('start-picking', () => executeStartPicking());
ipcMain.handle('stop-picking', () => executeStopPicking());

// COLOR
ipcMain.handle('color-picked', (event, hex) => {
    if (mainWindow) mainWindow.webContents.send('color-selected', hex);
});

ipcMain.on('hover-color', (event, hex) => {
    if (mainWindow) mainWindow.webContents.send('color-hover', hex);
});

// --- GLOBAL SHORTCUTS ---
app.whenReady().then(() => {
    createWindow();

    screen.on('display-added', syncOverlays);
    screen.on('display-removed', syncOverlays);
    screen.on('display-metrics-changed', syncOverlays);

    // GLOBAL SHORTCUT: Ctrl+Shift+Space to toggle picking
    globalShortcut.register('CommandOrControl+Shift+Space', () => {
        if (isPicking) executeStopPicking();
        else executeStartPicking();
    });
});

app.on('before-quit', () => { isQuitting = true; });
app.on('will-quit', () => globalShortcut.unregisterAll());

// Fix for windows leaving stray processes
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});

// --- AUTO-UPDATE ---
const locales = {
    en: {
        laterBtn: 'Later',
        updateReadyTitle: 'Update Ready',
        updateReadyMsg: 'The update has been downloaded.',
        updateReadyDetail: 'The application will restart to install the update.',
        restartBtn: 'Restart Now'
    },
    fr: {
        laterBtn: 'Plus tard',
        updateReadyTitle: 'Mise à jour prête',
        updateReadyMsg: 'La mise à jour a été téléchargée.',
        updateReadyDetail: "L'application va redémarrer pour installer la mise à jour.",
        restartBtn: 'Redémarrer maintenant'
    },
    es: {
        laterBtn: 'Más tarde',
        updateReadyTitle: 'Actualización Lista',
        updateReadyMsg: 'La actualización se ha descargado.',
        updateReadyDetail: 'La aplicación se reiniciará para instalar la actualización.',
        restartBtn: 'Reiniciar Ahora'
    },
    de: {
        laterBtn: 'Später',
        updateReadyTitle: 'Update Bereit',
        updateReadyMsg: 'Das Update wurde heruntergeladen.',
        updateReadyDetail: 'Die Anwendung wird neu gestartet, um das Update zu installieren.',
        restartBtn: 'Jetzt Neustarten'
    }
};

const getTranslation = () => {
    let lang = app.getLocale().substring(0, 2);
    if (!locales[lang]) lang = 'en';
    return locales[lang];
};

autoUpdater.on('update-downloaded', () => {
    if (!mainWindow) return;
    const t = getTranslation();
    dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: t.updateReadyTitle,
        message: t.updateReadyMsg,
        detail: t.updateReadyDetail,
        buttons: [t.restartBtn, t.laterBtn],
        defaultId: 0,
        cancelId: 1
    }).then(result => {
        if (result.response === 0) autoUpdater.quitAndInstall();
    });
});

// Pas de fenêtre d'erreur : être hors ligne au démarrage est normal
autoUpdater.on('error', (err) => console.error('Erreur de mise à jour:', err));

// Check for updates after app start (only in production)
app.whenReady().then(() => {
    if (app.isPackaged) {
        setTimeout(() => autoUpdater.checkForUpdates().catch(() => {}), 3000);
    }
});
