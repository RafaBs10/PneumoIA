import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import './radiografia-zoom.css';

export default function RadiografiaZoom({ src }) {
    const [zoom, setZoom] = useState(100);
    const [largura, setLargura] = useState(0);
    const [tentativa, setTentativa] = useState(0);
    const [imagem, setImagem] = useState({ estado: 'carregando', fonte: src });
    const viewport = useRef(null);
    const foto = useRef(null);
    const arraste = useRef(null);
    const centro = useRef({ x: 0.5, y: 0.5 });
    const pronta = imagem.fonte === src && imagem.estado === 'pronta';
    const erro = imagem.fonte === src && imagem.estado === 'erro';
    const escala = pronta ? Math.min(largura / imagem.largura, 400 / imagem.altura) : 1;
    const imagemLargura = pronta ? Math.max(1, Math.round(imagem.largura * escala * zoom / 100)) : 1;
    const imagemAltura = pronta ? Math.max(1, Math.round(imagem.altura * escala * zoom / 100)) : 1;

    const carregada = useCallback(() => {
        const elemento = foto.current;
        if (!elemento?.naturalWidth) return;
        setImagem({ estado: 'pronta', fonte: src, largura: elemento.naturalWidth, altura: elemento.naturalHeight });
    }, [src]);

    useEffect(() => {
        const atualizar = () => setLargura(viewport.current.clientWidth);
        atualizar();
        const observer = new ResizeObserver(atualizar);
        observer.observe(viewport.current);
        return () => observer.disconnect();
    }, []);

    useEffect(() => {
        if (foto.current?.complete && foto.current.naturalWidth) carregada();
        const timer = setTimeout(() => {
            if (!foto.current?.naturalWidth) setImagem({ estado: 'erro', fonte: src });
        }, 20000);
        return () => clearTimeout(timer);
    }, [src, tentativa, carregada]);

    function alterarZoom(valor) {
        if (!pronta) return;
        const elemento = viewport.current;
        centro.current = { x: (elemento.scrollLeft + elemento.clientWidth / 2) / elemento.scrollWidth,
            y: (elemento.scrollTop + elemento.clientHeight / 2) / elemento.scrollHeight };
        setZoom(Math.min(400, Math.max(100, valor)));
    }

    useLayoutEffect(() => {
        if (!pronta) return;
        const elemento = viewport.current;
        elemento.scrollLeft = centro.current.x * elemento.scrollWidth - elemento.clientWidth / 2;
        elemento.scrollTop = centro.current.y * elemento.scrollHeight - elemento.clientHeight / 2;
    }, [zoom, imagemLargura, imagemAltura, pronta]);

    function iniciarArraste(evento) {
        if (evento.pointerType !== 'mouse' || zoom === 100 || evento.button !== 0 || !pronta) return;
        arraste.current = { x: evento.clientX, y: evento.clientY, esquerda: viewport.current.scrollLeft, topo: viewport.current.scrollTop };
        evento.currentTarget.setPointerCapture(evento.pointerId);
    }

    function mover(evento) {
        if (!arraste.current) return;
        viewport.current.scrollLeft = arraste.current.esquerda + arraste.current.x - evento.clientX;
        viewport.current.scrollTop = arraste.current.topo + arraste.current.y - evento.clientY;
    }

    return <div className="radiografia-zoom">
        <div className="controles-zoom" aria-label="Controles da radiografia">
            <button type="button" onClick={() => alterarZoom(zoom - 25)} disabled={!pronta || zoom === 100} aria-label="Diminuir zoom">−</button>
            <input type="range" min="100" max="400" step="25" value={zoom} disabled={!pronta}
                onChange={evento => alterarZoom(Number(evento.target.value))} aria-label="Ampliação da radiografia" />
            <button type="button" onClick={() => alterarZoom(zoom + 25)} disabled={!pronta || zoom === 400} aria-label="Aumentar zoom">+</button>
            <output aria-live="polite">{zoom}%</output>
            <button type="button" disabled={!pronta} onClick={() => { centro.current = { x: 0.5, y: 0.5 }; setZoom(100); viewport.current.scrollTo(0, 0); }}>Restaurar zoom</button>
        </div>
        <div className="viewport-radiografia" ref={viewport} tabIndex={0} role="region" aria-busy={!pronta && !erro}
            aria-label="Radiografia ampliável. Use as barras de rolagem ou arraste a imagem ampliada."
            onPointerDown={iniciarArraste} onPointerMove={mover} onPointerUp={() => { arraste.current = null; }} onPointerCancel={() => { arraste.current = null; }} onLostPointerCapture={() => { arraste.current = null; }}>
            <div className="canvas-radiografia" style={{ width: Math.max(largura, imagemLargura), height: Math.max(400, imagemAltura) }}>
                <img key={`${src}:${tentativa}`} ref={foto} src={src} alt="Raio-X analisado" draggable={false} hidden={!pronta}
                    width={imagemLargura} height={imagemAltura} onLoad={carregada} onError={() => setImagem({ estado: 'erro', fonte: src })} />
                {!pronta && <div className="estado-radiografia">
                    <p role={erro ? 'alert' : 'status'}>{erro ? 'Não foi possível carregar a radiografia.' : 'Carregando radiografia…'}</p>
                    {erro && <button type="button" onClick={() => {
                        setImagem({ estado: 'carregando', fonte: src }); centro.current = { x: 0.5, y: 0.5 }; setZoom(100); setTentativa(valor => valor + 1);
                    }}>Tentar carregar novamente</button>}
                </div>}
            </div>
        </div>
        <p className="ajuda-zoom">Amplie e arraste para visualizar os detalhes. O PDF usa a imagem original.</p>
    </div>;
}
