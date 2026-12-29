import React, { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Save } from 'lucide-react';
import { EyeDropperIcon, MoonIcon, SunIcon, XMarkIcon, MinusIcon, ClipboardDocumentIcon, StopIcon, ArrowPathIcon, ArrowDownTrayIcon, FolderIcon, GlobeAltIcon, Cog6ToothIcon } from '@heroicons/react/24/outline';
import { hexToRgb, rgbToHsl, rgbToCmyk, getContrastColor } from '../utils/colorUtils';
import { getColorName } from '../utils/colorNaming';
import { extractPalette } from '../utils/extractPalette';
import { exportPalette } from '../utils/exporters';
import { LANGUAGES } from '../i18n';
import { COPY_FORMATS, formatColor } from '../utils/copyFormats';
import HistoryList from './HistoryList';
import ColorMixer from './ColorMixer';
import SettingsMenu from './SettingsMenu';

const MAX_HISTORY = 50;
const MAX_IMAGE_SIDE = 200; // côté de la miniature analysée pour extraire les couleurs
const FLAGS = { en: '🇺🇸', fr: '🇫🇷', es: '🇪🇸', de: '🇩🇪' };

const readList = (key) => {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        return Array.isArray(value) ? value : [];
    } catch {
        return [];
    }
};

// Les couleurs sont stockées en minuscules ; les anciennes versions gardaient de simples chaînes
const normalizeItems = (items) => items
    .map(item => (typeof item === 'string' ? { hex: item, pinned: false } : item))
    .filter(item => typeof item?.hex === 'string')
    .map(item => (item.isGradient ? item : { ...item, hex: item.hex.toLowerCase() }));

// Ajoute des couleurs en tête, juste après les épinglées et sans doublon
const addColors = (history, items) => {
    const pinned = history.filter(i => i.pinned);
    const fresh = items.filter(i => !pinned.some(p => p.hex === i.hex));
    const rest = history.filter(i => !i.pinned && !fresh.some(f => f.hex === i.hex));
    return [...pinned, ...fresh, ...rest].slice(0, MAX_HISTORY);
};

const pinnedFirst = (items) => [...items.filter(i => i.pinned), ...items.filter(i => !i.pinned)];

const gradientCss = (colors) => `linear-gradient(90deg, ${colors.join(', ')})`;

const ColorCard = ({ label, value, isCopied, onCopy }) => (
    <div
        onClick={() => onCopy(value, label)}
        className="flex items-center justify-between p-2 bg-white dark:bg-neutral-800 rounded-lg border border-gray-200 dark:border-neutral-700 cursor-pointer hover:border-blue-400 dark:hover:border-blue-500 shadow-sm transition-all group active:scale-95 h-14"
    >
        <div className="flex flex-col overflow-hidden w-full pr-2">
            <span className="text-[10px] uppercase font-bold text-gray-400">{label}</span>
            <span className="text-xs font-mono text-gray-900 dark:text-white font-semibold truncate w-full" title={value}>{value}</span>
        </div>
        {isCopied ? <span className="text-[10px] text-green-500 font-bold flex-shrink-0">✓</span> : <ClipboardDocumentIcon className="w-4 h-4 text-gray-400 opacity-0 group-hover:opacity-100 flex-shrink-0" />}
    </div>
);

