import { rgbToHex } from './colorUtils.js';

const MIN_DISTANCE = 48; // écart RVB minimal entre deux couleurs retenues

// Couleurs dominantes d'une image (données RGBA), de la plus à la moins présente
export const extractPalette = (data, count = 5) => {
    const buckets = new Map();
    for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 128) continue; // pixel transparent
        const key = (data[i] >> 4) << 8 | (data[i + 1] >> 4) << 4 | data[i + 2] >> 4;
        const bucket = buckets.get(key) || { n: 0, r: 0, g: 0, b: 0 };
        bucket.n++;
        bucket.r += data[i];
        bucket.g += data[i + 1];
        bucket.b += data[i + 2];
        buckets.set(key, bucket);
    }

    const candidates = [...buckets.values()]
        .sort((a, b) => b.n - a.n)
        .map(({ n, r, g, b }) => [Math.round(r / n), Math.round(g / n), Math.round(b / n)]);

    const picked = [];
    for (const c of candidates) {
        if (picked.length === count) break;
        if (picked.every(p => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]) >= MIN_DISTANCE)) picked.push(c);
    }
    return picked.map(([r, g, b]) => rgbToHex(r, g, b));
};
