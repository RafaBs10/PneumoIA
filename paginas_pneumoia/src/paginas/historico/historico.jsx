import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import '../dashboard/style.css';
import './style.css';

export default function Historico() {
    const [busca, setBusca] = useState('');
    const [exames, setExames] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [medicoNome, setMedicoNome] = useState('Carregando...');
    const navegar = useNavigate();

    useEffect(() => {
        carregarDados();
    }, []);

    async function carregarDados() {
        setCarregando(true);
        const { data: { user } } = await supabase.auth.getUser();

        if (!user) {
            navegar('/login');
            return;
        }

        setMedicoNome(user.user_metadata?.nome || user.email);

        const { data, error } = await supabase
            .from('exames')
            .select('*')
            .eq('medico_id', user.id)
            .order('data_exame', { ascending: false });

        if (!error && data) {
            setExames(data);
        }
        setCarregando(false);
    }

    async function handleLogout() {
        await supabase.auth.signOut();
        navegar('/login');
    }

    function classeResultado(resultado) {
        if (!resultado) return 'resultado';
        const res = resultado.toUpperCase();
        if (res === 'NORMAL') return 'resultado resultado-normal';
        if (res === 'PNEUMONIA') return 'resultado resultado-critico';
        return 'resultado resultado-suspeito';
    }

    function verLaudo(exame) {
        navegar('/resultado', {
            state: {
                resultado: {
                    resultado: exame.resultado_ia,
                    confianca: exame.confianca_resultado,
                    subtipo: exame.subtipo_ia,
                    confianca_subtipo: exame.confianca_subtipo
                },
                previewUrl: exame.imagem_url,
                idPaciente: exame.codigo_exame_temp,
                nomePaciente: exame.nome_paciente_temp,
                dataExame: new Date(exame.data_exame).toLocaleString('pt-BR')
            }
        });
    }

    const textoBusca = busca.trim().toLowerCase();
    const examesFiltrados = exames.filter(function (exame) {
        const paciente = (exame.nome_paciente_temp || '').toLowerCase();
        const id = (exame.codigo_exame_temp || '').toLowerCase();
        const resultado = (exame.resultado_ia || '').toLowerCase();
        const subtipo = (exame.subtipo_ia || '').toLowerCase();
        return paciente.includes(textoBusca) || id.includes(textoBusca) || resultado.includes(textoBusca) || subtipo.includes(textoBusca);
    });

    const totalExames = exames.length;
    const resultadosNormais = exames.filter(function (exame) {
        return (exame.resultado_ia || '').toUpperCase() === 'NORMAL';
    }).length;
    const examesComSuspeita = exames.filter(function (exame) {
        return (exame.resultado_ia || '').toUpperCase() === 'PNEUMONIA';
    }).length;

    return (
        <div className="tela-dashboard tela-historico">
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

                    <Link to="/novo-exame" className="item-menu">
                        <span className="icone-menu">+</span>
                        Novo Exame
                    </Link>

                    <Link to="/historico" className="item-menu item-menu-ativo">
                        <span className="icone-menu">⏱</span>
                        Histórico
                    </Link>
                </nav>
            </aside>

            <main className="conteudo-principal">
                <header className="cabecalho-historico">
                    <h1 className="titulo-pagina">
                        <span className="icone-pulmao">
                            <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" />
                        </span>
                        Histórico de Exames
                    </h1>
                    <div className="area-usuario-header">
                        <span className="usuario-logado">Dr(a). {medicoNome}</span>
                        <button onClick={handleLogout} className="btn-logout-header" title="Encerrar sessão">
                            Sair
                        </button>
                    </div>
                </header>

                <section className="topo-historico">
                    <input
                        type="search"
                        className="campo-busca-historico"
                        placeholder="Buscar por paciente, ID do exame ou resultado..."
                        aria-label="Buscar por paciente, ID do exame ou resultado"
                        value={busca}
                        onChange={function (evento) { setBusca(evento.target.value); }}
                    />

                    <Link to="/novo-exame" className="botao-novo-exame-historico">
                        + Novo Exame
                    </Link>
                </section>

                <section className="cartao-tabela-historico">
                    {carregando ? (
                        <p className="mensagem-sem-exames">Carregando histórico do banco de dados...</p>
                    ) : examesFiltrados.length > 0 ? (
                        <div className="rolagem-tabela-historico">
                            <table className="tabela-historico">
                                <thead>
                                    <tr>
                                        <th>Paciente</th>
                                        <th>ID do Exame</th>
                                        <th>Data e Hora</th>
                                        <th>Diagnóstico IA</th>
                                        <th>Confiança</th>
                                        <th>Ação</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {examesFiltrados.map(function (exame) {
                                        const dataFormatada = new Date(exame.data_exame).toLocaleString('pt-BR');
                                        const confianca = exame.confianca_resultado
                                            ? Number(exame.confianca_resultado).toFixed(1) + '%'
                                            : 'N/A';

                                        return (
                                            <tr key={exame.id}>
                                                <td>
                                                    <strong>{exame.nome_paciente_temp || 'Não informado'}</strong>
                                                </td>
                                                <td>{exame.codigo_exame_temp || 'Não informado'}</td>
                                                <td>{dataFormatada}</td>
                                                <td>
                                                    <span className={classeResultado(exame.resultado_ia)}>
                                                        {exame.resultado_ia} {exame.subtipo_ia ? `- ${exame.subtipo_ia}` : ''}
                                                    </span>
                                                </td>
                                                <td>{confianca}</td>
                                                <td>
                                                    <button
                                                        className="btn-ver-laudo"
                                                        onClick={() => verLaudo(exame)}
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
                    ) : (
                        <p className="mensagem-sem-exames">
                            {busca ? 'Nenhum exame corresponde à busca.' : 'Nenhum exame cadastrado ainda no seu histórico.'}
                        </p>
                    )}
                </section>

                <section className="resumo-historico">
                    <div className="cartao-resumo-historico">
                        <span className="rotulo-resumo-historico">Total de Exames</span>
                        <span className="numero-resumo-historico">{totalExames}</span>
                    </div>

                    <div className="cartao-resumo-historico">
                        <span className="rotulo-resumo-historico">Resultados Normais</span>
                        <span className="numero-resumo-historico" style={{ color: '#16a34a' }}>{resultadosNormais}</span>
                    </div>

                    <div className="cartao-resumo-historico">
                        <span className="rotulo-resumo-historico">Casos com Pneumonia</span>
                        <span className="numero-resumo-historico" style={{ color: '#dc2626' }}>{examesComSuspeita}</span>
                    </div>
                </section>
            </main>
        </div>
    );
}
