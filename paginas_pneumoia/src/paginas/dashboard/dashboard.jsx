import { comPrazo } from '../../lib/feedback';
import BarraLateral from '../../componentes/BarraLateral';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import {
    dadosResultado,
    excluirExamesDoSistema,
    removerExamesExcluidosDaLista
} from '../../lib/exames';
import {
    guardarResultado,
    lerNovoExame,
    lerPreferenciasLocais
} from '../../lib/rascunhos';
import logoPneumoIA from '../../assets/PneumoIA.png';
import {
    carregarAgendamentos,
    desmarcarAgendamento
} from '../../lib/agendamentos';
import './style.css';

export default function Dashboard() {
    const [todosOsExames, setTodosOsExames] = useState([]);
    const [pacientesAgendados, setPacientesAgendados] = useState([]);
    const [modalDesmarcarAberto, setModalDesmarcarAberto] = useState(false);
    const [pacienteParaDesmarcar, setPacienteParaDesmarcar] = useState(null);
    const [motivoDesmarcar, setMotivoDesmarcar] = useState('');
    const [erroModalMotivo, setErroModalMotivo] = useState('');
    const dialogoDesmarcar = useRef(null);
    const campoMotivo = useRef(null);
    const [iniciandoAtendimento, setIniciandoAtendimento] = useState(false);
    const [carregandoDados, setCarregandoDados] = useState(true);
    const [erroDados, setErroDados] = useState('');
    const [medicoNome, setMedicoNome] = useState('Carregando...');
    const [prefixoProfissional, setPrefixoProfissional] = useState('Dr(a).');
    const [usuarioId, setUsuarioId] = useState('');
    const [excluindoId, setExcluindoId] = useState(null);
    const navegar = useNavigate();

    // busca os dados do usuario logado e a lista de exames no supabase
    const carregarDadosDoBanco = useCallback(async function () {
        setCarregandoDados(true);
        setErroDados('');
        try {
            const { data: respostaAuth, error: erroAuth } = await comPrazo(supabase.auth.getUser(), 'Não foi possível verificar sua conta.');
            if (erroAuth) throw erroAuth;
            const usuarioLogado = respostaAuth?.user;

            if (!usuarioLogado) {
                navegar('/login');
                return;
            }

            const preferenciasMedico = lerPreferenciasLocais(usuarioLogado.id, 'medico') || {};

            // recupera o nome salvo no perfil ou no cadastro
            let nomeExibicao = usuarioLogado.email;
            if (preferenciasMedico.medicoNome) {
                nomeExibicao = preferenciasMedico.medicoNome;
            } else if (usuarioLogado.user_metadata && usuarioLogado.user_metadata.nome) {
                nomeExibicao = usuarioLogado.user_metadata.nome;
            }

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

            setMedicoNome(nomeExibicao);
            setPrefixoProfissional(prefixoCalculado);
            setUsuarioId(usuarioLogado.id);
            setPacientesAgendados(carregarAgendamentos(usuarioLogado.id));

            // busca no banco os exames vinculados a este medico
            const { data: examesEncontrados, error: erroConsulta } = await comPrazo(supabase
                .from('exames')
                .select('*')
                .eq('medico_id', usuarioLogado.id)
                .order('data_exame', { ascending: false }), 'A consulta dos exames demorou mais que o esperado.');
            if (erroConsulta) throw erroConsulta;

            if (examesEncontrados) {
                const examesAtivos = removerExamesExcluidosDaLista(usuarioLogado.id, examesEncontrados);
                setTodosOsExames([...examesAtivos].sort((a, b) => new Date(b.data_exame) - new Date(a.data_exame)));
            }
        } catch {
            setErroDados('Não foi possível carregar os dados. Confira sua conexão e tente novamente.');
        } finally {
            setCarregandoDados(false);
        }
    }, [navegar]);

    useEffect(() => { carregarDadosDoBanco(); }, [carregarDadosDoBanco]);
    useEffect(() => {
        if (modalDesmarcarAberto && !dialogoDesmarcar.current?.open) {
            dialogoDesmarcar.current?.showModal();
            campoMotivo.current?.focus();
        }
    }, [modalDesmarcarAberto]);

    // inicia o atendimento do paciente agendado, direcionando para a tela de novo exame com os dados preenchidos
    async function iniciarAtendimento(paciente) {
        if (iniciandoAtendimento) return;
        setIniciandoAtendimento(true);
        try {
            const rascunho = await lerNovoExame(usuarioId);
            const temRascunho = rascunho && (rascunho.nomePaciente || rascunho.idPaciente || rascunho.sintomasPaciente || rascunho.arquivo);
            if (temRascunho && rascunho.agendamentoId !== paciente.id && !window.confirm('Há outro exame em andamento neste navegador. Iniciar este atendimento substitui o rascunho atual. Deseja continuar?')) return;
            navegar('/novo-exame', { state: { paciente } });
        } catch {
            setErroDados('Não foi possível verificar o rascunho. Tente novamente antes de iniciar outro atendimento.');
        } finally {
            setIniciandoAtendimento(false);
        }
    }

    // abre a janela flutuante para registrar o motivo da desmarcacao
    function abrirModalDesmarcar(paciente) {
        setPacienteParaDesmarcar(paciente);
        setMotivoDesmarcar('');
        setErroModalMotivo('');
        setModalDesmarcarAberto(true);
    }

    // fecha a janela de desmarcacao
    function fecharModalDesmarcar() {
        setModalDesmarcarAberto(false);
        setPacienteParaDesmarcar(null);
        setMotivoDesmarcar('');
        setErroModalMotivo('');
    }

    // confirma a desmarcacao e atualiza a fila de pacientes
    function confirmarDesmarcacao() {
        if (!motivoDesmarcar.trim()) {
            setErroModalMotivo('Por favor, informe o motivo do cancelamento.');
            return;
        }

        try {
            const listaAtualizada = desmarcarAgendamento(usuarioId, pacienteParaDesmarcar.id, motivoDesmarcar.trim());
            setPacientesAgendados(listaAtualizada);
            fecharModalDesmarcar();
        } catch (falha) {
            setErroModalMotivo(falha.message || 'Não foi possível desmarcar o atendimento. Tente novamente.');
        }
    }

    // encerra a sessao do usuario atual
    async function fazerLogout() {
        await supabase.auth.signOut();
        navegar('/login');
    }

    // retorna a classe CSS adequada para pintar o resultado (verde, vermelho ou amarelo)
    function obterClasseEstiloDoResultado(resultado) {
        if (resultado === 'NORMAL' || resultado === 'Normal') {
            return 'resultado resultado-normal';
        }
        if (resultado === 'PNEUMONIA' || resultado === 'Pneumonia') {
            return 'resultado resultado-critico';
        }
        return 'resultado resultado-suspeito';
    }

    // abre a tela de resultado com os dados do exame selecionado
    async function abrirDetalhesDoLaudo(exame) {
        const dadosDoExame = dadosResultado(exame);
        try {
            await guardarResultado(usuarioId, dadosDoExame);
        } catch {
            // a gravacao em rascunho local e opcional; o laudo abre normalmente
        }
        navegar(`/resultado?exame=${encodeURIComponent(dadosDoExame.chaveExame)}`, { state: dadosDoExame });
    }

    // apaga um exame diretamente pela tabela do dashboard
    async function apagarExameDoDashboard(exame) {
        if (excluindoId !== null) return;

        let identificacaoExibicao = 'este exame';
        if (exame.nome_paciente_temp) {
            identificacaoExibicao = 'o exame de ' + exame.nome_paciente_temp;
        } else if (exame.codigo_exame_temp) {
            identificacaoExibicao = 'o exame ' + exame.codigo_exame_temp;
        }

        const confirmou = window.confirm(`Deseja realmente excluir ${identificacaoExibicao}? Esta ação não pode ser desfeita.`);
        if (!confirmou) {
            return;
        }

        setExcluindoId(exame.id);

        try {
            await excluirExamesDoSistema(supabase, usuarioId, [exame]);
            setTodosOsExames(function (listaAtual) {
                return listaAtual.filter(function (item) {
                    return String(item.id) !== String(exame.id);
                });
            });
        } catch (falha) {
            if (falha && falha.message) {
                window.alert(falha.message);
            } else {
                window.alert('Não foi possível excluir o exame. Tente novamente.');
            }
        } finally {
            setExcluindoId(null);
        }
    }

    const totalExames = todosOsExames.length;
    const examesRecentes = todosOsExames.slice(0, 5);

    // calcula quantos exames foram realizados na data de hoje
    const dataHoje = new Date();
    const anoHoje = dataHoje.getFullYear();
    const mesHoje = String(dataHoje.getMonth() + 1).padStart(2, '0');
    const diaHoje = String(dataHoje.getDate()).padStart(2, '0');
    const textoDataHoje = `${anoHoje}-${mesHoje}-${diaHoje}`;

    const examesDeHoje = todosOsExames.filter(function (exame) {
        if (!exame.data_exame) {
            return false;
        }
        const dataExame = new Date(exame.data_exame);
        if (Number.isNaN(dataExame.getTime())) {
            return false;
        }
        const ano = dataExame.getFullYear();
        const mes = String(dataExame.getMonth() + 1).padStart(2, '0');
        const dia = String(dataExame.getDate()).padStart(2, '0');
        return `${ano}-${mes}-${dia}` === textoDataHoje;
    });

    return (
        <div className="tela-dashboard">
            <BarraLateral />

            <main className="conteudo-principal">
                <header className="cabecalho-dashboard">
                    <h1 className="titulo-pagina">
                        <span className="icone-pulmao">
                            <img src={logoPneumoIA} alt="Logo PneumoIA" className="logo-img-lateral" />
                        </span>
                        Dashboard
                    </h1>
                    <div className="area-usuario-header">
                        <span className="usuario-logado">{prefixoProfissional} {medicoNome}</span>
                        <button onClick={fazerLogout} className="btn-logout-header" title="Encerrar sessão">
                            Sair
                        </button>
                    </div>
                </header>

                <div className="inicio-acoes">
                    <p className="texto-boasvindas">Boas-vindas, {prefixoProfissional} {medicoNome}!</p>
                    <Link to="/novo-exame" className="botao-novo-exame-historico">Novo exame</Link>
                </div>
                {erroDados && <section className="estado-dados">
                    <p role="alert">{erroDados}</p>
                    <button type="button" className="btn-ver-laudo" onClick={carregarDadosDoBanco}>Tentar novamente</button>
                </section>}

                {/* Setor de Pacientes a Serem Atendidos com Horário Marcado */}
                <section className="secao-agendamentos">
                    <div className="cabecalho-secao-dashboard">
                        <div>
                            <h2 className="titulo-secao">Pacientes a serem atendidos</h2>
                            <span className="subtitulo-secao">Fila local com exemplos de agendamento. Os dados ficam apenas neste navegador.</span>
                        </div>
                        <span className="badge-total-agendados">
                            {pacientesAgendados.length} {pacientesAgendados.length === 1 ? 'paciente na fila' : 'pacientes na fila'}
                        </span>
                    </div>

                    <div className="carrossel-agendamentos" role="region" aria-label="Pacientes agendados - lista com rolagem horizontal" tabIndex={0}>
                        {pacientesAgendados.length === 0 && (
                            <div className="cartao-vazio-agendamento">
                                <span style={{ fontSize: '22px' }}>✅</span>
                                <p style={{ margin: 0, fontWeight: 500 }}>
                                    Todos os pacientes agendados para hoje já foram atendidos ou não há horários pendentes!
                                </p>
                            </div>
                        )}

                        {pacientesAgendados.map(function (paciente) {
                            return (
                                <div key={paciente.id} className="cartao-paciente-agendado">
                                    <div className="topo-cartao-paciente">
                                        <span className="foto-paciente-agendado" aria-hidden="true">
                                            {paciente.nome.split(' ').filter(Boolean).slice(0, 2).map(parte => parte[0]).join('')}
                                            {paciente.foto && (
                                                <img
                                                    src={paciente.foto}
                                                    alt=""
                                                    width="52"
                                                    height="52"
                                                    onError={evento => { evento.currentTarget.style.display = 'none'; }}
                                                />
                                            )}
                                        </span>
                                        <div className="dados-principais-paciente">
                                            <h3 className="nome-paciente-agendado" title={paciente.nome}>
                                                {paciente.nome}
                                            </h3>
                                            <span className="prontuario-paciente">Prontuário: {paciente.prontuario}</span>
                                        </div>
                                    </div>

                                    <div className="info-horario-paciente">
                                        <div className="item-horario">
                                            <span className="rotulo-horario">Horário Marcado</span>
                                            <strong className="valor-horario">📅 {paciente.data} às {paciente.horario}</strong>
                                        </div>
                                    </div>

                                    {paciente.sintomas && (
                                        <div className="sintomas-previos-paciente" title={paciente.sintomas}>
                                            <strong>Queixa:</strong> {paciente.sintomas}
                                        </div>
                                    )}

                                    <div className="acoes-cartao-paciente">
                                        <button
                                            type="button"
                                            className="btn-atender-paciente"
                                            disabled={carregandoDados || iniciandoAtendimento}
                                            onClick={function () { iniciarAtendimento(paciente); }}
                                            title="Iniciar atendimento e enviar raio-X deste paciente"
                                        >
                                            Atender
                                        </button>
                                        <button
                                            type="button"
                                            className="btn-desmarcar-paciente"
                                            onClick={function () { abrirModalDesmarcar(paciente); }}
                                            title="Desmarcar horário deste paciente"
                                        >
                                            Desmarcar
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>

                <section className="cartoes-resumo">
                    <div className="cartao">
                        <span className="cartao-icone">🫁</span>
                        <div className="cartao-texto">
                            <span className="cartao-label">Total de Exames Realizados</span>
                            <span className="cartao-numero">{carregandoDados || erroDados ? '—' : totalExames}</span>
                        </div>
                    </div>

                    <div className="cartao">
                        <span className="cartao-icone">🩺</span>
                        <div className="cartao-texto">
                            <span className="cartao-label">Exames Realizados Hoje</span>
                            <span className="cartao-numero">{carregandoDados || erroDados ? '—' : examesDeHoje.length}</span>
                        </div>
                    </div>
                </section>

                <section className="secao-tabela">
                    <div className="cabecalho-secao-dashboard">
                        <h2 className="titulo-secao">Últimos Exames</h2>
                        <Link to="/historico" className="link-historico-dashboard">
                            Ver histórico completo →
                        </Link>
                    </div>

                    <div className="tabela-cartao" role="region" aria-label="Últimos exames - tabela com rolagem horizontal" tabIndex={0}>
                        <table className="tabela-exames">
                            <thead>
                                <tr>
                                    <th>Paciente (Nome/ID)</th>
                                    <th>Data e Hora</th>
                                    <th>Diagnóstico IA</th>
                                    <th>Confiança</th>
                                    <th>Ação</th>
                                </tr>
                            </thead>
                            <tbody>
                                {examesRecentes.length === 0 && (
                                    <tr>
                                        <td colSpan="5" style={{ textAlign: 'center', padding: '24px', color: '#6b7280' }}>
                                            {carregandoDados ? 'Carregando exames…' : erroDados ? 'Os exames não puderam ser carregados.' : 'Nenhum exame realizado ainda. Use Novo exame para começar.'}
                                        </td>
                                    </tr>
                                )}

                                {examesRecentes.length > 0 && examesRecentes.map(function (exame) {
                                    const dataFormatada = new Date(exame.data_exame).toLocaleString('pt-BR');

                                    // formatacao explicita da porcentagem de confianca
                                    let textoConfianca = 'N/A';
                                    if (exame.confianca_resultado !== null && exame.confianca_resultado !== undefined && exame.confianca_resultado !== '') {
                                        textoConfianca = Number(exame.confianca_resultado).toFixed(1) + '%';
                                    }

                                    // formatacao explicita do nome do paciente
                                    let nomeExibicaoPaciente = 'Não informado';
                                    if (exame.nome_paciente_temp) {
                                        nomeExibicaoPaciente = exame.nome_paciente_temp;
                                    }

                                    // formatacao explicita do texto do diagnostico
                                    let textoDiagnostico = exame.resultado_ia === 'NORMAL' ? 'Normal' : 'Suspeita de pneumonia';
                                    const subtipoValido = exame.subtipo_ia && String(exame.subtipo_ia).toUpperCase() !== 'NORMAL';
                                    if (subtipoValido) {
                                        const subtipoLimpo = String(exame.subtipo_ia).replace('_PNEUMONIA', '');
                                        textoDiagnostico = 'Suspeita de pneumonia ' + (subtipoLimpo.includes('BACTER') ? 'bacteriana' : subtipoLimpo.includes('VIRAL') ? 'viral' : '');
                                    }

                                    let textoBotaoExcluir = 'Excluir';
                                    if (excluindoId === exame.id) {
                                        textoBotaoExcluir = 'Excluindo...';
                                    }

                                    return (
                                        <tr key={exame.id}>
                                            <td>
                                                <strong>{nomeExibicaoPaciente}</strong>
                                                {exame.codigo_exame_temp && (
                                                    <span style={{ display: 'block', fontSize: '12px', color: '#6b7280' }}>
                                                        ID: {exame.codigo_exame_temp}
                                                    </span>
                                                )}
                                            </td>
                                            <td>{dataFormatada}</td>
                                            <td>
                                                <span className={obterClasseEstiloDoResultado(exame.resultado_ia)}>
                                                    {textoDiagnostico}
                                                </span>
                                            </td>
                                            <td>{textoConfianca}</td>
                                            <td>
                                                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                                                    <button
                                                        className="btn-ver-laudo"
                                                        onClick={function () { abrirDetalhesDoLaudo(exame); }}
                                                        title="Ver laudo completo e imagem"
                                                        disabled={excluindoId !== null}
                                                    >
                                                        Ver Laudo
                                                    </button>
                                                    <button
                                                        className="btn-excluir-exame"
                                                        type="button"
                                                        onClick={function () { apagarExameDoDashboard(exame); }}
                                                        disabled={excluindoId !== null}
                                                        title="Excluir este exame"
                                                    >
                                                        {textoBotaoExcluir}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </section>

                {/* Janela Modal Flutuante para Desmarcar Atendimento */}
                {modalDesmarcarAberto && pacienteParaDesmarcar && (
                    <dialog ref={dialogoDesmarcar} className="caixa-modal-desmarcar" aria-labelledby="titulo-desmarcar" onCancel={evento => { evento.preventDefault(); fecharModalDesmarcar(); }}>
                            <div className="cabecalho-modal-desmarcar">
                                <h2 id="titulo-desmarcar" className="titulo-modal-desmarcar">Desmarcar atendimento</h2>
                                <button
                                    type="button"
                                    className="btn-fechar-modal"
                                    onClick={fecharModalDesmarcar}
                                    title="Fechar janela"
                                    aria-label="Fechar janela de desmarcação"
                                >
                                    ✕
                                </button>
                            </div>

                            <div className="corpo-modal-desmarcar">
                                <p className="texto-aviso-desmarcar">
                                    Você está desmarcando a consulta de <strong>{pacienteParaDesmarcar.nome}</strong> agendada para <strong>{pacienteParaDesmarcar.data} às {pacienteParaDesmarcar.horario}</strong>.
                                </p>

                                <label className="rotulo-campo-motivo" htmlFor="campo-motivo-desmarcacao">
                                    Motivo do cancelamento / desmarcação <span style={{ color: '#dc2626' }}>*</span>
                                </label>
                                <textarea
                                    id="campo-motivo-desmarcacao"
                                    ref={campoMotivo}
                                    autoFocus
                                    required
                                    maxLength={1000}
                                    className="textarea-motivo-desmarcar"
                                    rows="4"
                                    placeholder="Informe o motivo do cancelamento / desmarcação"
                                    value={motivoDesmarcar}
                                    onChange={function (evento) {
                                        setMotivoDesmarcar(evento.target.value);
                                        if (erroModalMotivo) {
                                            setErroModalMotivo('');
                                        }
                                    }}
                                />

                                {erroModalMotivo && (
                                    <p className="erro-modal-desmarcar" role="alert">
                                        {erroModalMotivo}
                                    </p>
                                )}
                            </div>

                            <div className="rodape-modal-desmarcar">
                                <button
                                    type="button"
                                    className="btn-voltar-modal"
                                    onClick={fecharModalDesmarcar}
                                >
                                    Voltar
                                </button>
                                <button
                                    type="button"
                                    className="btn-confirmar-desmarcar"
                                    onClick={confirmarDesmarcacao}
                                >
                                    Confirmar desmarcação
                                </button>
                            </div>
                    </dialog>
                )}
            </main>
        </div>
    );
}
