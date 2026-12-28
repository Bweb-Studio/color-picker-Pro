const NAMED_KEYS = {
    Space: 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right',
    Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Insert: 'Insert',
};

// Traduit une frappe en raccourci Electron. Renvoie null tant que la combinaison n'est pas utilisable :
// il faut Ctrl ou Alt, sauf pour les touches de fonction.
export const toAccelerator = ({ code, keyCode, ctrlKey, altKey, shiftKey }) => {
    const isFunctionKey = /^F\d{1,2}$/.test(code);
    // keyCode suit la disposition du clavier (AZERTY compris), contrairement à code
    const isCharacter = /^(Key|Digit)|^(Semicolon|Comma)$/.test(code) && ((keyCode >= 65 && keyCode <= 90) || (keyCode >= 48 && keyCode <= 57));
    const key = isFunctionKey ? code : isCharacter ? String.fromCharCode(keyCode) : NAMED_KEYS[code];
    if (!key || !(ctrlKey || altKey || isFunctionKey)) return null;
    return [ctrlKey && 'CommandOrControl', altKey && 'Alt', shiftKey && 'Shift', key].filter(Boolean).join('+');
};

export const formatShortcut = (accelerator, t) => accelerator
    .split('+')
    .map(key => ({ CommandOrControl: t('keyCtrl'), Shift: t('keyShift'), Space: t('keySpace'), Up: '↑', Down: '↓', Left: '←', Right: '→' }[key] || key))
    .join(' + ');
