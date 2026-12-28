import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hexToRgb, hslToRgb, rgbToHex, rgbToHslExact } from '../src/utils/colorUtils.js';
import { getColorName } from '../src/utils/colorNaming.js';
import { extractPalette } from '../src/utils/extractPalette.js';
import { formatColor } from '../src/utils/copyFormats.js';
import { toAccelerator } from '../src/utils/shortcuts.js';
import { exportPalette } from '../src/utils/exporters.js';

const options = { language: 'fr', gradientLabel: 'Dégradé' };
const items = [
    { hex: '#0000ff' },
    { hex: '#0000fe' },
    { hex: '#00008b' },
    { hex: 'linear-gradient(90deg, #ff0000, #00ff00)', isGradient: true },
];

test('hex -> TSL -> hex ne modifie aucune couleur', () => {
    for (let n = 0; n <= 0xffffff; n += 101) {
        const hex = '#' + n.toString(16).padStart(6, '0');
        const { r, g, b } = hexToRgb(hex);
        const { h, s, l } = rgbToHslExact(r, g, b);
        const back = hslToRgb(h, s, l);
        assert.equal(rgbToHex(back.r, back.g, back.b), hex);
    }
});

test('les noms de couleurs suivent la langue', () => {
    assert.equal(getColorName('#FF0000', 'fr-FR'), 'Rouge');
    assert.equal(getColorName('#fe0101', 'de'), 'Rot');
    assert.equal(getColorName('#ff0000', 'it'), 'Red');
});

test("l'export Tailwind garde les couleurs proches et sépare les dégradés", () => {
    const { content } = exportPalette(items, 'tailwind', options);
    const { extend } = JSON.parse(content.replace('module.exports = ', '')).theme;
    assert.deepEqual(extend.colors, { bleu: '#0000ff', 'bleu-2': '#0000fe', 'bleu-fonce': '#00008b' });
    assert.deepEqual(extend.backgroundImage, { degrade: items[3].hex });
});

test("l'export CSS a des noms uniques", () => {
    const names = exportPalette(items, 'css', options).content.match(/--[\w-]+/g);
    assert.equal(new Set(names).size, items.length);
});

test("l'extraction renvoie les couleurs dominantes et ignore le transparent", () => {
    const fill = (n, rgba) => Array(n).fill(rgba).flat();
    const data = [...fill(500, [0, 0, 0, 0]), ...fill(30, [255, 0, 0, 255]), ...fill(60, [0, 0, 255, 255]), ...fill(5, [230, 2, 2, 255])];
    assert.deepEqual(extractPalette(data), ['#0000ff', '#ff0000']);
    assert.deepEqual(extractPalette(fill(10, [0, 0, 0, 0])), []);
});

test('la copie automatique donne un texte prêt à coller en CSS', () => {
    assert.equal(formatColor('#ff8800', 'hex'), '#FF8800');
    assert.equal(formatColor('#ff8800', 'rgb'), 'rgb(255, 136, 0)');
    assert.equal(formatColor('#ff8800', 'hsl'), 'hsl(32, 100%, 50%)');
    assert.equal(formatColor('#ff8800', 'off'), null);
});

test('une frappe devient un raccourci seulement si elle est utilisable', () => {
    assert.equal(toAccelerator({ code: 'KeyC', keyCode: 67, ctrlKey: true, altKey: true }), 'CommandOrControl+Alt+C');
    assert.equal(toAccelerator({ code: 'KeyQ', keyCode: 65, ctrlKey: true }), 'CommandOrControl+A'); // AZERTY
    assert.equal(toAccelerator({ code: 'F8', keyCode: 119 }), 'F8');
    assert.equal(toAccelerator({ code: 'KeyC', keyCode: 67, shiftKey: true }), null);
    assert.equal(toAccelerator({ code: 'ControlLeft', keyCode: 17, ctrlKey: true }), null);
});
