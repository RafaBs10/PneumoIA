import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { dadosResultado } from '../../lib/exames';
import { guardarResultado } from '../../lib/rascunhos';
import logoPneumoIA from '../../assets/PneumoIA.png';
import './style.css';

export default function Dashboard() {
    const [examesRecentes, setExamesRecentes] = useState([]);
    const [totalExames, setTotalExames] = useState(0);
    const [medicoNome, setMedicoNome] = useState('Carregando...');
    const [usuarioId, setUsuarioId] = useState('');
    const navegar = useNavigate();

    useEffect(function () {
        carregarDadosDoBanco();
    }, []);

    // Busca os dados do usuário autenticado e a lista de exames no Supabase
    async function carregarDadosDoBanco() {
        const { data: respostaAuth } = await supabase.auth.getUser();
        const usuarioLogado = respostaAuth?.user;

        if (!usuarioLogado) {
            navegar('/login');
            return;
        }

        // Recupera o nome salvo no cadastro ou usa o e-mail como identificador
        let nomeExibicao = usuarioLogado.email;
        if (usuarioLogado.user_metadata && usuarioLogado.user_metadata.nome) {
            nomeExibicao = usuarioLogado.user_metadata.nome;
        }

        setMedicoNome(nomeExibicao);
        setUsuarioId(usuarioLogado.id);

        // Busca no banco os exames vinculados a este médico
        const { data: examesEncontrados, error: erroConsulta } = await supabase
            .from('exames')
            .select('*')
            .eq('medico_id', usuarioLogado.id)
            .order('data_exame', { ascending: false });

        if (examesEncontrados) {
            setTotalExames(examesEncontrados.length);
            setExamesRecentes(examesEncontrados.slice(0, 5)); // Exibe apenas os 5 mais recentes
        }
    }

    // Encerra a sessão do usuário atual
    async function fazerLogout() {
        await supabase.auth.signOut();
        navegar('/login');
    }

    // Retorna a classe CSS adequada para pintar o resultado (verde, vermelho ou amarelo)
    function obterClasseEstiloDoResultado(resultado) {
        if (resultado === 'NORMAL' || resultado === 'Normal') {
            return 'resultado resultado-normal';
        }
        if (resultado === 'PNEUMONIA' || resultado === 'Pneumonia') {
            return 'resultado resultado-critico';
        }
        return 'resultado resultado-suspeito';
    }

    // Abre a tela de resultado com os dados do exame selecionado
    async function abrirDetalhesDoLaudo(exame) {
        const dadosDoExame = dadosResultado(exame);
        try {
            await guardarResultado(usuarioId, dadosDoExame);
        } catch {
            // A gravação em rascunho local é opcional; o laudo abre normalmente
        }
        navegar(`/resultado?exame=${encodeURIComponent(dadosDoExame.chaveExame)}`, { state: dadosDoExame });
    }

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
                        <span className="usuario-logado">Dr(a). {medicoNome}</span>
                        <button onClick={fazerLogout} className="btn-logout-header" title="Encerrar sessão">
                            Sair
                        </button>
                    </div>
                </header>

                <p className="texto-boasvindas">Boas Vindas, Dr(a). {medicoNome}!</p>

                <section className="cartoes-resumo">
                    <div className="cartao">
                        <img src={logoPneumoIA} alt="Logo PneumoIA" className="logo-img-lateral" />
                        <div className="cartao-texto">
                            <span className="cartao-label">Total de Exames Realizados</span>
                            <span className="cartao-numero">{totalExames}</span>
                        </div>
                    </div>

                    <div className="cartao">
                        <span className="cartao-icone">🩺</span>
                        <div className="cartao-texto">
                            <span className="cartao-label">Exames Recentes (Hoje)</span>
                            <span className="cartao-numero">{examesRecentes.length}</span>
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

                                    // Formatação explícita da porcentagem de confiança
                                    let textoConfianca = 'N/A';
                                    if (exame.confianca_resultado) {
                                        textoConfianca = Number(exame.confianca_resultado).toFixed(1) + '%';
                                    }

                                    // Formatação explícita do nome do paciente
                                    let nomeExibicaoPaciente = 'Não informado';
                                    if (exame.nome_paciente_temp) {
                                        nomeExibicaoPaciente = exame.nome_paciente_temp;
                                    }

                                    // Formatação explícita do texto do diagnóstico
                                    let textoDiagnostico = exame.resultado_ia;
                                    if (exame.subtipo_ia) {
                                        textoDiagnostico = exame.resultado_ia + ' - ' + exame.subtipo_ia;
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
                                                <button
                                                    className="btn-ver-laudo"
                                                    onClick={function () { abrirDetalhesDoLaudo(exame); }}
                                                    title="Ver laudo completo e imagem"
                                                >
                                                    Ver Laudo
                                                </button>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </section>
            </main>
        </div>
    );
}
