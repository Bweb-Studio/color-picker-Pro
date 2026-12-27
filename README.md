# Color Picker Pro

Pipette à couleurs de bureau pour Windows : capture d'une couleur sur n'importe quel écran, codes HEX / RGB / HSL / CMYK, dégradés, palettes, extraction des couleurs d'une image, export CSS, JSON, Tailwind et texte. Interface en français, anglais, espagnol et allemand.

## Raccourcis

- `Espace` : démarrer ou arrêter la capture
- `Ctrl+Maj+Espace` : pareil, depuis n'importe quel logiciel
- `Échap` : arrêter la capture

## Développement

```bash
npm install
npm run electron:dev   # lance l'app avec rechargement automatique
npm run lint
npm test
```

## Publier une version

1. Augmenter `version` dans `package.json` et mettre à jour `updateNote2` à `updateNote4` dans `src/locales/`.
2. Envoyer le code sur GitHub, sinon le tag de la version ne correspondra pas au code.
3. Sous Windows :
   - `npm run dist` crée l'installateur dans `dist_electron/`, sans rien publier ;
   - `npm run release` le crée et le publie dans les releases GitHub (variable `GH_TOKEN` requise). Les apps installées se mettent alors à jour toutes seules.

## Organisation

- `electron/` : process principal (fenêtres, capture d'écran, mises à jour) et preload
- `src/` : interface React
- `tests/` : tests des calculs de couleurs et des exports