const ColorWidget = ({ onMinimize }) => {
    const { t, i18n } = useTranslation();
    const language = (i18n.language || 'en').slice(0, 2);
    const [showLangMenu, setShowLangMenu] = useState(false);
    const [showSettings, setShowSettings] = useState(false);
    const [copyFormat, setCopyFormat] = useState(() => {
        const saved = localStorage.getItem('color-picker-copy-format');
        return COPY_FORMATS.includes(saved) ? saved : 'hex';
    });
    const [showUpdateModal, setShowUpdateModal] = useState(() => localStorage.getItem('lastSeenVersion') !== __APP_VERSION__);
    // Array<{ hex, pinned, isGradient?, colors?, sourceImage? }>
    const [history, setHistory] = useState(() => normalizeItems(readList('color-picker-history')));
    const [color, setColor] = useState(() => history[0]?.hex || '#ffffff');
    const [isDark, setIsDark] = useState(() => localStorage.getItem('color-picker-dark') === 'true');
    const [copied, setCopied] = useState(null);
    const copiedTimer = useRef(null);
    const [isPicking, setIsPicking] = useState(false);
    const [showExportMenu, setShowExportMenu] = useState(false);
    const [savedPalettes, setSavedPalettes] = useState(() => readList('color-picker-palettes'));
    const [showSavesMenu, setShowSavesMenu] = useState(false);
    const [showSaveModal, setShowSaveModal] = useState(false);
    const [saveName, setSaveName] = useState('');
    const [showResetModal, setShowResetModal] = useState(false);
    const [showSelectionMenu, setShowSelectionMenu] = useState(false);
    const [gradientSelection, setGradientSelection] = useState([]);
    const [editingColor, setEditingColor] = useState(null);
    const [isDraggingImage, setIsDraggingImage] = useState(false);

    useEffect(() => localStorage.setItem('lastSeenVersion', __APP_VERSION__), []);
    useEffect(() => localStorage.setItem('color-picker-history', JSON.stringify(history)), [history]);
    useEffect(() => localStorage.setItem('color-picker-palettes', JSON.stringify(savedPalettes)), [savedPalettes]);

    useEffect(() => localStorage.setItem('color-picker-copy-format', copyFormat), [copyFormat]);
    useEffect(() => window.electronAPI?.setLanguage(language), [language]);

    useEffect(() => {
        localStorage.setItem('color-picker-dark', String(isDark));
        document.documentElement.classList.toggle('dark', isDark);
    }, [isDark]);

    const flashCopied = (type) => {
        setCopied(type);
        clearTimeout(copiedTimer.current);
        copiedTimer.current = setTimeout(() => setCopied(null), 1500);
    };

    const startPicking = async () => { setIsPicking(true); if (window.electronAPI) await window.electronAPI.startPicking(); };
    const stopPicking = async () => { setIsPicking(false); if (window.electronAPI) await window.electronAPI.stopPicking(); };
    const togglePicking = async (e) => {
        if (e) e.currentTarget.blur();
        if (isPicking) { await stopPicking(); } else { await startPicking(); }
    };

    const isModalOpen = showSaveModal || showResetModal || showUpdateModal || editingColor !== null;

    useEffect(() => {
        const handleKeyDown = (e) => {
            // Espace reste une touche normale dans un champ de saisie ou une fenêtre ouverte
            if (e.code !== 'Space' || isModalOpen || e.target.closest?.('input, textarea')) return;
            e.preventDefault();
            if (e.repeat) return;
            if (isPicking) stopPicking(); else startPicking();
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isPicking, isModalOpen]);

    useEffect(() => {
        if (!window.electronAPI) return;
        const unsubscribe = [
            window.electronAPI.onColorHover(setColor),
            window.electronAPI.onColorSelected((hex) => {
                setColor(hex);
                setHistory(prev => addColors(prev, [{ hex, pinned: false }]));
                const text = formatColor(hex, copyFormat);
                if (text) {
                    window.electronAPI.copyText(text);
                    flashCopied('auto');
                }
            }),
            window.electronAPI.onStartPickingUI(() => setIsPicking(true)),
            window.electronAPI.onStopPickingUI(() => setIsPicking(false)),
        ];
        return () => unsubscribe.forEach(remove => remove());
    }, [copyFormat]);

    const handleMinimizeApp = async () => {
        if (isPicking) await stopPicking();
        onMinimize();
    };
    const handleCloseApp = async () => { if (window.electronAPI) window.electronAPI.close(); };

    const clearHistory = () => {
        setShowResetModal(true);
    };

    const confirmClearHistory = () => {
        setHistory(prev => prev.filter(i => i.pinned));
        setShowResetModal(false);
    };

    const togglePin = (hex) => {
        setHistory(prev => pinnedFirst(prev.map(i => (i.hex === hex ? { ...i, pinned: !i.pinned } : i))));
    };

    const deleteColor = (hex) => {
        setHistory(prev => prev.filter(i => i.hex !== hex));
        setGradientSelection(prev => prev.filter(h => h !== hex));
    };

    // GRADIENT LOGIC
    const toggleGradientSelect = (hex) => {
        setGradientSelection(prev => {
            if (prev.includes(hex)) return prev.filter(h => h !== hex);
            if (prev.length < 4) return [...prev, hex];
            return prev;
        });
    };

    const createGradient = () => {
        if (gradientSelection.length < 2) return;
        const hex = gradientCss(gradientSelection);
        const gradient = { isGradient: true, colors: gradientSelection, hex, pinned: true };
        setHistory(prev => [gradient, ...prev.filter(i => i.hex !== hex)].slice(0, MAX_HISTORY));
        setColor(hex);
        setGradientSelection([]);
    };

    const reorderGradient = (from, to) => {
        if (Number.isNaN(from) || from === to) return;
        const colors = [...gradientColors];
        const [moved] = colors.splice(from, 1);
        colors.splice(to, 0, moved);
        const hex = gradientCss(colors);
        setHistory(prev => prev
            .filter(i => i.hex !== hex)
            .map(i => (i.hex === color ? { ...i, hex, colors } : i)));
        setColor(hex);
    };

    // MIXER LOGIC
    const handleReplaceColor = (hex) => {
        setHistory(prev => prev
            .filter(i => i.hex === editingColor || i.hex !== hex)
            .map(i => (i.hex === editingColor ? { ...i, hex } : i)));
        setGradientSelection(prev => prev.filter(h => h !== editingColor));
        setColor(hex);
        setEditingColor(null);
    };

    const handleSaveNewColor = (hex) => {
        setHistory(prev => addColors(prev, [{ hex, pinned: false }]));
        setColor(hex);
        setEditingColor(null);
    };

    // IMAGE EXTRACTION
    const handleDragOver = (e) => {
        e.preventDefault();
        setIsDraggingImage(true);
    };
    const handleDragLeave = (e) => {
        e.preventDefault();
        setIsDraggingImage(false);
    };
    const handleDrop = (e) => {
        e.preventDefault();
        setIsDraggingImage(false);
        const file = e.dataTransfer.files[0];
        if (!file?.type.startsWith('image/')) return;

        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onerror = () => URL.revokeObjectURL(url);
        img.onload = () => {
            URL.revokeObjectURL(url);
            const scale = Math.min(1, MAX_IMAGE_SIDE / Math.max(img.width, img.height));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(img.width * scale));
            canvas.height = Math.max(1, Math.round(img.height * scale));
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

            const colors = extractPalette(ctx.getImageData(0, 0, canvas.width, canvas.height).data)
                .map(hex => ({ hex, pinned: false, sourceImage: file.name }));
            if (colors.length === 0) return; // image entièrement transparente

            setSavedPalettes(prev => [...prev, { id: Date.now(), name: file.name, colors }]);
            setHistory(prev => addColors(prev, colors));
            setColor(colors[0].hex);
        };
        img.src = url;
    };

    // Save/Load Palettes
    const savePalette = () => {
        setShowSaveModal(true);
        setSaveName('');
    };

    const confirmSavePalette = () => {
        if (saveName.trim()) {
            const newPalette = {
                id: Date.now(),
                name: saveName.trim(),
                colors: history
            };
            setSavedPalettes(prev => [...prev, newPalette]);
            setShowSaveModal(false);
            setSaveName('');
        }
    };

    const loadPalette = (palette) => {
        setHistory(normalizeItems(palette.colors || []));
        setGradientSelection([]);
        setShowSavesMenu(false);
    };

    const deletePalette = (paletteId) => {
        setSavedPalettes(prev => prev.filter(p => p.id !== paletteId));
    };

    const handleExport = (format) => {
        const { content, mimeType, extension } = exportPalette(history, format, { language, gradientLabel: t('gradient') });
        const url = URL.createObjectURL(new Blob([content], { type: mimeType }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `palette-${new Date().toISOString().slice(0, 10)}.${extension}`;
        a.click();
        URL.revokeObjectURL(url);
        setShowExportMenu(false);
    };

    const copyToClipboard = (text, type) => {
        navigator.clipboard.writeText(text);
        flashCopied(type);
    };

    const isGradientColor = color.includes('gradient');
    const gradientColors = isGradientColor ? color.match(/#[0-9a-f]{6}/gi) || [] : [];
    const shownColors = (isGradientColor ? gradientColors : [color]).map(hex => {
        const { r, g, b } = hexToRgb(hex) || { r: 0, g: 0, b: 0 };
        const hsl = rgbToHsl(r, g, b);
        const cmyk = rgbToCmyk(r, g, b);
        return {
            HEX: hex.toUpperCase(),
            RGB: `${r}, ${g}, ${b}`,
            HSL: `${hsl.h}, ${hsl.s}%, ${hsl.l}%`, // sans « ° », que hsl() refuse en CSS
            CMYK: `${cmyk.c}%, ${cmyk.m}%, ${cmyk.y}%, ${cmyk.k}%`,
        };
    });
    const textColor = isGradientColor ? 'white' : getContrastColor(color);

    const handleBulkDelete = () => {
        setHistory(prev => prev.filter(i => !gradientSelection.includes(i.hex)));
        setGradientSelection([]);
        setShowSelectionMenu(false);
    };

    return (
        <div className="w-full h-full bg-white dark:bg-neutral-900 rounded-xl shadow-2xl border-2 border-gray-300 dark:border-neutral-700 overflow-hidden flex flex-col font-sans transition-colors duration-300 relative">

            {editingColor && (
                <ColorMixer
                    initialHex={editingColor}
                    onReplace={handleReplaceColor}
                    onSaveNew={handleSaveNewColor}
                    onClose={() => setEditingColor(null)}
                />
            )}

            {showExportMenu && <div className="fixed inset-0 z-40" onClick={() => setShowExportMenu(false)}></div>}
            {showSavesMenu && <div className="fixed inset-0 z-40" onClick={() => setShowSavesMenu(false)}></div>}

            {/* Save Palette Modal */}
            {showSaveModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                    <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-2xl p-4 w-64 border border-gray-200 dark:border-neutral-700">
                        <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-3">{t('savePalette')}</h3>
                        <input
                            type="text"
                            value={saveName}
                            onChange={(e) => setSaveName(e.target.value)}
                            placeholder={t('paletteName')}
                            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-neutral-600 bg-white dark:bg-neutral-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 mb-3"
                            autoFocus
                            onKeyDown={(e) => e.key === 'Enter' && confirmSavePalette()}
                        />
                        <div className="flex gap-2">
                            <button
                                onClick={() => setShowSaveModal(false)}
                                className="flex-1 px-3 py-2 text-xs rounded-lg bg-gray-200 dark:bg-neutral-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-neutral-600 transition-colors"
                            >
                                {t('cancel')}
                            </button>
                            <button
                                onClick={confirmSavePalette}
                                className="flex-1 px-3 py-2 text-xs rounded-lg bg-green-500 text-white hover:bg-green-600 transition-colors"
                            >
                                {t('save')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Reset Confirmation Modal */}
            {showResetModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
                    <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-2xl p-4 w-64 border border-gray-200 dark:border-neutral-700">
                        <h3 className="text-sm font-bold text-gray-900 dark:text-white mb-2">{t('clearHistory')}</h3>
                        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">{t('pinnedColorsKept')}</p>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setShowResetModal(false)}
                                className="flex-1 px-3 py-2 text-xs rounded-lg bg-gray-200 dark:bg-neutral-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-neutral-600 transition-colors"
                            >
                                {t('cancel')}
                            </button>
                            <button
                                onClick={confirmClearHistory}
                                className="flex-1 px-3 py-2 text-xs rounded-lg bg-red-500 text-white hover:bg-red-600 transition-colors"
                            >
                                {t('clear')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Update Notes Modal */}
            {showUpdateModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
                    <div className="bg-white dark:bg-neutral-800 rounded-xl shadow-2xl p-5 w-72 border border-gray-200 dark:border-neutral-700 animate-in fade-in zoom-in-95">
                        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-2">{t('updateTitle')} {__APP_VERSION__}</h3>
                        <div className="text-sm text-gray-600 dark:text-gray-300 mb-4 space-y-2">
                            <p>{t('updateNote1')}</p>
                            <ul className="list-disc pl-4 text-xs space-y-1">
                                <li>{t('updateNote2')}</li>
                                <li>{t('updateNote3')}</li>
                                <li>{t('updateNote4')}</li>
                            </ul>
                        </div>
                        <button
                            onClick={() => setShowUpdateModal(false)}
                            className="w-full px-4 py-2 text-sm font-bold rounded-lg bg-blue-500 text-white hover:bg-blue-600 transition-colors shadow-sm"
                        >
                            {t('updateOk')}
                        </button>
                    </div>
                </div>
            )}

            {/* Header */}
            <div style={{ WebkitAppRegion: 'drag' }} className="h-10 bg-gray-100 dark:bg-neutral-800 flex items-center justify-between px-3 border-b border-gray-200 dark:border-neutral-700 select-none flex-shrink-0">
                <div className="flex items-center gap-2" style={{ WebkitAppRegion: 'no-drag' }}>
                    <img src="./icon.png" alt="App Icon" className="w-5 h-5 rounded-full shadow-sm" />
                    <span className="text-xs font-bold text-gray-900 dark:text-white ml-1">Color Picker Pro <span className="text-[10px] text-gray-500 font-normal">v{__APP_VERSION__}</span></span>
                </div>
                <div className="flex items-center gap-1" style={{ WebkitAppRegion: 'no-drag' }}>
                    <div className="relative">
                        <button onClick={() => setShowLangMenu(!showLangMenu)} className="p-1 flex items-center gap-1 hover:bg-gray-200 dark:hover:bg-neutral-700 rounded text-gray-900 dark:text-white transition-colors uppercase text-[10px] font-bold">
                            <GlobeAltIcon className="w-4 h-4" />
                            {language}
                        </button>
                        {showLangMenu && (
                            <div className="absolute top-8 right-0 z-50 bg-white dark:bg-neutral-800 rounded-lg shadow-xl border border-gray-200 dark:border-neutral-700 py-1 w-24 flex flex-col">
                                {LANGUAGES.map(lng => (
                                    <button 
                                        key={lng} 
                                        onClick={() => { i18n.changeLanguage(lng); setShowLangMenu(false); }} 
                                        className="px-3 py-1 text-left text-xs text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-neutral-700 uppercase font-bold"
                                    >
                                        {FLAGS[lng]} {lng}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                    <div className="relative">
                        <button onClick={() => setShowSettings(!showSettings)} title={t('settings')} className="p-1 hover:bg-gray-200 dark:hover:bg-neutral-700 rounded text-gray-900 dark:text-white transition-colors">
                            <Cog6ToothIcon className="w-4 h-4" />
                        </button>
                        {showSettings && <SettingsMenu copyFormat={copyFormat} onCopyFormatChange={setCopyFormat} onClose={() => setShowSettings(false)} />}
                    </div>
                    <button onClick={() => setIsDark(!isDark)} className="p-1 hover:bg-gray-200 dark:hover:bg-neutral-700 rounded text-gray-900 dark:text-white transition-colors">
                        {isDark ? <SunIcon className="w-4 h-4" /> : <MoonIcon className="w-4 h-4" />}
                    </button>
                    <button onClick={handleMinimizeApp} className="p-1 hover:bg-gray-200 dark:hover:bg-neutral-700 rounded text-gray-900 dark:text-white transition-colors">
                        <MinusIcon className="w-4 h-4" />
                    </button>
                    <button onClick={handleCloseApp} className="p-1 hover:bg-red-100 hover:text-red-500 dark:hover:bg-neutral-700 rounded text-gray-900 dark:text-white transition-colors">
                        <XMarkIcon className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Main Color Display & Image Drop Zone (50/50 SPLIT) */}
            <div className="h-32 w-full flex flex-shrink-0 border-b border-gray-200 dark:border-neutral-700">

                {/* LEFT: Main Color (50%) */}
                <div
                    className="w-[50%] h-full relative flex flex-col items-center justify-center transition-colors duration-200 cursor-pointer group"
                    style={{ [isGradientColor ? 'background' : 'backgroundColor']: (history.length === 0 && !isPicking) ? 'transparent' : color }}
                    onClick={() => { if (history.length > 0) copyToClipboard(color, 'main'); }}
                    title={history.length === 0 ? "" : t('clickToCopy')}
                >
                    {gradientColors.length > 0 && (
                        <div className="absolute bottom-1 w-full flex justify-center gap-1 z-20" onClick={(e) => e.stopPropagation()}>
                            {gradientColors.map((c, i) => (
                                <div
                                    key={i}
                                    draggable
                                    onDragStart={(e) => e.dataTransfer.setData('text/plain', String(i))}
                                    onDragOver={(e) => e.preventDefault()}
                                    onDrop={(e) => {
                                        e.preventDefault();
                                        reorderGradient(parseInt(e.dataTransfer.getData('text/plain'), 10), i);
                                    }}
                                    className="w-5 h-5 rounded-full border-2 border-white shadow-md cursor-grab active:cursor-grabbing hover:scale-110 transition-transform"
                                    style={{ backgroundColor: c }}
                                    title={t('dragToReorder')}
                                />
                            ))}
                        </div>
                    )}
                    {/* Pipette Button */}
                    <div className="absolute top-2 left-2 z-10" onClick={(e) => e.stopPropagation()}>
                        <button
                            onClick={togglePicking}
                            className={`p-2 rounded-lg shadow-lg backdrop-blur-md border border-white/20 transition-all active:scale-95 ${isPicking ? 'bg-red-500 text-white animate-pulse' : 'bg-white/20 hover:bg-white/30 text-current'}`}
                            title={isPicking ? t('stopCapture') : t('startCapture')}
                            style={{ color: history.length === 0 || isGradientColor ? 'inherit' : textColor }}
                        >
                            {isPicking ? <StopIcon className="w-5 h-5" /> : <EyeDropperIcon className="w-5 h-5" />}
                        </button>
                    </div>

                    {(history.length === 0 && !isPicking) ? (
                        <div className="flex flex-col items-center justify-center pointer-events-none text-gray-400 dark:text-gray-500 mt-6">
                            <span className="text-xs text-center px-4 font-bold">{t('readyToCapture')}</span>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center gap-1 z-10 pointer-events-none px-4 text-center w-full">
                            <div className="font-mono text-xl font-black select-all tracking-wider drop-shadow-sm truncate w-full" style={{ color: textColor }}>
                                {copied === 'main' ? t('copied') : isGradientColor ? `background: ${color};` : color.toUpperCase()}
                            </div>
                            <div className="text-sm font-bold opacity-90 drop-shadow-sm truncate w-full" style={{ color: textColor }}>
                                {copied === 'auto' ? t('copied') : isGradientColor ? t('gradient') : getColorName(color, language)}
                            </div>
                        </div>
                    )}
                </div>

                {/* RIGHT: Image Drop Zone (50%) */}
                <div
                    className={`w-[50%] h-full flex flex-col items-center justify-center border-l border-gray-200 dark:border-neutral-700 transition-colors ${isDraggingImage ? 'bg-blue-50 dark:bg-blue-900/20' : 'bg-gray-50 dark:bg-neutral-800 hover:bg-gray-100 dark:hover:bg-neutral-700'}`}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                >
                    <div className={`w-[90%] h-[80%] flex flex-col items-center justify-center pointer-events-none border-2 border-dashed rounded-lg transition-colors ${isDraggingImage ? 'border-blue-400 text-blue-500' : 'border-gray-300 dark:border-gray-600 text-gray-400'}`}>
                        <span className="text-3xl mb-1">+</span>
                        <span className="text-[10px] text-center px-2 font-bold uppercase tracking-wider">{t('dragImage')}<br/>{t('toExtract')}</span>
                    </div>
                </div>

            </div>

            {/* Color Codes Grid */}
            <div className="p-3 space-y-2 bg-gray-50 dark:bg-neutral-900 border-b border-gray-200 dark:border-neutral-700 flex-shrink-0">
                <div className="grid grid-cols-2 gap-2">
                    {['HEX', 'RGB', 'HSL', 'CMYK'].map(label => (
                        <ColorCard
                            key={label}
                            label={label}
                            value={shownColors.map(c => c[label]).join(label === 'HEX' ? ', ' : ' | ')}
                            isCopied={copied === label}
                            onCopy={copyToClipboard}
                        />
                    ))}
                </div>
            </div>

            {/* History */}
            <div className="flex-1 bg-white dark:bg-neutral-900 overflow-hidden flex flex-col min-h-0 relative">
                <div className="px-4 py-2 flex items-center justify-between bg-gray-50 dark:bg-neutral-800 border-b border-gray-100 dark:border-neutral-700 flex-shrink-0">
                    <span className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider">{t('recentColors')}</span>
                    <div className="flex items-center gap-1 relative">

                        {/* Save Palette Button */}
                        {history.length > 0 && (
                            <button
                                onClick={savePalette}
                                className="p-1.5 bg-white dark:bg-neutral-700 border border-gray-200 dark:border-neutral-600 rounded-full text-gray-500 dark:text-gray-300 hover:text-green-500 hover:border-green-200 transition-colors shadow-sm"
                                title={t('savePalette')}
                            >
                                <Save className="w-3.5 h-3.5" />
                            </button>
                        )}

                        {/* 3 dots menu when colors are selected */}
                        {gradientSelection.length > 0 && (
                            <div className="relative">
                                <button
                                    onClick={() => setShowSelectionMenu(!showSelectionMenu)}
                                    className="p-1.5 bg-blue-100 dark:bg-blue-900/30 border border-blue-200 dark:border-blue-800 rounded-full text-blue-600 dark:text-blue-400 hover:bg-blue-200 dark:hover:bg-blue-800/50 transition-colors shadow-sm"
                                >
                                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-3.5 h-3.5"><path strokeLinecap="round" strokeLinejoin="round" d="M12 6.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 12.75a.75.75 0 110-1.5.75.75 0 010 1.5zM12 18.75a.75.75 0 110-1.5.75.75 0 010 1.5z" /></svg>
                                </button>
                                {showSelectionMenu && (
                                    <div className="absolute top-8 right-0 z-50 bg-white dark:bg-neutral-800 rounded-lg shadow-xl border border-gray-200 dark:border-neutral-700 py-1 w-48 flex flex-col animate-in fade-in zoom-in-95 duration-100">
                                        <button disabled={gradientSelection.length < 2} onClick={() => { createGradient(); setShowSelectionMenu(false); }} className="disabled:opacity-40 px-3 py-2 text-left text-xs text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-neutral-700">
                                            {t('createGradient')}
                                        </button>
                                        <button onClick={handleBulkDelete} className="px-3 py-2 text-left text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20">
                                            {t('deleteSelection')}
                                        </button>
                                        <button onClick={() => { setGradientSelection([]); setShowSelectionMenu(false); }} className="px-3 py-2 text-left text-xs text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-neutral-700">
                                            {t('cancel')}
                                        </button>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Load Palettes Button */}
                        <button
                            onClick={() => setShowSavesMenu(!showSavesMenu)}
                            className={`p-1.5 border rounded-full transition-colors shadow-sm ${showSavesMenu ? 'bg-purple-100 text-purple-600 border-purple-300' : 'bg-white dark:bg-neutral-700 border-gray-200 dark:border-neutral-600 text-gray-500 dark:text-gray-300 hover:text-purple-500 hover:border-purple-200'}`}
                            title={t('savedPalettes')}
                        >
                            <FolderIcon className="w-3.5 h-3.5" />
                        </button>

                        {/* Palettes Menu Dropdown */}
                        {showSavesMenu && (
                            <div className="absolute top-8 right-0 z-50 bg-white dark:bg-neutral-800 rounded-lg shadow-xl border border-gray-200 dark:border-neutral-700 py-1 w-48 flex flex-col animate-in fade-in zoom-in-95 duration-100 max-h-60 overflow-y-auto">
                                {savedPalettes.length === 0 ? (
                                    <div className="px-3 py-2 text-xs text-gray-400 text-center">{t('noSavedPalettes')}</div>
                                ) : (
                                    savedPalettes.map(palette => (
                                        <div key={palette.id} className="flex items-center justify-between px-3 py-2 hover:bg-gray-100 dark:hover:bg-neutral-700 group">
                                            <button
                                                onClick={() => loadPalette(palette)}
                                                className="flex-1 text-left text-xs text-gray-900 dark:text-white truncate"
                                            >
                                                📁 {palette.name}
                                                <span className="text-gray-400 ml-1">({palette.colors.length})</span>
                                            </button>
                                            <button
                                                onClick={(e) => { e.stopPropagation(); deletePalette(palette.id); }}
                                                className="p-1 text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                                            >
                                                <XMarkIcon className="w-3 h-3" />
                                            </button>
                                        </div>
                                    ))
                                )}
                            </div>
                        )}

                        {/* Export Button */}
                        {history.length > 0 && (
                            <button
                                onClick={() => setShowExportMenu(!showExportMenu)}
                                className={`p-1.5 border rounded-full transition-colors shadow-sm ${showExportMenu ? 'bg-blue-100 text-blue-600 border-blue-300' : 'bg-white dark:bg-neutral-700 border-gray-200 dark:border-neutral-600 text-gray-500 dark:text-gray-300 hover:text-blue-500 hover:border-blue-200'}`}
                                title={t('exportPalette')}
                            >
                                <ArrowDownTrayIcon className="w-3.5 h-3.5" />
                            </button>
                        )}

                        {/* Export Menu Dropdown */}
                        {showExportMenu && (
                            <div className="absolute top-8 right-8 z-50 bg-white dark:bg-neutral-800 rounded-lg shadow-xl border border-gray-200 dark:border-neutral-700 py-1 w-32 flex flex-col animate-in fade-in zoom-in-95 duration-100">
                                <button onClick={() => handleExport('css')} className="px-3 py-2 text-left text-xs text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-neutral-700">
                                    CSS (.css)
                                </button>
                                <button onClick={() => handleExport('json')} className="px-3 py-2 text-left text-xs text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-neutral-700">
                                    JSON (.json)
                                </button>
                                <button onClick={() => handleExport('tailwind')} className="px-3 py-2 text-left text-xs text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-neutral-700">
                                    Tailwind (.js)
                                </button>
                                <button onClick={() => handleExport('txt')} className="px-3 py-2 text-left text-xs text-gray-900 dark:text-white hover:bg-gray-100 dark:hover:bg-neutral-700">
                                    {t('text')} (.txt)
                                </button>
                            </div>
                        )}

                        {/* Clear Button */}
                        {history.length > 0 && (
                            <button
                                onClick={clearHistory}
                                className="p-1.5 bg-white dark:bg-neutral-700 border border-gray-200 dark:border-neutral-600 rounded-full text-gray-500 dark:text-gray-300 hover:text-red-500 hover:border-red-200 transition-colors shadow-sm"
                                title={t('clearExceptPinned')}
                            >
                                <ArrowPathIcon className="w-3.5 h-3.5" />
                            </button>
                        )}
                    </div>
                </div>
                <HistoryList 
                    history={history} 
                    onSelect={setColor} 
                    onTogglePin={togglePin} 
                    onDelete={deleteColor} 
                    gradientSelection={gradientSelection}
                    onToggleGradientSelect={toggleGradientSelect}
                    onEditColor={setEditingColor}
                />
            </div>

            {/* Footer */}
            <div className="py-1.5 text-center text-[10px] text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-neutral-800 border-t border-gray-200 dark:border-neutral-700 flex-shrink-0">
                {t('poweredBy')}{' '}
                <a href="https://bweb-studio.bwebstudio.workers.dev/" target="_blank" rel="noreferrer" className="font-bold hover:underline">Bweb Studio</a>
            </div>
        </div>
    );
};

export default ColorWidget;
