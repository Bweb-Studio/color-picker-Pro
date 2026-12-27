import { getColorName } from './colorNaming.js';

const slugify = (text) => text
    .replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

// Donne à chaque élément un nom lisible et un identifiant unique
const describe = (items, { language, gradientLabel }) => {
    const used = new Map();
    return items.map(({ hex, isGradient = false }) => {
        const name = isGradient ? gradientLabel : getColorName(hex, language);
        const base = slugify(name);
        const n = (used.get(base) || 0) + 1;
        used.set(base, n);
        return { hex, isGradient, name, key: n === 1 ? base : `${base}-${n}` };
    });
};

const FORMATS = {
    css: {
        mimeType: 'text/css',
        extension: 'css',
        render: (entries) => `:root {\n${entries.map(e => `  --color-${e.key}: ${e.hex}; /* ${e.name} */`).join('\n')}\n}\n`,
    },
    json: {
        mimeType: 'application/json',
        extension: 'json',
        render: (entries) => JSON.stringify(entries.map(({ hex, name }) => ({ hex, name })), null, 2),
    },
    tailwind: {
        mimeType: 'text/javascript',
        extension: 'js',
        render: (entries) => {
            const pick = (gradient) => Object.fromEntries(entries.filter(e => e.isGradient === gradient).map(e => [e.key, e.hex]));
            const extend = { colors: pick(false), backgroundImage: pick(true) };
            return `module.exports = ${JSON.stringify({ theme: { extend } }, null, 2)}\n`;
        },
    },
    txt: {
        mimeType: 'text/plain',
        extension: 'txt',
        render: (entries) => entries.map(e => `${e.name}: ${e.hex}`).join('\n'),
    },
};

export const exportPalette = (items, format, options) => {
    const { render, mimeType, extension } = FORMATS[format];
    return { content: render(describe(items, options)), mimeType, extension };
};
