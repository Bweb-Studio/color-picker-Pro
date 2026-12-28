# Color Picker Pro

Pipette à couleurs de bureau pour Windows : capture d'une couleur sur n'importe quel écran, codes HEX / RGB / HSL / CMYK, dégradés, palettes, extraction des couleurs d'une image, export CSS, JSON, Tailwind et texte. Interface en français, anglais, espagnol et allemand.

## Raccourcis

- `Espace` : démarrer ou arrêter la capture
- `Ctrl+Maj+Espace` : pareil, depuis n'importe quel logiciel (modifiable dans les réglages)
- `Échap` : arrêter la capture

## Réglages (roue dentée)

- Copie automatique de la couleur capturée : non, HEX, `rgb()` ou `hsl()`
- Raccourci de capture
- Rester près de l'horloge quand on ferme la fenêtre
- Lancer avec Windows, fenêtre cachée

## Développement

```bash
npm install
npm run electron:dev   # lance l'app avec rechargement automatique
npm run lint
npm test
```

## Publier une version

1. Augmenter `version` dans `package.json` et `package-lock.json` (`npm version patch --no-git-tag-version`), et mettre à jour `updateNote2` à `updateNote4` dans `src/locales/`.
2. Envoyer le code sur `main`.
3. Sur GitHub : Actions > Installateur Windows > Run workflow. L'installateur est fabriqué et testé, puis une release en brouillon est créée.
4. Cliquer sur « Publish release » : les apps installées se mettent à jour toutes seules.

`npm run dist` crée aussi l'installateur en local, sous Windows, sans rien publier.

## Organisation

- `electron/` : process principal (fenêtres, capture d'écran, mises à jour) et preload
- `src/` : interface React
- `tests/` : tests des calculs de couleurs et des exports
