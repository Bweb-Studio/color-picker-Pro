// Lance l'application installée et vérifie l'interface et la capture d'écran.
// Usage : node scripts/smoke.mjs "<chemin de l'exécutable>"
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';

const PORT = 9333;
const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const child = spawn(process.argv[2], [`--remote-debugging-port=${PORT}`], { stdio: 'inherit' });

const waitFor = async (label, check) => {
    for (let i = 0; i < 60; i++) {
        const value = await Promise.resolve().then(check).catch(() => null);
        if (value) { console.log('OK', label); return value; }
        await new Promise(r => setTimeout(r, 500));
    }
    throw new Error(`Échec : ${label}`);
};

const evaluate = (target, expression) => new Promise((resolve, reject) => {
    const socket = new WebSocket(target.webSocketDebuggerUrl);
    socket.onerror = reject;
    socket.onopen = () => socket.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } }));
    socket.onmessage = ({ data }) => { socket.close(); resolve(JSON.parse(data).result?.result?.value); };
});

try {
    const pages = await waitFor('fenêtres ouvertes', async () => {
        const list = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).filter(t => t.type === 'page');
        return list.some(t => t.url.endsWith('#/overlay')) && list.some(t => t.url.endsWith('index.html')) && list;
    });
    const main = pages.find(t => t.url.endsWith('index.html'));
    const overlay = pages.find(t => t.url.endsWith('#/overlay'));

    await waitFor(`interface en version ${version}`, () => evaluate(main, `document.body.innerText.includes('v${version}')`));
    // Icône près de l'horloge, réglages et démarrage avec Windows
    for (const name of ['keepInTray', 'openAtLogin']) {
        await waitFor(`réglage ${name} activé`, () => evaluate(main, `window.electronAPI.setSetting('${name}', true).then(s => s.${name})`));
    }
    await evaluate(main, 'window.electronAPI.close()');
    await new Promise(r => setTimeout(r, 1500));
    await waitFor("fermeture : l'app reste active", () => evaluate(main, 'true'));
    for (const name of ['keepInTray', 'openAtLogin']) {
        await waitFor(`réglage ${name} désactivé`, () => evaluate(main, `window.electronAPI.setSetting('${name}', false).then(s => !s.${name})`));
    }

    for (const shortcut of ['CommandOrControl+Alt+F9', '']) {
        await waitFor(`raccourci ${shortcut || "d'origine"} accepté`, () => evaluate(main, `window.electronAPI.setShortcut('${shortcut}').then(s => s.accepted)`));
    }

    await evaluate(main, 'window.electronAPI.startPicking()');
    await waitFor("écran capturé", () => evaluate(overlay, `document.querySelector('canvas')?.dataset.ready === 'true'`));
    await evaluate(main, 'window.electronAPI.stopPicking()');
    await waitFor('capture arrêtée', () => evaluate(overlay, `!document.querySelector('canvas')`));
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
} finally {
    child.kill();
}
