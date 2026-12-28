import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatShortcut, toAccelerator } from '../utils/shortcuts';

const ShortcutField = ({ settings, onChange }) => {
    const { t } = useTranslation();
    const [isRecording, setIsRecording] = useState(false);
    const [isRejected, setIsRejected] = useState(false);

    const apply = async (accelerator) => {
        setIsRecording(false);
        const { accepted, ...next } = await window.electronAPI.setShortcut(accelerator);
        setIsRejected(!accepted);
        onChange(next);
    };

    useEffect(() => {
        if (!isRecording) return;
        window.electronAPI.pauseShortcut();
        const cancel = () => setIsRecording(false);
        const handleKeyDown = (e) => {
            e.preventDefault();
            e.stopImmediatePropagation(); // Espace seul lancerait une capture
            if (e.code === 'Escape') return cancel();
            const accelerator = toAccelerator(e);
            if (accelerator) apply(accelerator);
        };
        window.addEventListener('keydown', handleKeyDown, true);
        window.addEventListener('blur', cancel);
        return () => {
            window.removeEventListener('keydown', handleKeyDown, true);
            window.removeEventListener('blur', cancel);
            window.electronAPI.resumeShortcut();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- apply n'utilise que des setters stables
    }, [isRecording]);

    return (
        <div className="mt-3">
            <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold">{t('shortcut')}</span>
                {!settings.isDefaultShortcut && (
                    <button onClick={() => apply()} className="text-[10px] text-blue-500 hover:underline">{t('resetShortcut')}</button>
                )}
            </div>
            <button
                data-testid="shortcut"
                onClick={() => { setIsRejected(false); setIsRecording(!isRecording); }}
                className={`w-full py-1.5 px-2 rounded text-xs font-semibold border transition-colors ${isRecording ? 'border-blue-500 text-blue-500' : 'border-gray-200 dark:border-neutral-600 bg-gray-100 dark:bg-neutral-700 hover:border-blue-400'}`}
            >
                {isRecording ? t('pressShortcut') : formatShortcut(settings.shortcut, t)}
            </button>
            {isRecording && <p className="mt-1 text-[10px] text-gray-500 dark:text-gray-400">{t('shortcutHint')}</p>}
            {isRejected && <p className="mt-1 text-[10px] text-red-500">{t('shortcutTaken')}</p>}
        </div>
    );
};

export default ShortcutField;
