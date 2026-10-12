import { useLayoutEffect, useRef, useState } from 'react';
import './radiografia-zoom.css';

// Componente para visualização de imagem com zoom e funcionalidade de arrastar
export default function RadiografiaZoom({ src }) {
    const [nivelZoom, setNivelZoom] = useState(100);
    const elementoViewportRef = useRef(null);
    const estadoArrasteRef = useRef(null);
    const pontoCentralRef = useRef(null);

    // Ajusta o nível de zoom respeitando os limites mínimo (100%) e máximo (400%)
    function alterarZoom(novoValor) {
        const elemento = elementoViewportRef.current;
        if (!elemento) return;

        pontoCentralRef.current = {
            x: (elemento.scrollLeft + elemento.clientWidth / 2) / elemento.scrollWidth,
            y: (elemento.scrollTop + elemento.clientHeight / 2) / elemento.scrollHeight
        };

        let zoomFinal = novoValor;
        if (zoomFinal < 100) {
            zoomFinal = 100;
        } else if (zoomFinal > 400) {
            zoomFinal = 400;
        }

        setNivelZoom(zoomFinal);
    }

    useLayoutEffect(function () {
        if (!pontoCentralRef.current) return;
        const elemento = elementoViewportRef.current;
        if (!elemento) return;

        elemento.scrollLeft = pontoCentralRef.current.x * elemento.scrollWidth - elemento.clientWidth / 2;
        elemento.scrollTop = pontoCentralRef.current.y * elemento.scrollHeight - elemento.clientHeight / 2;
    }, [nivelZoom]);

    // Inicia o arrasto da imagem ampliada com o mouse
    function iniciarArraste(evento) {
        if (evento.pointerType !== 'mouse') return;
        if (nivelZoom === 100) return;
        if (evento.button !== 0) return; // Apenas botão esquerdo do mouse

        estadoArrasteRef.current = {
            posicaoInicialX: evento.clientX,
            posicaoInicialY: evento.clientY,
            scrollInicialEsquerda: elementoViewportRef.current.scrollLeft,
            scrollInicialTopo: elementoViewportRef.current.scrollTop
        };

        evento.currentTarget.setPointerCapture(evento.pointerId);
    }

    // Move a imagem proporcionalmente ao movimento do mouse
    function moverImagem(evento) {
        if (!estadoArrasteRef.current) return;

        const deslocamentoX = evento.clientX - estadoArrasteRef.current.posicaoInicialX;
        const deslocamentoY = evento.clientY - estadoArrasteRef.current.posicaoInicialY;

        elementoViewportRef.current.scrollLeft = estadoArrasteRef.current.scrollInicialEsquerda - deslocamentoX;
        elementoViewportRef.current.scrollTop = estadoArrasteRef.current.scrollInicialTopo - deslocamentoY;
    }

    function finalizarArraste() {
        estadoArrasteRef.current = null;
    }

    function restaurarZoomOriginal() {
        pontoCentralRef.current = { x: 0.5, y: 0.5 };
        setNivelZoom(100);
        if (elementoViewportRef.current) {
            elementoViewportRef.current.scrollTo(0, 0);
        }
    }

    return (
        <div className="radiografia-zoom">
            <div className="controles-zoom" aria-label="Controles da radiografia">
                <button
                    type="button"
                    onClick={function () { alterarZoom(nivelZoom - 25); }}
                    disabled={nivelZoom === 100}
                    aria-label="Diminuir zoom"
                >
                    −
                </button>

                <input
                    type="range"
                    min="100"
                    max="400"
                    step="25"
                    value={nivelZoom}
                    onChange={function (evento) { alterarZoom(Number(evento.target.value)); }}
                    aria-label="Ampliação da radiografia"
                />

                <button
                    type="button"
                    onClick={function () { alterarZoom(nivelZoom + 25); }}
                    disabled={nivelZoom === 400}
                    aria-label="Aumentar zoom"
                >
                    +
                </button>

                <output aria-live="polite">{nivelZoom}%</output>

                <button type="button" onClick={restaurarZoomOriginal}>
                    Restaurar zoom
                </button>
            </div>

            <div
                className="viewport-radiografia"
                ref={elementoViewportRef}
                tabIndex={0}
                aria-label="Radiografia ampliável. Use as barras de rolagem ou arraste a imagem ampliada."
                onPointerDown={iniciarArraste}
                onPointerMove={moverImagem}
                onPointerUp={finalizarArraste}
                onPointerCancel={finalizarArraste}
            >
                <div className="canvas-radiografia" style={{ width: `${nivelZoom}%`, height: `${nivelZoom * 4}px` }}>
                    <img src={src} alt="Raio-X analisado" draggable={false} />
                </div>
            </div>

            <p className="ajuda-zoom">Amplie e arraste para visualizar os detalhes. O PDF usa a imagem original.</p>
        </div>
    );
}
