const { app, BrowserWindow, ipcMain, screen, globalShortcut, dialog, desktopCapturer, nativeImage, clipboard, Tray, Menu, shell } = require('electron');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { autoUpdater } = require('electron-updater');

// La mise à jour se télécharge en arrière-plan et s'installe au plus tard à la fermeture
autoUpdater.autoDownload = true;
autoUpdater.autoInstallOnAppQuit = true;

const APP_URL = app.isPackaged
    ? pathToFileURL(path.join(app.getAppPath(), 'dist', 'index.html')).href
    : 'http://localhost:5173/';

// Seule adresse que l'app peut ouvrir, dans le navigateur de l'utilisateur
const STUDIO_URL = 'https://bweb-studio.bwebstudio.workers.dev/';

const WEB_PREFERENCES = {
    preload: path.join(__dirname, 'preload.cjs'),
    nodeIntegration: false,
    contextIsolation: true
};

// Lancée par Windows à l'ouverture de session : l'app démarre sans fenêtre
const HIDDEN_ARG = '--hidden';
const UPDATE_CHECK_INTERVAL = 6 * 60 * 60 * 1000;

// Une seule instance : relancer l'app rouvre la fenêtre existante
const isFirstInstance = app.requestSingleInstanceLock();
if (!isFirstInstance) app.exit();
app.on('second-instance', () => showMainWindow());

let mainWindow;
let tray;
const overlayWindows = new Map(); // id d'écran -> fenêtre de capture
let isPicking = false;
let isQuitting = false;

// --- STATE ---
let isMinimized = false;
let expandedBounds = { x: null, y: null, width: 340, height: 600 };
let minimizedBounds = { x: null, y: null, width: 60, height: 60 };

// --- RÉGLAGES ---
const settingsPath = () => path.join(app.getPath('userData'), 'settings.json');
const DEFAULT_SHORTCUT = 'CommandOrControl+Shift+Space';
let shortcut = DEFAULT_SHORTCUT; // lance ou arrête la capture depuis n'importe quel logiciel
let keepInTray = false; // la croix cache la fenêtre au lieu de quitter
let language = null; // langue choisie dans l'interface

function loadSettings() {
    try {
        const saved = JSON.parse(fs.readFileSync(settingsPath(), 'utf8'));
        keepInTray = saved.keepInTray === true;
        if (typeof saved.shortcut === 'string') shortcut = saved.shortcut;
    } catch { /* premier lancement ou fichier illisible */ }
}

function saveSettings() {
    try {
        fs.writeFileSync(settingsPath(), JSON.stringify({ keepInTray, shortcut }));
    } catch (e) {
        console.error('Réglages non enregistrés', e);
    }
}

// Renvoie false si la combinaison est invalide ou déjà prise par un autre logiciel
function registerShortcut(accelerator) {
    try {
        return globalShortcut.register(accelerator, () => {
            if (isPicking) executeStopPicking();
            else executeStartPicking();
        });
    } catch {
        return false;
    }
}

const getSettings = () => ({
    keepInTray,
    shortcut,
    isDefaultShortcut: shortcut === DEFAULT_SHORTCUT,
    openAtLogin: app.getLoginItemSettings({ args: [HIDDEN_ARG] }).openAtLogin
});

ipcMain.handle('get-settings', getSettings);

ipcMain.handle('set-setting', (event, name, value) => {
    if (name === 'keepInTray') {
        keepInTray = value === true;
        saveSettings();
    }
    // En développement, on enregistrerait Electron lui-même au démarrage de Windows
    if (name === 'openAtLogin' && app.isPackaged) {
        app.setLoginItemSettings({ openAtLogin: value === true, args: [HIDDEN_ARG] });
    }
    return getSettings();
});

// Pendant la saisie d'un nouveau raccourci, l'ancien ne doit pas lancer une capture
ipcMain.handle('pause-shortcut', () => globalShortcut.unregister(shortcut));
ipcMain.handle('resume-shortcut', () => {
    if (!globalShortcut.isRegistered(shortcut)) registerShortcut(shortcut);
});

// Sans argument, revient au raccourci d'origine
ipcMain.handle('set-shortcut', (event, accelerator) => {
    const next = accelerator || DEFAULT_SHORTCUT;
    globalShortcut.unregister(shortcut);
    const accepted = registerShortcut(next);
    if (accepted) {
        shortcut = next;
        saveSettings();
        updateTrayMenu();
    } else {
        registerShortcut(shortcut);
    }
    return { ...getSettings(), accepted };
});

ipcMain.on('set-language', (event, lang) => {
    language = lang;
    updateTrayMenu();
});

// --- ICÔNE PRÈS DE L'HORLOGE ---
function showMainWindow() {
    if (!mainWindow) return;
    mainWindow.show();
    mainWindow.focus();
}

