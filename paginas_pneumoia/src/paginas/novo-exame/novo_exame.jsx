import BarraLateral from '../../componentes/BarraLateral';
import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import {
    guardarResultado,
    lerNovoExame,
    salvarNovoExame,
    limparRascunhoNovo,
    lerPreferenciasLocais
} from '../../lib/rascunhos';
import { removerPacienteAtendido } from '../../lib/agendamentos';
import logoPneumoIA from '../../assets/PneumoIA.png';
import '../dashboard/style.css';
import './style.css';

// URL do backend de IA. Se rodando localmente, conecta ao servidor FastAPI na porta 8000
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/analisar';

export default function NovoExame() {
    const localizacao = useLocation();
    const pacienteAtendido = localizacao.state?.paciente;

    const [idPaciente, setIdPaciente] = useState(pacienteAtendido ? (pacienteAtendido.prontuario || pacienteAtendido.id || '') : '');
    const [nomePaciente, setNomePaciente] = useState(pacienteAtendido ? (pacienteAtendido.nome || '') : '');
    const [sintomasPaciente, setSintomasPaciente] = useState(pacienteAtendido ? (pacienteAtendido.sintomas || '') : '');
    const [imagemSelecionada, setImagemSelecionada] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [carregando, setCarregando] = useState(false);
    const [erro, setErro] = useState(null);
    const [medicoNome, setMedicoNome] = useState('Carregando...');
    const [prefixoProfissional, setPrefixoProfissional] = useState('Dr(a).');
    const [usuarioId, setUsuarioId] = useState('');
    const [restaurando, setRestaurando] = useState(true);
    const [mensagemRascunho, setMensagemRascunho] = useState('');
    const [etapa, setEtapa] = useState('');

    const pendenteRef = useRef({});
    const dadosFormularioRef = useRef({
        nomePaciente: pacienteAtendido ? (pacienteAtendido.nome || '') : '',
        idPaciente: pacienteAtendido ? (pacienteAtendido.prontuario || pacienteAtendido.id || '') : '',
        sintomasPaciente: pacienteAtendido?.sintomas || '',
        agendamentoId: pacienteAtendido?.id || null
    });
    const ocupadoRef = useRef(false);
    const componenteAtivoRef = useRef(true);
    const requisicaoRef = useRef(null);
    const cancelamentoSolicitadoRef = useRef(false);
    const etapaAtualRef = useRef('');
    const inputArquivoRef = useRef(null);
    const navegar = useNavigate();

    // Carrega os dados do médico e restaura rascunho salvo ao carregar a página
    useEffect(function () {
        componenteAtivoRef.current = true;

        async function buscarMedicoERascunho() {
            try {
                const { data: respostaAuth } = await supabase.auth.getUser();
                if (!componenteAtivoRef.current) return;

                const usuarioLogado = respostaAuth?.user;
                if (!usuarioLogado) {
                    navegar('/login');
                    return;
                }

                setUsuarioId(usuarioLogado.id);

                const preferenciasMedico = lerPreferenciasLocais(usuarioLogado.id, 'medico') || {};

                let nomeIdentificado = usuarioLogado.email;
                if (preferenciasMedico.medicoNome) {
                    nomeIdentificado = preferenciasMedico.medicoNome;
                } else if (usuarioLogado.user_metadata && usuarioLogado.user_metadata.nome) {
                    nomeIdentificado = usuarioLogado.user_metadata.nome;
                }
                setMedicoNome(nomeIdentificado);

                let cargoSalvo = '';
                if (preferenciasMedico.cargo) {
                    cargoSalvo = preferenciasMedico.cargo;
                } else if (usuarioLogado.user_metadata && usuarioLogado.user_metadata.cargo) {
                    cargoSalvo = usuarioLogado.user_metadata.cargo;
                }

                let prefixoCalculado = 'Dr(a).';
                if (cargoSalvo === 'Enfermeiro(a)') {
                    prefixoCalculado = 'Enf(a).';
                } else if (cargoSalvo === 'Técnico(a) em Enfermagem / Radiologia') {
                    prefixoCalculado = 'Téc.';
                } else if (cargoSalvo === 'Estudante / Residente') {
                    prefixoCalculado = 'Acad.';
                }
                setPrefixoProfissional(prefixoCalculado);

                const rascunhoSalvo = await lerNovoExame(usuarioLogado.id);
                if (!componenteAtivoRef.current) return;

                // Um rascunho do mesmo atendimento tem prioridade sobre os dados originais.
                if (pacienteAtendido && rascunhoSalvo?.agendamentoId !== pacienteAtendido.id) {
                    const nomePreenchido = pacienteAtendido.nome || '';
                    const idPreenchido = pacienteAtendido.prontuario || pacienteAtendido.id || '';
                    const sintomasPreenchidos = pacienteAtendido.sintomas || '';

                    dadosFormularioRef.current = {
                        nomePaciente: nomePreenchido,
                        idPaciente: idPreenchido,
                        sintomasPaciente: sintomasPreenchidos,
                        agendamentoId: pacienteAtendido.id
                    };
                    setNomePaciente(nomePreenchido);
                    setIdPaciente(idPreenchido);
                    setSintomasPaciente(sintomasPreenchidos);
                    pendenteRef.current = {};
                    setImagemSelecionada(null);
                    await salvarNovoExame(usuarioLogado.id, dadosFormularioRef.current, null);
                    setMensagemRascunho('Paciente carregado da fila de agendamentos com horário marcado.');
                    setRestaurando(false);
                    return;
                }

                if (!componenteAtivoRef.current || !rascunhoSalvo) return;

                if (rascunhoSalvo.pendente && rascunhoSalvo.pendente.salvo && rascunhoSalvo.pendente.resultadoSalvo) {
                    const dadosParaAbrir = rascunhoSalvo.pendente.resultadoSalvo;
                    try {
                        await guardarResultado(usuarioLogado.id, dadosParaAbrir);
                    } catch {
                        // Navegação continua mesmo se falhar cache secundário
                    }
                    navegar(`/resultado?exame=${encodeURIComponent(dadosParaAbrir.chaveExame)}`, {
                        state: dadosParaAbrir,
                        replace: true
                    });
                    return;
                }

                dadosFormularioRef.current = {
                    nomePaciente: rascunhoSalvo.nomePaciente || '',
                    idPaciente: rascunhoSalvo.idPaciente || '',
                    sintomasPaciente: rascunhoSalvo.sintomasPaciente || '',
                    agendamentoId: rascunhoSalvo.agendamentoId || null
                };
                setNomePaciente(dadosFormularioRef.current.nomePaciente);
                setIdPaciente(dadosFormularioRef.current.idPaciente);
                setSintomasPaciente(dadosFormularioRef.current.sintomasPaciente);

                if (rascunhoSalvo.pendente) {
                    pendenteRef.current = rascunhoSalvo.pendente;
                } else {
                    pendenteRef.current = {};
                }

                if (rascunhoSalvo.arquivo) {
                    setImagemSelecionada(rascunhoSalvo.arquivo);
                }

                setMensagemRascunho('Formulário recuperado neste navegador. Você pode continuar de onde parou.');
            } catch {
                if (componenteAtivoRef.current) {
                    setMensagemRascunho('Não foi possível recuperar o rascunho neste navegador.');
                }
            } finally {
                if (componenteAtivoRef.current) {
                    setRestaurando(false);
                }
            }
        }

        buscarMedicoERascunho();

        return function () {
            componenteAtivoRef.current = false;
            if (requisicaoRef.current) {
                requisicaoRef.current.abort();
            }
        };
    }, [navegar, pacienteAtendido]);

    // Gera preview da imagem selecionada
    useEffect(function () {
        if (!imagemSelecionada) {
            setPreviewUrl(null);
            return;
        }

        const urlTemporaria = URL.createObjectURL(imagemSelecionada);
        setPreviewUrl(urlTemporaria);

        return function () {
            URL.revokeObjectURL(urlTemporaria);
        };
    }, [imagemSelecionada]);

    // Salva o estado atual do formulário no IndexedDB/LocalStorage
    async function preservarRascunhoLocal(arquivo) {
        if (!usuarioId) return;
        try {
            await salvarNovoExame(
                usuarioId,
                { ...dadosFormularioRef.current, pendente: pendenteRef.current },
                arquivo
            );
        } catch (erroPreservacao) {
            if (componenteAtivoRef.current) {
                setMensagemRascunho(erroPreservacao.message);
            }
        }
    }

    // Atualiza nome ou ID do paciente no estado e no rascunho
    function atualizarDadosDoPaciente(campo, valor) {
        dadosFormularioRef.current = { ...dadosFormularioRef.current, [campo]: valor };

        if (campo === 'nomePaciente') {
            setNomePaciente(valor);
        } else if (campo === 'sintomasPaciente') {
            setSintomasPaciente(valor);
        } else {
            setIdPaciente(valor);
        }

        preservarRascunhoLocal();
    }

    // Encerra a sessão do usuário
    async function fazerLogout() {
        try {
            await limparRascunhoNovo(usuarioId);
        } catch {
            // Continua o logout mesmo se houver erro ao limpar rascunho local
        }
        await supabase.auth.signOut();
        navegar('/login');
    }

    // Valida e define a imagem selecionada pelo usuário
    function processarArquivoSelecionado(arquivo) {
        if (ocupadoRef.current || restaurando) return;

        const tiposPermitidos = ['image/png', 'image/jpeg'];
        if (!tiposPermitidos.includes(arquivo.type)) {
            setErro('Selecione uma imagem válida nos formatos PNG, JPG ou JPEG.');
            return;
        }

        const tamanhoMaximoBytes = 25 * 1024 * 1024; // 25 MB
        if (!arquivo.size || arquivo.size > tamanhoMaximoBytes) {
            setErro('A imagem deve ter tamanho entre 1 byte e 25 MB.');
            return;
        }

        pendenteRef.current = { operacaoId: crypto.randomUUID() };
        setImagemSelecionada(arquivo);
        setErro(null);
        mudarEtapa('');
        preservarRascunhoLocal(arquivo);
    }

    function quandoSelecionarArquivo(evento) {
        const arquivos = evento.target.files;
        if (arquivos && arquivos[0]) {
            processarArquivoSelecionado(arquivos[0]);
        }
    }

    function quandoSoltarArquivo(evento) {
        evento.preventDefault();
        const arquivos = evento.dataTransfer.files;
        if (arquivos && arquivos[0]) {
            processarArquivoSelecionado(arquivos[0]);
        }
    }

    function mudarEtapa(novaEtapa) {
        etapaAtualRef.current = novaEtapa;
        setEtapa(novaEtapa);
    }

    function cancelarAnalise() {
        if (!ocupadoRef.current) return;
        if (etapaAtualRef.current !== 'envio' && etapaAtualRef.current !== 'analise') return;

        cancelamentoSolicitadoRef.current = true;
        if (requisicaoRef.current) {
            requisicaoRef.current.abort();
        }
        setErro(null);
        setMensagemRascunho('Análise cancelada. O formulário e a imagem foram mantidos.');
        mudarEtapa('');
    }

    // Envia a imagem para a API de IA e cadastra o resultado no Supabase
    async function enviarImagemParaAnalise() {
        if (ocupadoRef.current || restaurando) return;

        if (!imagemSelecionada) {
            setErro('Selecione uma imagem de raio-X antes de prosseguir.');
            return;
        }

        if (!usuarioId) {
            setErro('Sua sessão expirou. Entre novamente no sistema.');
            return;
        }

        ocupadoRef.current = true;
        cancelamentoSolicitadoRef.current = false;
        setCarregando(true);
        setErro(null);

        try {
            if (!pendenteRef.current.operacaoId) {
                pendenteRef.current.operacaoId = crypto.randomUUID();
            }

            // Etapa 1: Enviar para API FastAPI de Inteligência Artificial
            if (!pendenteRef.current.dados) {
                mudarEtapa('envio');

                const dadosFormularioEnvio = new FormData();
                dadosFormularioEnvio.append('arquivo', imagemSelecionada);

                pendenteRef.current.dados = await new Promise(function (resolver, rejeitar) {
                    const requisicaoHttp = new XMLHttpRequest();
                    requisicaoRef.current = requisicaoHttp;
                    requisicaoHttp.open('POST', API_URL);
                    requisicaoHttp.responseType = 'json';
                    requisicaoHttp.timeout = 180000;

                    requisicaoHttp.upload.onload = function () {
                        if (componenteAtivoRef.current && !cancelamentoSolicitadoRef.current) {
                            mudarEtapa('analise');
                        }
                    };

                    requisicaoHttp.onload = function () {
                        const resposta = requisicaoHttp.response;
                        const statusOk = requisicaoHttp.status >= 200 && requisicaoHttp.status < 300;
                        const resultadoValido = resposta && ['NORMAL', 'PNEUMONIA'].includes(resposta.resultado);

                        if (statusOk && resultadoValido) {
                            resolver(resposta);
                        } else {
                            let mensagemDetalhe = 'Não foi possível analisar a imagem. Tente novamente.';
                            if (resposta && resposta.detail) {
                                mensagemDetalhe = resposta.detail;
                            }
                            rejeitar(new Error(mensagemDetalhe));
                        }
                    };

                    requisicaoHttp.onerror = function () {
                        rejeitar(new Error('Não foi possível conectar ao serviço de análise. Seus dados foram mantidos; tente novamente.'));
                    };

                    requisicaoHttp.ontimeout = function () {
                        rejeitar(new Error('A análise demorou demais. Seus dados foram mantidos; tente novamente.'));
                    };

                    requisicaoHttp.onabort = function () {
                        rejeitar(new Error('Análise interrompida. O formulário foi preservado.'));
                    };

                    requisicaoHttp.send(dadosFormularioEnvio);
                });

                await preservarRascunhoLocal();
            }

            if (!componenteAtivoRef.current || cancelamentoSolicitadoRef.current) return;

            const resultadoDaIA = pendenteRef.current.dados;

            // Etapa 2: Salvar a imagem no Supabase Storage
            if (!pendenteRef.current.imagemUrl) {
                mudarEtapa('imagem');

                if (!pendenteRef.current.fileName) {
                    const nomeSeguro = imagemSelecionada.name.replace(/[^a-zA-Z0-9._-]/g, '_');
                    pendenteRef.current.fileName = `${pendenteRef.current.operacaoId}_${nomeSeguro}`;
                    await preservarRascunhoLocal();
                }

                const { error: erroUpload } = await supabase.storage
                    .from('exames-imagens')
                    .upload(pendenteRef.current.fileName, imagemSelecionada);

                if (erroUpload && String(erroUpload.statusCode) !== '409') {
                    throw new Error('Não foi possível salvar a imagem. Tente novamente; a análise já concluída será reaproveitada.');
                }

                const { data: dadosUrlPublica } = supabase.storage
                    .from('exames-imagens')
                    .getPublicUrl(pendenteRef.current.fileName);

                pendenteRef.current.imagemUrl = dadosUrlPublica.publicUrl;
                await preservarRascunhoLocal();
            }

            if (!componenteAtivoRef.current) return;

            // Etapa 3: Gravar o registro do exame no banco de dados
            mudarEtapa('registro');

            const { error: erroBanco } = await supabase
                .from('exames')
                .insert([
                    {
                        medico_id: usuarioId,
                        nome_paciente_temp: nomePaciente,
                        codigo_exame_temp: idPaciente,
                        resultado_ia: resultadoDaIA.resultado,
                        subtipo_ia: resultadoDaIA.subtipo,
                        confianca_resultado: resultadoDaIA.confianca,
                        confianca_subtipo: resultadoDaIA.confianca_subtipo,
                        imagem_url: pendenteRef.current.imagemUrl
                    }
                ]);

            if (erroBanco) {
                throw new Error('Não foi possível salvar o exame no banco. Tente novamente.');
            }

            let avisoFila = '';
            // O exame salvo continua disponível mesmo se o armazenamento local falhar.
            if (dadosFormularioRef.current.agendamentoId) {
                try {
                    removerPacienteAtendido(usuarioId, dadosFormularioRef.current.agendamentoId);
                } catch {
                    avisoFila = 'O exame foi salvo, mas não foi possível atualizar a fila neste navegador. Confira o atendimento no dashboard.';
                }
            }

            const dadosExameConcluido = {
                chaveExame: pendenteRef.current.operacaoId,
                resultado: resultadoDaIA,
                previewUrl: pendenteRef.current.imagemUrl,
                idPaciente: idPaciente,
                nomePaciente: nomePaciente,
                sintomas: sintomasPaciente,
                avisoFila,
                dataExame: new Date().toLocaleString('pt-BR'),
            };

            pendenteRef.current.salvo = true;
            pendenteRef.current.resultadoSalvo = dadosExameConcluido;
            await preservarRascunhoLocal();

            try {
                await guardarResultado(usuarioId, dadosExameConcluido);
                await limparRascunhoNovo(usuarioId);
            } catch {
                // Sucesso principal já garantido no banco
            }

            if (componenteAtivoRef.current) {
                navegar(`/resultado?exame=${encodeURIComponent(dadosExameConcluido.chaveExame)}`, {
                    state: dadosExameConcluido
                });
            }
        } catch (erroCapturado) {
            if (componenteAtivoRef.current && !cancelamentoSolicitadoRef.current) {
                if (erroCapturado.message) {
                    setErro(erroCapturado.message);
                } else {
                    setErro('Não foi possível concluir o exame. Tente novamente.');
                }
            }
        } finally {
            ocupadoRef.current = false;
            requisicaoRef.current = null;
            if (componenteAtivoRef.current) {
                setCarregando(false);
            }
        }
    }

    // Texto explícito do botão principal
    let textoBotaoPrincipal = 'Analisar';
    if (carregando) {
        textoBotaoPrincipal = 'Processando...';
    } else if (erro) {
        textoBotaoPrincipal = 'Tentar novamente';
    }

    // Texto descritivo da etapa em andamento
    let textoDaEtapaAtual = '';
    if (etapa === 'envio') {
        textoDaEtapaAtual = 'Enviando imagem...';
    } else if (etapa === 'analise') {
        textoDaEtapaAtual = 'Analisando imagem com IA...';
    } else if (etapa === 'imagem') {
        textoDaEtapaAtual = 'Salvando imagem no servidor...';
    } else if (etapa === 'registro') {
        textoDaEtapaAtual = 'Salvando exame no banco de dados...';
    }

    const listaEtapas = [
        { codigo: 'envio', titulo: 'Enviando imagem' },
        { codigo: 'analise', titulo: 'Analisando imagem' },
        { codigo: 'imagem', titulo: 'Salvando imagem' },
        { codigo: 'registro', titulo: 'Salvando exame' }
    ];

    return (
        <div className="tela-dashboard">
            <BarraLateral />

            <main className="conteudo-principal">
                <header className="cabecalho-novoexame">
                    <h1 className="titulo-pagina">
                        <span className="icone-pulmao">
                            <img src={logoPneumoIA} alt="Logo PneumoIA" className="logo-img-lateral" />
                        </span>
                        Novo Exame
                    </h1>
                    <div className="area-usuario-header">
                        <span className="usuario-logado">{prefixoProfissional} {medicoNome}</span>
                        <button onClick={fazerLogout} className="btn-logout-header" title="Encerrar sessão">
                            Sair
                        </button>
                    </div>
                </header>

                <form className="cartao-formulario" onSubmit={evento => { evento.preventDefault(); enviarImagemParaAnalise(); }}>
                    <div className="coluna-paciente">
                        <h2 className="titulo-coluna">Dados do paciente</h2>

                        {pacienteAtendido && (
                            <div className="banner-paciente-agendado">
                                <span className="icone-banner">👤</span>
                                <div className="texto-banner">
                                    <strong>Atendimento: {pacienteAtendido.nome}</strong>
                                    <span>Agendado para {pacienteAtendido.data || 'hoje'} às {pacienteAtendido.horario}</span>
                                </div>
                            </div>
                        )}

                        <label className="rotulo-campo" htmlFor="exame-paciente">Nome do paciente</label>
                        <input
                            type="text"
                            className="campo-id-paciente"
                            id="exame-paciente" autoComplete="off" placeholder="Digite o nome do paciente"
                            value={nomePaciente}
                            onChange={function (evento) { atualizarDadosDoPaciente('nomePaciente', evento.target.value); }}
                            disabled={carregando || restaurando}
                            style={{ marginBottom: '12px' }}
                        />

                        <label className="rotulo-campo" htmlFor="exame-codigo">ID do exame / Prontuário</label>
                        <input
                            type="text"
                            className="campo-id-paciente"
                            id="exame-codigo" placeholder="Digite o ID ou prontuário"
                            value={idPaciente}
                            onChange={function (evento) { atualizarDadosDoPaciente('idPaciente', evento.target.value); }}
                            disabled={carregando || restaurando}
                            style={{ marginBottom: '12px' }}
                        />

                        <label className="rotulo-campo" htmlFor="exame-sintomas">Sintomas clínicos / Queixa</label>
                        <textarea
                            id="exame-sintomas"
                            className="campo-sintomas-paciente"
                            placeholder="Descreva os sintomas relatados pelo paciente"
                            rows="3"
                            value={sintomasPaciente}
                            onChange={function (evento) { atualizarDadosDoPaciente('sintomasPaciente', evento.target.value); }}
                            disabled={carregando || restaurando}
                            style={{ marginBottom: '12px' }}
                        />

                        {erro && (
                            <p role="alert" style={{ marginTop: '16px', color: '#dc2626', fontSize: '13px' }}>
                                {erro}
                            </p>
                        )}

                        <p className="mensagem-rascunho" role="status">
                            {restaurando ? 'Recuperando formulário...' : mensagemRascunho}
                        </p>
                    </div>

                    <div className="coluna-imagem">
                        <h2 className="titulo-coluna">Imagem raio-X</h2>
                        <p className="formatos-suportados">Formatos suportados: PNG, JPG, JPEG. Limite: 25 MB.</p>

                        {imagemSelecionada && (
                            <p className="mensagem-rascunho">
                                {imagemSelecionada.name} — {(imagemSelecionada.size / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} MB
                            </p>
                        )}

                        {imagemSelecionada && imagemSelecionada.size > 5 * 1024 * 1024 && (
                            <p className="aviso-imagem-grande" role="note">
                                Imagem grande: o envio pode demorar mais. O arquivo será enviado sem reduzir a qualidade.
                            </p>
                        )}

                        <button
                            type="button" disabled={carregando || restaurando}
                            aria-label={previewUrl ? 'Trocar radiografia' : 'Selecionar radiografia'}
                            className="area-upload"
                            onClick={function () {
                                if (!carregando && !restaurando && inputArquivoRef.current) {
                                    inputArquivoRef.current.click();
                                }
                            }}
                            onDragOver={function (evento) { evento.preventDefault(); }}
                            onDrop={quandoSoltarArquivo}
                            style={{ cursor: 'pointer' }}
                        >
                            {previewUrl ? (
                                <img src={previewUrl} alt="Radiografia selecionada" style={{ maxHeight: '200px', borderRadius: '6px' }} />
                            ) : (
                                <>
                                    <span className="icone-upload">
                                        <img src={logoPneumoIA} alt="Logo PneumoIA" className="logo-img-lateral" />
                                    </span>
                                    <p className="texto-upload-titulo">Selecionar radiografia</p>
                                    <p className="texto-upload-sub">Arraste e solte a imagem aqui<br />ou clique para selecionar</p>
                                </>
                            )}
                        </button>

                        <input
                            aria-label="Arquivo da radiografia"
                            ref={inputArquivoRef}
                            type="file"
                            accept=".png,.jpg,.jpeg"
                            style={{ display: 'none' }}
                            onChange={quandoSelecionarArquivo}
                            disabled={carregando || restaurando}
                        />

                        {etapa && (
                            <ol className="etapas-exame" aria-label="Etapas do processamento">
                                {listaEtapas.map(function (item) {
                                    let sufixoEtapa = '';
                                    if (etapa === item.codigo) {
                                        if (carregando) {
                                            sufixoEtapa = '...';
                                        } else {
                                            sufixoEtapa = ' - interrompido';
                                        }
                                    }

                                    return (
                                        <li key={item.codigo} aria-current={etapa === item.codigo ? 'step' : undefined}>
                                            {item.titulo}{sufixoEtapa}
                                        </li>
                                    );
                                })}
                            </ol>
                        )}

                        {carregando && (
                            <p role="status" aria-live="polite" className="mensagem-rascunho">
                                {textoDaEtapaAtual}
                            </p>
                        )}

                        <p className="aviso-lgpd-exame">
                            Dados e imagem tratados exclusivamente para tutela da saúde (LGPD — Lei nº 13.709/2018, Art. 11).
                        </p>

                        <div className="acoes-formulario">
                            <button
                                className="botao-upload"
                                type="submit"
                                disabled={carregando || restaurando}
                                aria-busy={carregando}
                            >
                                {textoBotaoPrincipal}
                            </button>

                            {carregando && (
                                <button
                                    className="botao-cancelar-analise"
                                    type="button"
                                    onClick={cancelarAnalise}
                                    disabled={!['envio', 'analise'].includes(etapa)}
                                    title={['envio', 'analise'].includes(etapa) ? 'Interromper envio ou espera pela análise' : 'O salvamento já está em andamento'}
                                >
                                    Cancelar análise
                                </button>
                            )}
                        </div>
                    </div>
                </form>
            </main>
        </div>
    );
}
