import React, { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import '../dashboard/style.css';
import './style.css';

// Tenta pegar a URL da nuvem. Se não tiver (rodando no seu PC local), usa o localhost
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/analisar';

export default function NovoExame() {
    const [idPaciente, setIdPaciente] = useState('');
    const [nomePaciente, setNomePaciente] = useState('');
    const [imagemSelecionada, setImagemSelecionada] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState(null);
    const [medicoNome, setMedicoNome] = useState('Carregando...');
    const inputRef = useRef(null);
    const navegar = useNavigate();

    // Busca o nome do médico assim que a tela abre
    React.useEffect(() => {
        async function buscarMedico() {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                setMedicoNome(user.user_metadata?.nome || user.email);
            }
        }
        buscarMedico();
    }, []);

    async function handleLogout() {
        await supabase.auth.signOut();
        navegar('/login');
    }

    function selecionarImagem(arquivo) {
        setImagemSelecionada(arquivo);
        setPreviewUrl(URL.createObjectURL(arquivo));
        setErro(null);
    }

    function aoSelecionarArquivo(e) {
        if (e.target.files[0]) selecionarImagem(e.target.files[0]);
    }

    function aoSoltarArquivo(e) {
        e.preventDefault();
        if (e.dataTransfer.files[0]) selecionarImagem(e.dataTransfer.files[0]);
    }

    async function enviarImagem() {
        if (!imagemSelecionada) {
            setErro('Selecione uma imagem antes de enviar.');
            return;
        }
        setCarregando(true);
        setErro(null);

        const formData = new FormData();
        formData.append('arquivo', imagemSelecionada);

        try {
            // 1. Envia para o FastAPI Python (IA)
            const resposta = await fetch(API_URL, { method: 'POST', body: formData });
            if (!resposta.ok) {
                const erroData = await resposta.json();
                setErro(erroData.detail || 'Erro ao processar a imagem.');
                setCarregando(false);
                return;
            }
            const dados = await resposta.json();

            // 2. Faz o upload da imagem para o Supabase Storage (Bucket 'exames-imagens')
            const fileName = `${Date.now()}_${imagemSelecionada.name}`;
            const { data: uploadData, error: uploadError } = await supabase.storage
                .from('exames-imagens')
                .upload(fileName, imagemSelecionada);
            
            if (uploadError) {
                console.error("Erro no upload:", uploadError);
                throw new Error("Não foi possível salvar a imagem na nuvem.");
            }

            const { data: publicUrlData } = supabase.storage.from('exames-imagens').getPublicUrl(fileName);
            const imagem_url = publicUrlData.publicUrl;

            // 3. Pega o usuário logado (Médico)
            const { data: { user } } = await supabase.auth.getUser();

            // 4. Salva o registro completo na tabela 'exames' no Banco de Dados
            const { error: dbError } = await supabase
                .from('exames')
                .insert([
                    {
                        medico_id: user?.id || null,
                        nome_paciente_temp: nomePaciente,
                        codigo_exame_temp: idPaciente,
                        resultado_ia: dados.resultado,
                        subtipo_ia: dados.subtipo,
                        confianca_resultado: dados.confianca,
                        confianca_subtipo: dados.confianca_subtipo,
                        imagem_url: imagem_url
                    }
                ]);

            if (dbError) {
                console.error("Erro no BD:", dbError);
                throw new Error("Erro no Banco: " + dbError.message);
            }

            navegar('/resultado', {
                state: {
                    resultado: dados,
                    previewUrl: previewUrl,
                    idPaciente: idPaciente,
                    nomePaciente: nomePaciente,
                    dataExame: new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' })
                }
            });
        } catch (e) {
            setErro(e.message || 'Erro ao conectar com a API ou Banco de Dados.');
        } finally {
            setCarregando(false);
        }
    }

    return (
        <div className="tela-dashboard">
            <aside className="barra-lateral">
                <Link to="/dashboard" className="marca-lateral" style={{ textDecoration: 'none' }}>
                    <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" />
                    <span className="titulo-lateral">Pneumo<span className="destaque-claro">IA</span></span>
                </Link>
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
                    <div className="area-usuario-header">
                        <span className="usuario-logado">Dr(a). {medicoNome}</span>
                        <button onClick={handleLogout} className="btn-logout-header" title="Encerrar sessão">
                            Sair
                        </button>
                    </div>
                </header>

                <section className="cartao-formulario">
                    <div className="coluna-paciente">
                        <h2 className="titulo-coluna">Dados paciente</h2>
                        <label className="rotulo-campo">Nome do paciente</label>
                        <input
                            type="text"
                            className="campo-id-paciente"
                            placeholder="Digite o nome do paciente"
                            value={nomePaciente}
                            onChange={function (e) { setNomePaciente(e.target.value); }}
                            style={{ marginBottom: '12px' }}
                        />
                        <label className="rotulo-campo">ID do exame</label>
                        <input
                            type="text"
                            className="campo-id-paciente"
                            placeholder="Ex: RX-39282"
                            value={idPaciente}
                            onChange={function (e) { setIdPaciente(e.target.value); }}
                        />
                        {erro && (
                            <p style={{ marginTop: '16px', color: '#dc2626', fontSize: '13px' }}>{erro}</p>
                        )}
                    </div>

                    <div className="coluna-imagem">
                        <h2 className="titulo-coluna">Imagem raio-X</h2>
                        <p className="formatos-suportados">Formatos suportados: PNG, JPG, JPEG</p>
                        <div
                            className="area-upload"
                            onClick={function () { inputRef.current.click(); }}
                            onDragOver={function (e) { e.preventDefault(); }}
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
                            <button className="botao-upload" onClick={enviarImagem} disabled={carregando}>
                                {carregando ? 'Analisando...' : 'Analisar'}
                            </button>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}