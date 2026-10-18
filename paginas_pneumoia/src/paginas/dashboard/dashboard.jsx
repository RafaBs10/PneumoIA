import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import {
    dadosResultado,
    excluirExamesDoSistema,
    removerExamesExcluidosDaLista
} from '../../lib/exames';
import {
    guardarResultado,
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
    const [medicoNome, setMedicoNome] = useState('Carregando...');
    const [prefixoProfissional, setPrefixoProfissional] = useState('Dr(a).');
    const [usuarioId, setUsuarioId] = useState('');
    const [excluindoId, setExcluindoId] = useState(null);
    const navegar = useNavigate();

    useEffect(function () {
        carregarDadosDoBanco();
    }, []);

    // busca os dados do usuario logado e a lista de exames no supabase
    async function carregarDadosDoBanco() {
        const { data: respostaAuth } = await supabase.auth.getUser();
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

        // carrega a fila de pacientes com horario marcado hoje
        const listaAgendados = carregarAgendamentos(usuarioLogado.id);
        setPacientesAgendados(listaAgendados);

        // busca no banco os exames vinculados a este medico
        const { data: examesEncontrados } = await supabase
            .from('exames')
            .select('*')
            .eq('medico_id', usuarioLogado.id)
            .order('data_exame', { ascending: false });

        if (examesEncontrados) {
            const examesAtivos = removerExamesExcluidosDaLista(usuarioLogado.id, examesEncontrados);
            setTodosOsExames(examesAtivos);
        }
    }

    // inicia o atendimento do paciente agendado, direcionando para a tela de novo exame com os dados preenchidos
    function iniciarAtendimento(paciente) {
        navegar('/novo-exame', { state: { paciente: paciente } });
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

        const listaAtualizada = desmarcarAgendamento(usuarioId, pacienteParaDesmarcar.id, motivoDesmarcar.trim());
        setPacientesAgendados(listaAtualizada);
        fecharModalDesmarcar();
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
            <aside className="barra-lateral">
                <Link to="/dashboard" className="marca-lateral" style={{ textDecoration: 'none' }}>
                    <img src={logoPneumoIA} alt="Logo PneumoIA" className="logo-img-lateral" />
                    <span className="titulo-lateral">Pneumo<span className="destaque-claro">IA</span></span>
                </Link>

                <nav className="menu-lateral">
                    <Link to="/dashboard" className="item-menu item-menu-ativo">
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

                <p className="texto-boasvindas">Boas Vindas, {prefixoProfissional} {medicoNome}!</p>

                {/* Setor de Pacientes a Serem Atendidos com Horário Marcado */}
                <section className="secao-agendamentos">
                    <div className="cabecalho-secao-dashboard">
                        <div>
                            <h2 className="titulo-secao">Pacientes a serem atendidos</h2>
                            <span className="subtitulo-secao">Horários agendados para hoje</span>
                        </div>
                        <span className="badge-total-agendados">
                            {pacientesAgendados.length} {pacientesAgendados.length === 1 ? 'paciente na fila' : 'pacientes na fila'}
                        </span>
                    </div>

                    <div className="carrossel-agendamentos">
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
                                        <img
                                            src={paciente.foto}
                                            alt={paciente.nome}
                                            className="foto-paciente-agendado"
                                            onError={function (evento) {
                                                evento.target.style.display = 'none';
                                            }}
                                        />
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
                                        <div className="item-horario">
                                            <span className="rotulo-horario">Idade / Contato</span>
                                            <span className="valor-horario">{paciente.idade} • {paciente.telefone}</span>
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
                            <span className="cartao-numero">{totalExames}</span>
                        </div>
                    </div>

                    <div className="cartao">
                        <span className="cartao-icone">🩺</span>
                        <div className="cartao-texto">
                            <span className="cartao-label">Exames Realizados Hoje</span>
                            <span className="cartao-numero">{examesDeHoje.length}</span>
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

                    <div className="tabela-cartao">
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
                                            Nenhum exame realizado ainda. Clique em "Novo Exame" para começar.
                                        </td>
                                    </tr>
                                )}

                                {examesRecentes.length > 0 && examesRecentes.map(function (exame) {
                                    const dataFormatada = new Date(exame.data_exame).toLocaleString('pt-BR');

                                    // formatacao explicita da porcentagem de confianca
                                    let textoConfianca = 'N/A';
                                    if (exame.confianca_resultado) {
                                        textoConfianca = Number(exame.confianca_resultado).toFixed(1) + '%';
                                    }

                                    // formatacao explicita do nome do paciente
                                    let nomeExibicaoPaciente = 'Não informado';
                                    if (exame.nome_paciente_temp) {
                                        nomeExibicaoPaciente = exame.nome_paciente_temp;
                                    }

                                    // formatacao explicita do texto do diagnostico
                                    let textoDiagnostico = exame.resultado_ia;
                                    const subtipoValido = exame.subtipo_ia && String(exame.subtipo_ia).toUpperCase() !== 'NORMAL';
                                    if (subtipoValido) {
                                        const subtipoLimpo = String(exame.subtipo_ia).replace('_PNEUMONIA', '');
                                        textoDiagnostico = exame.resultado_ia + ' - ' + subtipoLimpo;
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
                    <div className="fundo-modal-desmarcar" onClick={fecharModalDesmarcar}>
                        <div className="caixa-modal-desmarcar" onClick={function (evento) { evento.stopPropagation(); }}>
                            <div className="cabecalho-modal-desmarcar">
                                <h3 className="titulo-modal-desmarcar">Desmarcar Atendimento</h3>
                                <button
                                    type="button"
                                    className="btn-fechar-modal"
                                    onClick={fecharModalDesmarcar}
                                    title="Fechar janela"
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
                                    className="textarea-motivo-desmarcar"
                                    rows="4"
                                    placeholder="Ex: Paciente solicitou reagendamento, imprevisto de transporte, já atendido em outro setor..."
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
                                    Enviar e Desmarcar
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
