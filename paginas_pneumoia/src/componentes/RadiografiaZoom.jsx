import { useLayoutEffect, useRef, useState } from 'react';
import './radiografia-zoom.css';

export default function RadiografiaZoom({ src }) {
    const [zoom, setZoom] = useState(100);
    const viewport = useRef(null);
    const arraste = useRef(null);
    const centro = useRef(null);

    function alterarZoom(valor) {
        const elemento = viewport.current;
        centro.current = { x: (elemento.scrollLeft + elemento.clientWidth / 2) / elemento.scrollWidth,
            y: (elemento.scrollTop + elemento.clientHeight / 2) / elemento.scrollHeight };
        setZoom(Math.min(400, Math.max(100, valor)));
    }

    useLayoutEffect(() => {
        if (!centro.current) return;
        const elemento = viewport.current;
        elemento.scrollLeft = centro.current.x * elemento.scrollWidth - elemento.clientWidth / 2;
        elemento.scrollTop = centro.current.y * elemento.scrollHeight - elemento.clientHeight / 2;
    }, [zoom]);

    function iniciarArraste(evento) {
        if (evento.pointerType !== 'mouse' || zoom === 100 || evento.button !== 0) return;
        arraste.current = { x: evento.clientX, y: evento.clientY,
            esquerda: viewport.current.scrollLeft, topo: viewport.current.scrollTop };
        evento.currentTarget.setPointerCapture(evento.pointerId);
    }

    function mover(evento) {
        if (!arraste.current) return;
        viewport.current.scrollLeft = arraste.current.esquerda + arraste.current.x - evento.clientX;
        viewport.current.scrollTop = arraste.current.topo + arraste.current.y - evento.clientY;
    }

    return (
        <div className="radiografia-zoom">
            <div className="controles-zoom" aria-label="Controles da radiografia">
                <button type="button" onClick={() => alterarZoom(zoom - 25)}
                    disabled={zoom === 100} aria-label="Diminuir zoom">−</button>
                <input type="range" min="100" max="400" step="25" value={zoom}
                    onChange={(evento) => alterarZoom(Number(evento.target.value))} aria-label="Ampliação da radiografia" />
                <button type="button" onClick={() => alterarZoom(zoom + 25)}
                    disabled={zoom === 400} aria-label="Aumentar zoom">+</button>
                <output aria-live="polite">{zoom}%</output>
                <button type="button" onClick={() => {
                    centro.current = { x: 0.5, y: 0.5 };
                    setZoom(100);
                    viewport.current.scrollTo(0, 0);
                }}>Restaurar zoom</button>
            </div>
            <div className="viewport-radiografia" ref={viewport} tabIndex={0}
                aria-label="Radiografia ampliável. Use as barras de rolagem ou arraste a imagem ampliada."
                onPointerDown={iniciarArraste} onPointerMove={mover}
                onPointerUp={() => { arraste.current = null; }} onPointerCancel={() => { arraste.current = null; }}>
                <div className="canvas-radiografia" style={{ width: `${zoom}%`, height: `${zoom * 4}px` }}>
                    <img src={src} alt="Raio-X analisado" draggable={false} />
                </div>
            </div>
            <p className="ajuda-zoom">Amplie e arraste para visualizar os detalhes. O PDF usa a imagem original.</p>
        </div>
    );
}
