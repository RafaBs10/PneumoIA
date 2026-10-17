import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import {
    guardarResultado,
    restaurarResultado,
    lerRelatorioLocal,
    salvarRelatorioLocal,
    lerPreferenciasLocais,
    salvarPreferenciasLocais
} from '../../lib/rascunhos';
import { dadosResultado } from '../../lib/exames';
import RadiografiaZoom from '../../componentes/RadiografiaZoom';
import logoPneumoIA from '../../assets/PneumoIA.png';
import ApoioDecisaoClinica from '../../componentes/ApoioDecisaoClinica';
import '../dashboard/style.css';
import './style.css';

export default function Resultado() {
    const { state: estadoDaRota } = useLocation();
    const [parametros] = useSearchParams();
    const chaveNaUrl = parametros.get('exame');
    const [dadosDoExame, setDadosDoExame] = useState(null);
    const [restaurando, setRestaurando] = useState(true);
    const [erroRestauracao, setErroRestauracao] = useState('');
    const [usuarioId, setUsuarioId] = useState('');
    const [statusObservacoes, setStatusObservacoes] = useState('');
    const camposRelatorioRef = useRef({});
    const navegar = useNavigate();
    const [medicoNome, setMedicoNome] = useState('Carregando...');
    const [prefixoProfissional, setPrefixoProfissional] = useState('Dr(a).');
    const [cargoRelatorio, setCargoRelatorio] = useState('');
    const [setorRelatorio, setSetorRelatorio] = useState('');
    const [medicoRelatorio, setMedicoRelatorio] = useState('');
    const [crmRelatorio, setCrmRelatorio] = useState('');
    const [instituicaoRelatorio, setInstituicaoRelatorio] = useState('');
    const [observacoesRelatorio, setObservacoesRelatorio] = useState('');
    const [gerandoPdf, setGerandoPdf] = useState(false);
    const [erroPdf, setErroPdf] = useState('');
    const [statusPdf, setStatusPdf] = useState('');

    useEffect(function () {
        let componenteAtivo = true;

        async function carregarUsuarioEResultado() {
            setRestaurando(true);
            setErroRestauracao('');

            try {
                const { data: respostaAuth } = await supabase.auth.getUser();
                if (!componenteAtivo) return;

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
                setCargoRelatorio(cargoSalvo);
                setSetorRelatorio(preferenciasMedico.setor || '');

                let dadosRecuperados;

                if (estadoDaRota && estadoDaRota.resultado && (!chaveNaUrl || estadoDaRota.chaveExame === chaveNaUrl)) {
                    let chaveFinal = estadoDaRota.chaveExame;
                    if (!chaveFinal) {
                        chaveFinal = String(estadoDaRota.registroId || crypto.randomUUID());
                    }
                    dadosRecuperados = { ...estadoDaRota, chaveExame: chaveFinal };
                    try {
                        dadosRecuperados = await guardarResultado(usuarioLogado.id, dadosRecuperados);
                    } catch {
                        setErroRestauracao('Não foi possível preservar este exame ao atualizar a página.');
                    }
                } else {
                    dadosRecuperados = await restaurarResultado(usuarioLogado.id, chaveNaUrl);
                }

                if (!componenteAtivo) return;

                // Se não encontrou no cache local do navegador, tenta carregar diretamente do Supabase
                if ((!dadosRecuperados || !dadosRecuperados.resultado) && chaveNaUrl) {
                    try {
                        let consulta = supabase
                            .from('exames')
                            .select('*')
                            .eq('medico_id', usuarioLogado.id);

                        if (/^\d+$/.test(chaveNaUrl)) {
                            consulta = consulta.eq('id', Number(chaveNaUrl));
                        } else {
                            consulta = consulta.eq('id', chaveNaUrl);
                        }

                        const { data: exameDoBanco } = await consulta.maybeSingle();

                        if (exameDoBanco) {
                            dadosRecuperados = dadosResultado(exameDoBanco);
                            try {
                                await guardarResultado(usuarioLogado.id, dadosRecuperados);
                            } catch {
                                // cache local opcional
                            }
                        }
                    } catch {
                        // segue para mensagem de erro caso falhe a consulta
                    }
                }

                if (!componenteAtivo) return;

                if (!dadosRecuperados || !dadosRecuperados.resultado) {
                    setDadosDoExame(null);
                    setErroRestauracao('Este exame não está salvo neste navegador. Abra-o novamente pelo Histórico.');
                    return;
                }

                setDadosDoExame(dadosRecuperados);

                // Carrega dados salvos anteriormente para o laudo
                const chaveBuscaRelatorio = dadosRecuperados.chaveRelatorio || dadosRecuperados.previewUrl || dadosRecuperados.chaveExame;
                const dadosSalvos = lerRelatorioLocal(usuarioLogado.id, chaveBuscaRelatorio);

                let nomeInicialMedico = '';
                if (dadosSalvos && dadosSalvos.medicoNome) {
                    nomeInicialMedico = dadosSalvos.medicoNome;
                } else if (preferenciasMedico.medicoNome) {
                    nomeInicialMedico = preferenciasMedico.medicoNome;
                } else if (usuarioLogado.user_metadata && usuarioLogado.user_metadata.nome) {
                    nomeInicialMedico = usuarioLogado.user_metadata.nome;
                }

                let crmInicial = '';
                if (dadosSalvos && dadosSalvos.crm) {
                    crmInicial = dadosSalvos.crm;
                } else if (preferenciasMedico.crm) {
                    crmInicial = preferenciasMedico.crm;
                }

                let instituicaoInicial = '';
                if (dadosSalvos && dadosSalvos.instituicao) {
                    instituicaoInicial = dadosSalvos.instituicao;
                } else if (preferenciasMedico.instituicao) {
                    instituicaoInicial = preferenciasMedico.instituicao;
                }

                let observacoesIniciais = '';
                if (dadosSalvos && dadosSalvos.observacoes) {
                    observacoesIniciais = dadosSalvos.observacoes;
                } else if (preferenciasMedico.observacaoPadrao) {
                    observacoesIniciais = preferenciasMedico.observacaoPadrao;
                }

                const camposCarregados = {
                    medicoNome: nomeInicialMedico,
                    crm: crmInicial,
                    instituicao: instituicaoInicial,
                    observacoes: observacoesIniciais
                };

                camposRelatorioRef.current = camposCarregados;
                setMedicoRelatorio(camposCarregados.medicoNome);
                setCrmRelatorio(camposCarregados.crm);
                setInstituicaoRelatorio(camposCarregados.instituicao);
                setObservacoesRelatorio(camposCarregados.observacoes);

                if (dadosSalvos) {
                    setStatusObservacoes('Dados do relatório preservados neste navegador.');
                }

                if (!chaveNaUrl && dadosRecuperados.chaveExame) {
                    navegar(`/resultado?exame=${encodeURIComponent(dadosRecuperados.chaveExame)}`, { replace: true });
                }
            } catch {
                if (componenteAtivo) {
                    setErroRestauracao('Não foi possível recuperar o exame. Tente novamente ou abra o Histórico.');
                }
            } finally {
                if (componenteAtivo) {
                    setRestaurando(false);
                }
            }
        }

        carregarUsuarioEResultado();

        return function () {
            componenteAtivo = false;
        };
    }, [estadoDaRota, chaveNaUrl, navegar]);

    // Atualiza um campo de texto do relatório e salva no armazenamento local
    function atualizarCampoDoRelatorio(nomeDoCampo, novoValor) {
        const camposAtualizados = { ...camposRelatorioRef.current, [nomeDoCampo]: novoValor };
        camposRelatorioRef.current = camposAtualizados;

        if (nomeDoCampo === 'medicoNome') {
            setMedicoRelatorio(novoValor);
        } else if (nomeDoCampo === 'crm') {
            setCrmRelatorio(novoValor);
        } else if (nomeDoCampo === 'instituicao') {
            setInstituicaoRelatorio(novoValor);
        } else if (nomeDoCampo === 'observacoes') {
            setObservacoesRelatorio(novoValor);
        }

        try {
            if (dadosDoExame) {
                const identificadorRelatorio = dadosDoExame.chaveRelatorio || dadosDoExame.previewUrl || dadosDoExame.chaveExame;
                if (identificadorRelatorio) {
                    salvarRelatorioLocal(usuarioId, identificadorRelatorio, camposAtualizados);
                }
            }

            if (nomeDoCampo !== 'observacoes') {
                const preferenciasAtuais = lerPreferenciasLocais(usuarioId, 'medico') || {};
                salvarPreferenciasLocais(usuarioId, 'medico', {
                    ...preferenciasAtuais,
                    medicoNome: camposAtualizados.medicoNome,
                    crm: camposAtualizados.crm,
                    instituicao: camposAtualizados.instituicao
                });
            }
            setStatusObservacoes('Dados do relatório preservados neste navegador.');
        } catch (erroGravacao) {
            setStatusObservacoes(erroGravacao.message);
        }
    }

    // Encerra a sessão do usuário
    async function fazerLogout() {
        await supabase.auth.signOut();
        navegar('/login');
    }

    // Tela de carregamento ou quando o resultado não foi encontrado
    if (restaurando || !dadosDoExame || !dadosDoExame.resultado) {
        let tituloTelaCarregamento = 'Resultado indisponível neste navegador.';
        let textoStatusCarregamento = erroRestauracao;

        if (restaurando) {
            tituloTelaCarregamento = 'Carregando resultado...';
            textoStatusCarregamento = 'Recuperando os dados do exame.';
        }

        return (
            <div className="tela-dashboard pagina-resultado">
                <aside className="barra-lateral">
                    <Link to="/dashboard" className="marca-lateral" style={{ textDecoration: 'none' }}>
                        <img src={logoPneumoIA} alt="Logo PneumoIA" className="logo-img-lateral" />
                        <span className="titulo-lateral">Pneumo<span className="destaque-claro">IA</span></span>
                    </Link>
                    <nav className="menu-lateral">
                        <Link to="/dashboard" className="item-menu">
                            <span className="icone-menu">▦</span> Dashboard
                        </Link>
                        <Link to="/novo-exame" className="item-menu">
                            <span className="icone-menu">+</span> Novo Exame
                        </Link>
                        <Link to="/historico" className="item-menu">
                            <span className="icone-menu">⏱</span> Histórico
                        </Link>
                        <Link to="/perfil" className="item-menu">
                            <span className="icone-menu">👤</span> Meu Perfil
                        </Link>
                    </nav>
                </aside>
                <main className="conteudo-principal" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                    <h2>{tituloTelaCarregamento}</h2>
                    <p style={{ color: '#6b7280', margin: '12px 0 24px' }} role="status">
                        {textoStatusCarregamento}
                    </p>
                    <div style={{ display: 'flex', gap: '12px' }}>
                        <button className="botao-novo-exame" onClick={function () { navegar('/novo-exame'); }}>
                            Fazer Novo Exame
                        </button>
                        <button className="botao-novo-exame" style={{ background: '#4b5563' }} onClick={function () { navegar('/historico'); }}>
                            Ver Histórico
                        </button>
                    </div>
                </main>
            </div>
        );
    }

    const { resultado, previewUrl, idPaciente, nomePaciente, dataExame } = dadosDoExame;

    // Gera e faz download do laudo em PDF
    async function gerarRelatorioPdf() {
        if (gerandoPdf) {
            return;
        }

        setErroPdf('');
        setStatusPdf('');

        if (!medicoRelatorio.trim()) {
            setErroPdf('Informe o nome do profissional responsável nos dados do relatório.');
            return;
        }

        setCarregandoPdf(true);

        try {
            const { baixarRelatorioPdf } = await import('../../lib/relatorioPdf.js');
            await baixarRelatorioPdf({
                nomePaciente: nomePaciente,
                idExame: idPaciente,
                dataExame: dataExame,
                resultado: resultado,
                imagemUrl: previewUrl,
                medicoNome: medicoRelatorio,
                cargo: cargoRelatorio,
                crm: crmRelatorio,
                instituicao: instituicaoRelatorio,
                setor: setorRelatorio,
                observacoes: observacoesRelatorio,
            });
            setStatusPdf('PDF gerado. Confira o arquivo nos downloads do navegador.');
        } catch (erroGeracao) {
            if (erroGeracao.message) {
                setErroPdf(erroGeracao.message);
            } else {
                setErroPdf('Não foi possível gerar o PDF. Tente novamente.');
            }
        } finally {
            setCarregandoPdf(false);
        }
    }

    // Auxiliar para alterar o estado do botão PDF
    function setCarregandoPdf(valor) {
        setGerandoPdf(valor);
    }

    // Retorna o diagnóstico legível em português (evitando que apareça 'Pneumonia Normal')
    function obterTextoDoDiagnostico() {
        const resultadoGeral = String(resultado.resultado || '').toUpperCase();
        if (resultadoGeral === 'NORMAL') {
            return 'Pulmão Normal';
        }

        if (resultado.subtipo) {
            const subtipoTexto = String(resultado.subtipo).toUpperCase().replace('_PNEUMONIA', '').trim();
            if (subtipoTexto.includes('BACTERIAL') || subtipoTexto.includes('BACTERIANA')) {
                return 'Suspeita de Pneumonia Bacteriana';
            }
            if (subtipoTexto.includes('VIRAL')) {
                return 'Suspeita de Pneumonia Viral';
            }
        }

        return 'Suspeita de Pneumonia';
    }

    // Define a cor de acordo com o diagnóstico (Verde para normal, Vermelho para suspeita)
    function obterCorDoDiagnostico() {
        if (resultado.resultado === 'NORMAL') {
            return '#16a34a';
        } else {
            return '#dc2626';
        }
    }

    // Converte confianca vinda como numero, decimal (0-1) ou texto com '%' para numero de 0 a 100
    function converterParaPorcentagem(valor) {
        if (valor === undefined || valor === null || valor === '') {
            return 0;
        }
        if (typeof valor === 'number') {
            if (Number.isNaN(valor)) return 0;
            if (valor > 0 && valor <= 1) return valor * 100;
            return valor;
        }
        const textoSemSimbolos = String(valor).replace('%', '').replace(',', '.').trim();
        const numero = parseFloat(textoSemSimbolos);
        if (Number.isNaN(numero)) {
            return 0;
        }
        if (numero > 0 && numero <= 1) {
            return numero * 100;
        }
        return numero;
    }

    const confiancaNumerica = converterParaPorcentagem(resultado.confianca);
    const confiancaSubtipoNumerica = converterParaPorcentagem(resultado.confianca_subtipo);

    let textoConfiancaExibicao = 'N/A';
    if (confiancaNumerica > 0) {
        textoConfiancaExibicao = confiancaNumerica.toFixed(1) + '%';
    }

    let textoConfiancaSubtipoExibicao = 'N/A';
    if (confiancaSubtipoNumerica > 0) {
        textoConfiancaSubtipoExibicao = confiancaSubtipoNumerica.toFixed(1) + '%';
    }

    const resultadoIaGeral = String(resultado.resultado || '').toUpperCase();
    const ehPneumonia = resultadoIaGeral === 'PNEUMONIA';

    let nomeSubtipoLegivel = '';
    let temSubtipoValido = false;

    if (ehPneumonia && resultado.subtipo) {
        const subtipoTexto = String(resultado.subtipo).toUpperCase().replace('_PNEUMONIA', '').trim();
        if (subtipoTexto.includes('BACTERIAL') || subtipoTexto.includes('BACTERIANA')) {
            nomeSubtipoLegivel = 'Pneumonia Bacteriana';
            temSubtipoValido = true;
        } else if (subtipoTexto.includes('VIRAL')) {
            nomeSubtipoLegivel = 'Pneumonia Viral';
            temSubtipoValido = true;
        }
    }

    let textoBotaoPdf = 'Gerar PDF';
    if (gerandoPdf) {
        textoBotaoPdf = 'Gerando PDF...';
    }

    let nomePacienteExibicao = 'Não informado';
    if (nomePaciente) {
        nomePacienteExibicao = nomePaciente;
    }

    let idPacienteExibicao = 'Não informado';
    if (idPaciente) {
        idPacienteExibicao = idPaciente;
    }

    let dataExameExibicao = 'Data não registrada';
    if (dataExame) {
        dataExameExibicao = dataExame;
    }

    return (
        <div className="tela-dashboard pagina-resultado">
            <aside className="barra-lateral">
                <Link to="/dashboard" className="marca-lateral" style={{ textDecoration: 'none' }}>
                    <img src={logoPneumoIA} alt="Logo PneumoIA" className="logo-img-lateral" />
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
                    <Link to="/perfil" className="item-menu">
                        <span className="icone-menu">👤</span>
                        Meu Perfil
                    </Link>
                </nav>
            </aside>

            <main className="conteudo-principal">
                <header className="cabecalho-novoexame">
                    <h1 className="titulo-pagina">
                        <span className="icone-pulmao">
                            <img src={logoPneumoIA} alt="Logo PneumoIA" className="logo-img-lateral" />
                        </span>
                        Laudo & Resultado do Exame
                    </h1>
                    <div className="area-usuario-header">
                        <span className="usuario-logado">{prefixoProfissional} {medicoNome}</span>
                        <button onClick={fazerLogout} className="btn-logout-header" title="Encerrar sessão">
                            Sair
                        </button>
                    </div>
                </header>

                <section className="cartao-resultado">
                    <div className="resultado-imagem">
                        <p className="resultado-label-imagem">Visualização Diagnóstica (Raio-X)</p>
                        {previewUrl ? (
                            <RadiografiaZoom src={previewUrl} key={previewUrl} />
                        ) : (
                            <div style={{ height: '320px', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', borderRadius: '8px' }}>
                                Imagem indisponível
                            </div>
                        )}

                        {/* Painel de orientação clínica posicionado abaixo do Raio-X para equilibrar as duas colunas da tela */}
                        <ApoioDecisaoClinica
                            resultado={resultado}
                            onInserirObservacoes={function (textoGerado) {
                                let novoTextoObservacoes = textoGerado;
                                if (observacoesRelatorio && observacoesRelatorio.trim()) {
                                    novoTextoObservacoes = observacoesRelatorio.trim() + '\n\n' + textoGerado;
                                }
                                atualizarCampoDoRelatorio('observacoes', novoTextoObservacoes);
                            }}
                        />
                    </div>

                    <div className="resultado-dados">
                        <div className="resultado-info-paciente">
                            <div className="resultado-info-item">
                                <span className="resultado-info-label">PACIENTE</span>
                                <span className="resultado-info-valor">{nomePacienteExibicao}</span>
                            </div>
                            <div className="resultado-info-item">
                                <span className="resultado-info-label">ID DO EXAME</span>
                                <span className="resultado-info-valor">{idPacienteExibicao}</span>
                            </div>
                            <div className="resultado-info-item">
                                <span className="resultado-info-label">DATA DO EXAME</span>
                                <span className="resultado-info-valor">{dataExameExibicao}</span>
                            </div>
                        </div>

                        <div className="resultado-card-ia">
                            <p className="resultado-card-titulo">Diagnóstico da Inteligência Artificial</p>
                            <p className="resultado-card-diagnostico" style={{ color: obterCorDoDiagnostico() }}>
                                {obterTextoDoDiagnostico()}
                            </p>

                            {/* Barra de Progresso 1: Confiança Geral do Diagnóstico */}
                            <div className="resultado-metrica-bloco">
                                <div className="resultado-metrica-cabecalho">
                                    <span className="resultado-metrica-rotulo">Confiança da Detecção</span>
                                    <span className="resultado-metrica-porcentagem" style={{ color: obterCorDoDiagnostico() }}>
                                        {textoConfiancaExibicao}
                                    </span>
                                </div>
                                <div className="resultado-barra-container" role="progressbar" aria-valuenow={confiancaNumerica} aria-valuemin="0" aria-valuemax="100">
                                    <div
                                        className="resultado-barra-preenchimento"
                                        style={{
                                            width: `${Math.min(100, Math.max(0, confiancaNumerica))}%`,
                                            backgroundColor: obterCorDoDiagnostico()
                                        }}
                                    />
                                </div>
                            </div>

                            {/* Barra de Progresso 2: Subtipo de Pneumonia (Bacteriana vs Viral) */}
                            {temSubtipoValido && (
                                <div className="resultado-metrica-bloco resultado-metrica-subtipo">
                                    <div className="resultado-metrica-cabecalho">
                                        <span className="resultado-metrica-rotulo">
                                            Subtipo Identificado: <strong>{nomeSubtipoLegivel}</strong>
                                        </span>
                                        <span className="resultado-metrica-porcentagem" style={{ color: '#2563eb' }}>
                                            {textoConfiancaSubtipoExibicao}
                                        </span>
                                    </div>
                                    <div className="resultado-barra-container" role="progressbar" aria-valuenow={confiancaSubtipoNumerica} aria-valuemin="0" aria-valuemax="100">
                                        <div
                                            className="resultado-barra-preenchimento"
                                            style={{
                                                width: `${Math.min(100, Math.max(0, confiancaSubtipoNumerica))}%`,
                                                backgroundColor: '#2563eb'
                                            }}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        <section className="dados-relatorio" aria-labelledby="titulo-dados-relatorio">
                            <h2 id="titulo-dados-relatorio">Dados do relatório</h2>
                            <label htmlFor="relatorio-medico">Profissional responsável</label>
                            <input
                                id="relatorio-medico"
                                value={medicoRelatorio}
                                maxLength={120}
                                onChange={function (evento) { atualizarCampoDoRelatorio('medicoNome', evento.target.value); }}
                                disabled={gerandoPdf}
                                autoComplete="name"
                                required
                            />

                            <label htmlFor="relatorio-crm">Registro (CRM / COREN / Matrícula)</label>
                            <input
                                id="relatorio-crm"
                                value={crmRelatorio}
                                maxLength={40}
                                onChange={function (evento) { atualizarCampoDoRelatorio('crm', evento.target.value); }}
                                disabled={gerandoPdf}
                                placeholder="Ex.: CRM 123456 / MG ou COREN 654321"
                            />

                            <label htmlFor="relatorio-instituicao">Unidade de Saúde / Instituição (opcional)</label>
                            <input
                                id="relatorio-instituicao"
                                value={instituicaoRelatorio}
                                maxLength={120}
                                onChange={function (evento) { atualizarCampoDoRelatorio('instituicao', evento.target.value); }}
                                disabled={gerandoPdf}
                            />

                            <label htmlFor="relatorio-observacoes">Observações clínicas (opcional)</label>
                            <textarea
                                id="relatorio-observacoes"
                                value={observacoesRelatorio}
                                maxLength={3000}
                                onChange={function (evento) { atualizarCampoDoRelatorio('observacoes', evento.target.value); }}
                                disabled={gerandoPdf}
                                rows={3}
                                placeholder="Registre suas observações para incluir no PDF."
                            />
                            <p className="relatorio-mensagem" aria-live="polite">{statusObservacoes}</p>
                        </section>

                        <div className="resultado-acoes">
                            {erroRestauracao && (
                                <p className="relatorio-mensagem relatorio-erro" role="alert">{erroRestauracao}</p>
                            )}

                            <button
                                className="botao-novo-exame botao-gerar-pdf"
                                type="button"
                                onClick={gerarRelatorioPdf}
                                disabled={gerandoPdf || !previewUrl}
                                aria-busy={gerandoPdf}
                            >
                                {textoBotaoPdf}
                            </button>

                            {!previewUrl && (
                                <p className="relatorio-mensagem">A radiografia precisa estar disponível para gerar o PDF.</p>
                            )}

                            {erroPdf && (
                                <p className="relatorio-mensagem relatorio-erro" role="alert">{erroPdf}</p>
                            )}

                            <p className="relatorio-mensagem" role="status" aria-live="polite">{statusPdf}</p>

                            <button className="botao-novo-exame" onClick={function () { navegar('/novo-exame'); }}>
                                + Realizar Novo Exame
                            </button>

                            <button
                                className="botao-novo-exame"
                                style={{ background: '#4b5563' }}
                                onClick={function () { navegar('/historico'); }}
                            >
                                ⏱ Ver no Histórico
                            </button>

                            <button
                                className="botao-novo-exame"
                                style={{ background: 'transparent', border: '1px solid #2f6fe0', color: '#2f6fe0' }}
                                onClick={function () { navegar('/dashboard'); }}
                            >
                                ← Voltar ao Dashboard
                            </button>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}