function hideToTray() {
    if (isPicking) executeStopPicking();
    mainWindow?.hide();
}

function updateTrayMenu() {
    if (!tray) return;
    const t = getTranslation();
    tray.setContextMenu(Menu.buildFromTemplate([
        { label: t.trayOpen, click: showMainWindow },
        { label: t.trayCapture, accelerator: shortcut, click: executeStartPicking },
        { type: 'separator' },
        { label: t.trayQuit, click: () => app.quit() }
    ]));
}

function createTray(icon) {
    tray = new Tray(icon);
    tray.setToolTip('Color Picker Pro');
    tray.on('click', showMainWindow);
    updateTrayMenu();
}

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
        show: !process.argv.includes(HIDDEN_ARG),
        icon: appIcon || iconPath, // Custom icon for taskbar
        webPreferences: WEB_PREFERENCES
    });

    lockNavigation(mainWindow);
    mainWindow.loadURL(APP_URL);

    syncOverlays();
    const trayIcon = appIcon && !appIcon.isEmpty()
        ? appIcon
        : nativeImage.createFromPath(iconPath.replace(/\.ico$/, '.png')).resize({ width: 32 });
    if (!trayIcon.isEmpty()) createTray(trayIcon);

    mainWindow.on('close', (e) => {
        if (isQuitting || !keepInTray || !tray) return;
        e.preventDefault();
        hideToTray();
    });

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
    win.webContents.setWindowOpenHandler(({ url }) => {
        if (url === STUDIO_URL) shell.openExternal(url);
        return { action: 'deny' };
    });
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

ipcMain.handle('close-app', () => {
    if (keepInTray && tray) hideToTray();
    else app.quit();
});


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
            if (!mainWindow.isVisible()) mainWindow.showInactive(); // cachée près de l'horloge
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

// Le presse-papiers du navigateur est refusé quand la fenêtre n'a pas le focus (pendant une capture)
ipcMain.on('copy-text', (event, text) => clipboard.writeText(String(text)));

ipcMain.on('hover-color', (event, hex) => {
    if (mainWindow) mainWindow.webContents.send('color-hover', hex);
});

// --- GLOBAL SHORTCUTS ---
app.whenReady().then(() => {
    if (!isFirstInstance) return;
    loadSettings();
    createWindow();

    screen.on('display-added', syncOverlays);
    screen.on('display-removed', syncOverlays);
    screen.on('display-metrics-changed', syncOverlays);

    registerShortcut(shortcut);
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
        restartBtn: 'Restart Now',
        trayOpen: 'Open',
        trayCapture: 'Pick a color',
        trayQuit: 'Quit'
    },
    fr: {
        laterBtn: 'Plus tard',
        updateReadyTitle: 'Mise à jour prête',
        updateReadyMsg: 'La mise à jour a été téléchargée.',
        updateReadyDetail: "L'application va redémarrer pour installer la mise à jour.",
        restartBtn: 'Redémarrer maintenant',
        trayOpen: 'Ouvrir',
        trayCapture: 'Capturer une couleur',
        trayQuit: 'Quitter'
    },
    es: {
        laterBtn: 'Más tarde',
        updateReadyTitle: 'Actualización Lista',
        updateReadyMsg: 'La actualización se ha descargado.',
        updateReadyDetail: 'La aplicación se reiniciará para instalar la actualización.',
        restartBtn: 'Reiniciar Ahora',
        trayOpen: 'Abrir',
        trayCapture: 'Capturar un color',
        trayQuit: 'Salir'
    },
    de: {
        laterBtn: 'Später',
        updateReadyTitle: 'Update Bereit',
        updateReadyMsg: 'Das Update wurde heruntergeladen.',
        updateReadyDetail: 'Die Anwendung wird neu gestartet, um das Update zu installieren.',
        restartBtn: 'Jetzt Neustarten',
        trayOpen: 'Öffnen',
        trayCapture: 'Farbe aufnehmen',
        trayQuit: 'Beenden'
    }
};

const getTranslation = () => {
    let lang = (language || app.getLocale()).substring(0, 2);
    if (!locales[lang]) lang = 'en';
    return locales[lang];
};

let isUpdateReady = false;
autoUpdater.on('update-downloaded', () => {
    if (!mainWindow || isUpdateReady) return;
    isUpdateReady = true;
    showMainWindow();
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
    if (app.isPackaged && isFirstInstance) {
        const check = () => { if (!isUpdateReady) autoUpdater.checkForUpdates().catch(() => {}); };
        setTimeout(check, 3000);
        setInterval(check, UPDATE_CHECK_INTERVAL); // l'app peut rester ouverte des jours
    }
});
