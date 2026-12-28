import { hexToRgb, rgbToHsl } from './colorUtils.js';

export const COPY_FORMATS = ['off', 'hex', 'rgb', 'hsl'];

// Texte prêt à coller en CSS, ou null si la copie automatique est désactivée
export const formatColor = (hex, format) => {
    const { r, g, b } = hexToRgb(hex);
    if (format === 'hex') return hex.toUpperCase();
    if (format === 'rgb') return `rgb(${r}, ${g}, ${b})`;
    if (format === 'hsl') {
        const { h, s, l } = rgbToHsl(r, g, b);
        return `hsl(${h}, ${s}%, ${l}%)`;
    }
    return null;
};
