import React, { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { guardarResultado, lerNovoExame, salvarNovoExame, limparRascunhoNovo } from '../../lib/rascunhos';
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
    const [usuarioId, setUsuarioId] = useState('');
    const [restaurando, setRestaurando] = useState(true);
    const [mensagemRascunho, setMensagemRascunho] = useState('');
    const [etapa, setEtapa] = useState('');
    const pendente = useRef({});
    const dadosFormulario = useRef({ nomePaciente: '', idPaciente: '' });
    const ocupado = useRef(false);
    const ativo = useRef(true);
    const requisicao = useRef(null);
    const cancelamentoSolicitado = useRef(false);
    const etapaAtual = useRef('');
    const inputRef = useRef(null);
    const navegar = useNavigate();

    // Busca o nome do médico assim que a tela abre
    React.useEffect(() => {
        ativo.current = true;
        async function buscarMedico() {
            try {
                const { data: { user } } = await supabase.auth.getUser();
                if (!ativo.current) return;
                if (!user) { navegar('/login'); return; }
                setUsuarioId(user.id);
                setMedicoNome(user.user_metadata?.nome || user.email);
                const rascunho = await lerNovoExame(user.id);
                if (!ativo.current || !rascunho) return;
                if (rascunho.pendente?.salvo && rascunho.pendente?.resultadoSalvo) {
                    const dados = rascunho.pendente.resultadoSalvo;
                    try { await guardarResultado(user.id, dados); } catch { /* O resultado ainda pode ser aberto nesta navegação. */ }
                    navegar(`/resultado?exame=${encodeURIComponent(dados.chaveExame)}`, { state: dados, replace: true });
                    return;
                }
                dadosFormulario.current = { nomePaciente: rascunho.nomePaciente || '', idPaciente: rascunho.idPaciente || '' };
                setNomePaciente(dadosFormulario.current.nomePaciente);
                setIdPaciente(dadosFormulario.current.idPaciente);
                pendente.current = rascunho.pendente || {};
                if (rascunho.arquivo) setImagemSelecionada(rascunho.arquivo);
                setMensagemRascunho('Formulário recuperado neste navegador. Você pode continuar de onde parou.');
            } catch {
                if (ativo.current) setMensagemRascunho('Não foi possível recuperar o rascunho neste navegador.');
            } finally {
                if (ativo.current) setRestaurando(false);
            }
        }
        buscarMedico();
        return () => { ativo.current = false; requisicao.current?.abort(); };
    }, [navegar]);

    React.useEffect(() => {
        if (!imagemSelecionada) { setPreviewUrl(null); return; }
        const url = URL.createObjectURL(imagemSelecionada);
        setPreviewUrl(url);
        return () => URL.revokeObjectURL(url);
    }, [imagemSelecionada]);

    async function preservar(arquivo) {
        if (!usuarioId) return;
        try {
            await salvarNovoExame(usuarioId, { ...dadosFormulario.current, pendente: pendente.current }, arquivo);
        } catch (falha) { if (ativo.current) setMensagemRascunho(falha.message); }
    }

    function alterarPaciente(campo, valor) {
        dadosFormulario.current = { ...dadosFormulario.current, [campo]: valor };
        if (campo === 'nomePaciente') setNomePaciente(valor); else setIdPaciente(valor);
        preservar();
    }

    async function handleLogout() {
        try { await limparRascunhoNovo(usuarioId); } catch { /* Encerrar a sessão continua disponível. */ }
        await supabase.auth.signOut();
        navegar('/login');
    }

    function selecionarImagem(arquivo) {
        if (ocupado.current || restaurando) return;
        if (!['image/png', 'image/jpeg'].includes(arquivo.type)) {
            setErro('Selecione uma imagem PNG, JPG ou JPEG.');
            return;
        }
        if (!arquivo.size || arquivo.size > 25 * 1024 * 1024) {
            setErro('A imagem deve ter tamanho entre 1 byte e 25 MB.');
            return;
        }
        pendente.current = { operacaoId: crypto.randomUUID() };
        setImagemSelecionada(arquivo);
        setErro(null);
        mudarEtapa('');
        preservar(arquivo);
    }

    function aoSelecionarArquivo(e) {
        if (e.target.files[0]) selecionarImagem(e.target.files[0]);
    }

    function aoSoltarArquivo(e) {
        e.preventDefault();
        if (e.dataTransfer.files[0]) selecionarImagem(e.dataTransfer.files[0]);
    }

    function mudarEtapa(valor) {
        etapaAtual.current = valor;
        setEtapa(valor);
    }

    function cancelarAnalise() {
        if (!ocupado.current || !['envio', 'analise'].includes(etapaAtual.current)) return;
        cancelamentoSolicitado.current = true;
        requisicao.current?.abort();
        setErro(null);
        setMensagemRascunho('Análise cancelada. O formulário e a imagem foram mantidos.');
        mudarEtapa('');
    }

    async function enviarImagem() {
        if (ocupado.current || restaurando) return;
        if (!imagemSelecionada) {
            setErro('Selecione uma imagem antes de enviar.');
            return;
        }
        if (!usuarioId) { setErro('Entre novamente para analisar o exame.'); return; }
        ocupado.current = true;
        cancelamentoSolicitado.current = false;
        setCarregando(true);
        setErro(null);
        try {
            if (!pendente.current.operacaoId) pendente.current.operacaoId = crypto.randomUUID();
            if (!pendente.current.dados) {
                mudarEtapa('envio');
                const formData = new FormData();
                formData.append('arquivo', imagemSelecionada);
                pendente.current.dados = await new Promise((resolve, reject) => {
                    const xhr = new XMLHttpRequest();
                    requisicao.current = xhr;
                    xhr.open('POST', API_URL);
                    xhr.responseType = 'json';
                    xhr.timeout = 180000;
                    xhr.upload.onload = () => { if (ativo.current && !cancelamentoSolicitado.current) mudarEtapa('analise'); };
                    xhr.onload = () => {
                        if (xhr.status >= 200 && xhr.status < 300 && ['NORMAL', 'PNEUMONIA'].includes(xhr.response?.resultado)) {
                            resolve(xhr.response);
                        } else reject(new Error(xhr.response?.detail || 'Não foi possível analisar a imagem. Tente novamente.'));
                    };
                    xhr.onerror = () => reject(new Error('Não foi possível conectar ao serviço de análise. Seus dados foram mantidos; tente novamente.'));
                    xhr.ontimeout = () => reject(new Error('A análise demorou demais. Seus dados foram mantidos; tente novamente.'));
                    xhr.onabort = () => reject(new Error('Análise interrompida. O formulário foi preservado.'));
                    xhr.send(formData);
                });
                await preservar();
            }
            if (!ativo.current || cancelamentoSolicitado.current) return;
            const dados = pendente.current.dados;
            if (!pendente.current.imagemUrl) {
                mudarEtapa('imagem');
                if (!pendente.current.fileName) {
                    const nomeSeguro = imagemSelecionada.name.replace(/[^a-zA-Z0-9._-]/g, '_');
                    pendente.current.fileName = `${pendente.current.operacaoId}_${nomeSeguro}`;
                    await preservar();
                }
                const { error: uploadError } = await supabase.storage.from('exames-imagens')
                    .upload(pendente.current.fileName, imagemSelecionada);
                if (uploadError && String(uploadError.statusCode) !== '409') {
                    throw new Error('Não foi possível salvar a imagem. Tente novamente; a análise já concluída será reaproveitada.');
                }
                const { data: publicUrlData } = supabase.storage.from('exames-imagens').getPublicUrl(pendente.current.fileName);
                pendente.current.imagemUrl = publicUrlData.publicUrl;
                await preservar();
            }
            if (!ativo.current) return;
            mudarEtapa('registro');
            // Mantém os campos e a estrutura já usados pelo Supabase, sem alterar o banco.
            const { error: dbError } = await supabase
                .from('exames')
                .insert([
                    {
                        medico_id: usuarioId,
                        nome_paciente_temp: nomePaciente,
                        codigo_exame_temp: idPaciente,
                        resultado_ia: dados.resultado,
                        subtipo_ia: dados.subtipo,
                        confianca_resultado: dados.confianca,
                        confianca_subtipo: dados.confianca_subtipo,
                        imagem_url: pendente.current.imagemUrl
                    }
                ]);

            if (dbError) {
                throw new Error('Não foi possível salvar o exame. Os dados, a imagem e a análise foram mantidos para uma nova tentativa.');
            }
            const resultadoSalvo = {
                    chaveExame: pendente.current.operacaoId,
                    resultado: dados,
                    previewUrl: pendente.current.imagemUrl,
                    idPaciente: idPaciente,
                    nomePaciente: nomePaciente,
                    dataExame: new Date().toLocaleString('pt-BR'),
            };
            pendente.current.salvo = true;
            pendente.current.resultadoSalvo = resultadoSalvo;
            await preservar();
            try {
                await guardarResultado(usuarioId, resultadoSalvo);
                await limparRascunhoNovo(usuarioId);
            } catch { /* O exame está salvo; falha local não deve repetir o envio ao banco. */ }
            if (ativo.current) navegar(`/resultado?exame=${encodeURIComponent(resultadoSalvo.chaveExame)}`, { state: resultadoSalvo });
        } catch (e) {
            if (ativo.current && !cancelamentoSolicitado.current) setErro(e.message || 'Não foi possível concluir o exame. Tente novamente.');
        } finally {
            ocupado.current = false;
            requisicao.current = null;
            if (ativo.current) setCarregando(false);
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
                            onChange={(e) => alterarPaciente('nomePaciente', e.target.value)}
                            disabled={carregando || restaurando}
                            style={{ marginBottom: '12px' }}
                        />
                        <label className="rotulo-campo">ID do exame</label>
                        <input
                            type="text"
                            className="campo-id-paciente"
                            placeholder="Ex: RX-39282"
                            value={idPaciente}
                            onChange={(e) => alterarPaciente('idPaciente', e.target.value)}
                            disabled={carregando || restaurando}
                        />
                        {erro && (
                            <p role="alert" style={{ marginTop: '16px', color: '#dc2626', fontSize: '13px' }}>{erro}</p>
                        )}
                        <p className="mensagem-rascunho" role="status">{restaurando ? 'Recuperando formulário...' : mensagemRascunho}</p>
                    </div>

                    <div className="coluna-imagem">
                        <h2 className="titulo-coluna">Imagem raio-X</h2>
                        <p className="formatos-suportados">Formatos suportados: PNG, JPG, JPEG. Limite: 25 MB.</p>
                        {imagemSelecionada && <p className="mensagem-rascunho">
                            {imagemSelecionada.name} — {(imagemSelecionada.size / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} MB
                        </p>}
                        {imagemSelecionada?.size > 5 * 1024 * 1024 && <p className="aviso-imagem-grande" role="note">
                            Imagem grande: o envio pode demorar mais. O arquivo será enviado sem reduzir a qualidade.
                        </p>}
                        <div
                            className="area-upload"
                            onClick={function () { if (!carregando && !restaurando) inputRef.current.click(); }}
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
                            disabled={carregando || restaurando}
                        />
                        {etapa && <ol className="etapas-exame" aria-label="Etapas do processamento">
                            {[['envio', 'Enviando imagem'], ['analise', 'Analisando imagem'], ['imagem', 'Salvando imagem'], ['registro', 'Salvando exame']]
                                .map(([codigo, titulo]) => <li key={codigo} aria-current={etapa === codigo ? 'step' : undefined}>
                                    {titulo}{etapa === codigo ? (carregando ? '...' : ' - interrompido') : ''}
                                </li>)}
                        </ol>}
                        {carregando && <p role="status" aria-live="polite" className="mensagem-rascunho">
                            {{ envio: 'Enviando imagem...', analise: 'Analisando imagem...', imagem: 'Salvando imagem...', registro: 'Salvando exame...' }[etapa]}
                        </p>}
                        <div className="acoes-formulario">
                            <button className="botao-upload" onClick={enviarImagem} disabled={carregando || restaurando} aria-busy={carregando}>
                                {carregando ? 'Processando...' : erro ? 'Tentar novamente' : 'Analisar'}
                            </button>
                            {carregando && <button className="botao-cancelar-analise" type="button" onClick={cancelarAnalise}
                                disabled={!['envio', 'analise'].includes(etapa)}
                                title={['envio', 'analise'].includes(etapa) ? 'Interromper envio ou espera pela análise' : 'O salvamento já está em andamento'}>
                                Cancelar análise
                            </button>}
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}
