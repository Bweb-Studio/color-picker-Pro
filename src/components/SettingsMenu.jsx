import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ShortcutField from './ShortcutField';
import { COPY_FORMATS } from '../utils/copyFormats';

const SettingsMenu = ({ copyFormat, onCopyFormatChange, onClose }) => {
    const { t } = useTranslation();
    const [system, setSystem] = useState(null); // réglages gérés par le process principal

    useEffect(() => {
        window.electronAPI?.getSettings().then(setSystem);
    }, []);

    const toggle = async (name) => setSystem(await window.electronAPI.setSetting(name, !system[name]));

    return (
        <>
            <div className="fixed inset-0 z-40" onClick={onClose} />
            <div className="absolute top-8 right-0 z-50 w-60 p-3 bg-white dark:bg-neutral-800 rounded-lg shadow-xl border border-gray-200 dark:border-neutral-700 text-gray-900 dark:text-white">
                <div className="text-xs font-bold mb-2">{t('autoCopy')}</div>
                <div className="grid grid-cols-4 gap-1">
                    {COPY_FORMATS.map(format => (
                        <button
                            key={format}
                            aria-pressed={copyFormat === format}
                            onClick={() => onCopyFormatChange(format)}
                            className={`py-1 rounded text-[10px] font-bold transition-colors ${copyFormat === format ? 'bg-blue-500 text-white' : 'bg-gray-100 dark:bg-neutral-700 hover:bg-gray-200 dark:hover:bg-neutral-600'}`}
                        >
                            {format === 'off' ? t('off') : format.toUpperCase()}
                        </button>
                    ))}
                </div>

                {system && <ShortcutField settings={system} onChange={setSystem} />}

                {system && ['keepInTray', 'openAtLogin'].map(name => (
                    <label key={name} className="flex items-center gap-2 mt-3 text-xs cursor-pointer">
                        <input type="checkbox" checked={system[name]} onChange={() => toggle(name)} className="w-4 h-4 flex-shrink-0 accent-blue-500" />
                        {t(name)}
                    </label>
                ))}
            </div>
        </>
    );
};

export default SettingsMenu;
