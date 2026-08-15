import React, { useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import './style.css';

const API_URL = 'http://localhost:8000/analisar';

export default function NovoExame() {
    const [idPaciente, setIdPaciente] = useState('');
    const [imagemSelecionada, setImagemSelecionada] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [resultado, setResultado] = useState(null);
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState(null);
    const inputRef = useRef(null);

    function selecionarImagem(arquivo) {
        setImagemSelecionada(arquivo);
        setPreviewUrl(URL.createObjectURL(arquivo));
        setResultado(null);
        setErro(null);
    }

    function aoSelecionarArquivo(e) {
        if (e.target.files[0]) {
            selecionarImagem(e.target.files[0]);
        }
    }

    function aoSoltarArquivo(e) {
        e.preventDefault();
        if (e.dataTransfer.files[0]) {
            selecionarImagem(e.dataTransfer.files[0]);
        }
    }

    async function enviarImagem() {
        if (!imagemSelecionada) {
            setErro('Selecione uma imagem antes de enviar.');
            return;
        }
        setCarregando(true);
        setErro(null);
        setResultado(null);

        const formData = new FormData();
        formData.append('arquivo', imagemSelecionada);

        try {
            const resposta = await fetch(API_URL, {
                method: 'POST',
                body: formData,
            });
            const dados = await resposta.json();
            setResultado(dados);
        } catch (e) {
            setErro('Erro ao conectar com a API. Verifique se o backend está rodando.');
        } finally {
            setCarregando(false);
        }
    }

    function corResultado() {
        if (!resultado) return '';
        return resultado.resultado === 'NORMAL' ? '#16a34a' : '#dc2626';
    }

    return (
        <div className="tela-dashboard">
            <aside className="barra-lateral">
                <div className="marca-lateral">
                    <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" />
                    <span className="titulo-lateral">Pneumo<span className="destaque-azul">IA</span></span>
                </div>
                <nav className="menu-lateral">
                    <Link to="/dashboard" className="item-menu">
                        <span className="icone-menu">▦</span>
                        Dashboard
                    </Link>
                    <Link to="/novo-exame" className="item-menu item-menu-ativo">
                        <span className="icone-menu">+</span>
                        Novo Exame
                    </Link>
                    <Link to="/historico" className="item-menu">
                        <span className="icone-menu">⏱</span>
                        Histórico
                    </Link>
                </nav>
            </aside>

            <main className="conteudo-principal">
                <header className="cabecalho-novoexame">
                    <h1 className="titulo-pagina">
                        <span className="icone-pulmao">
                            <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" />
                        </span>
                        Novo Exame
                    </h1>
                    <span className="usuario-logado">Dr. Pessoa aleatória</span>
                </header>

                <section className="cartao-formulario">
                    <div className="coluna-paciente">
                        <h2 className="titulo-coluna">Dados paciente</h2>
                        <label className="rotulo-campo">ID paciente</label>
                        <input
                            type="text"
                            className="campo-id-paciente"
                            placeholder="Digite o ID do paciente"
                            value={idPaciente}
                            onChange={function(e) { setIdPaciente(e.target.value); }}
                        />

                        {resultado && (
                            <div style={{ marginTop: '24px', padding: '16px', borderRadius: '8px', background: '#f8faff', border: '1px solid #e2e8f0' }}>
                                <p style={{ fontWeight: 700, fontSize: '16px', color: corResultado(), marginBottom: '8px' }}>
                                    Resultado: {resultado.resultado}
                                </p>
                                <p style={{ fontSize: '13px', color: '#374151' }}>
                                    Confiança: {resultado.confianca}%
                                </p>
                                {resultado.subtipo && (
                                    <>
                                        <p style={{ fontSize: '13px', color: '#374151', marginTop: '8px' }}>
                                            Subtipo: {resultado.subtipo}
                                        </p>
                                        <p style={{ fontSize: '13px', color: '#374151' }}>
                                            Confiança subtipo: {resultado.confianca_subtipo}%
                                        </p>
                                    </>
                                )}
                            </div>
                        )}

                        {erro && (
                            <p style={{ marginTop: '16px', color: '#dc2626', fontSize: '13px' }}>{erro}</p>
                        )}
                    </div>

                    <div className="coluna-imagem">
                        <h2 className="titulo-coluna">Imagem raio-X</h2>
                        <p className="formatos-suportados">Formatos suportados: PNG, JPG, JPEG</p>

                        <div
                            className="area-upload"
                            onClick={function() { inputRef.current.click(); }}
                            onDragOver={function(e) { e.preventDefault(); }}
                            onDrop={aoSoltarArquivo}
                            style={{ cursor: 'pointer' }}
                        >
                            {previewUrl ? (
                                <img src={previewUrl} alt="Preview" style={{ maxHeight: '200px', borderRadius: '6px' }} />
                            ) : (
                                <>
                                    <span className="icone-upload">
                                        <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" />
                                    </span>
                                    <p className="texto-upload-titulo">Upload</p>
                                    <p className="texto-upload-sub">Arraste e solte a imagem aqui<br />ou clique para selecionar</p>
                                </>
                            )}
                        </div>

                        <input
                            ref={inputRef}
                            type="file"
                            accept=".png,.jpg,.jpeg"
                            style={{ display: 'none' }}
                            onChange={aoSelecionarArquivo}
                        />

                        <div className="acoes-formulario">
                            <button
                                className="botao-upload"
                                onClick={enviarImagem}
                                disabled={carregando}
                            >
                                {carregando ? 'Analisando...' : 'Analisar'}
                            </button>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}