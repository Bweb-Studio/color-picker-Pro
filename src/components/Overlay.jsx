import React, { useEffect, useRef, useState } from 'react';
import { rgbToHex } from '../utils/colorUtils';

const ZOOM = 3;
const LENS_RADIUS = 64;

const Overlay = () => {
    const canvasRef = useRef(null);
    const [imageSrc, setImageSrc] = useState(null);
    const [mousePos, setMousePos] = useState(null);

    useEffect(() => {
        if (!window.electronAPI) return;
        const removeShow = window.electronAPI.onShowOverlay(setImageSrc);
        const removeHide = window.electronAPI.onHideOverlay(() => {
            setImageSrc(null);
            setMousePos(null);
        });
        return () => { removeShow(); removeHide(); };
    }, []);

    // Le canvas garde la résolution physique de l'écran : aucun pixel n'est mélangé avec ses voisins
    useEffect(() => {
        if (!imageSrc) return;
        const img = new Image();
        img.onload = () => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            canvas.width = img.naturalWidth;
            canvas.height = img.naturalHeight;
            canvas.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0);
            canvas.dataset.ready = 'true';
        };
        img.src = imageSrc;
        return () => { img.onload = null; };
    }, [imageSrc]);

    const readColor = (e) => {
        const canvas = canvasRef.current;
        if (!canvas?.dataset.ready || !window.electronAPI) return null;
        const x = Math.min(canvas.width - 1, Math.floor((e.clientX + 0.5) * canvas.width / window.innerWidth));
        const y = Math.min(canvas.height - 1, Math.floor((e.clientY + 0.5) * canvas.height / window.innerHeight));
        const [r, g, b] = canvas.getContext('2d', { willReadFrequently: true }).getImageData(x, y, 1, 1).data;
        return rgbToHex(r, g, b);
    };

    const handleMouseMove = (e) => {
        setMousePos({ x: e.clientX, y: e.clientY });
        const hex = readColor(e);
        if (hex) window.electronAPI.sendHoverColor(hex);
    };

    // La capture reste ouverte après un clic, pour enchaîner plusieurs couleurs
    const handleMouseDown = (e) => {
        if (e.button !== 0) return;
        const hex = readColor(e);
        if (hex) window.electronAPI.colorPicked(hex);
    };

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.code === 'Escape' || e.code === 'Space') {
                e.preventDefault();
                window.electronAPI?.stopPicking();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    if (!imageSrc) return <div className="fixed inset-0 bg-transparent" />;

    return (
        <div
            className="fixed inset-0 overflow-hidden"
            style={{ backgroundColor: 'rgba(255, 255, 255, 0.01)', cursor: 'none' }}
            onMouseMove={handleMouseMove}
            onMouseDown={handleMouseDown}
            onMouseLeave={() => setMousePos(null)}
        >
            <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none opacity-0" />

            {/* Loupe */}
            {mousePos && (
                <div
                    data-testid="lens"
                    className="absolute w-32 h-32 rounded-full border-2 border-white shadow-xl overflow-hidden pointer-events-none z-50"
                    style={{
                        left: mousePos.x,
                        top: mousePos.y,
                        transform: 'translate(-50%, -50%)',
                        backgroundImage: `url(${imageSrc})`,
                        backgroundRepeat: 'no-repeat',
                        backgroundPosition: `${LENS_RADIUS - mousePos.x * ZOOM}px ${LENS_RADIUS - mousePos.y * ZOOM}px`,
                        backgroundSize: `${window.innerWidth * ZOOM}px ${window.innerHeight * ZOOM}px`,
                    }}
                >
                    <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-1.5 h-1.5 bg-red-500 rounded-full ring-1 ring-white" />
                    </div>
                </div>
            )}
        </div>
    );
};

export default Overlay;
