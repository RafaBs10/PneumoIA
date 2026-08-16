import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import './style.css';

export default function Dashboard() {
    const [examesRecentes, setExamesRecentes] = useState([]);
    const [totalExames, setTotalExames] = useState(0);
    const [medicoNome, setMedicoNome] = useState('Carregando...');
    const navegar = useNavigate();

    useEffect(() => {
        carregarDados();
    }, []);

    async function carregarDados() {
        const { data: { user } } = await supabase.auth.getUser();
        
        if (!user) {
            navegar('/login');
            return;
        }

        // Pega o nome do metadata (que salvamos no cadastro) ou o email
        setMedicoNome(user.user_metadata?.nome || user.email);

        // Busca os exames deste médico no banco
        const { data: exames, error } = await supabase
            .from('exames')
            .select('*')
            .eq('medico_id', user.id)
            .order('data_exame', { ascending: false });

        if (exames) {
            setTotalExames(exames.length);
            setExamesRecentes(exames.slice(0, 5)); // Mostra só os 5 últimos
        }
    }

    async function handleLogout() {
        await supabase.auth.signOut();
        navegar('/login');
    }

    function classeResultado(resultado) {
        if (resultado === 'NORMAL' || resultado === 'Normal') return 'resultado resultado-normal';
        if (resultado === 'PNEUMONIA' || resultado === 'Pneumonia') return 'resultado resultado-critico';
        return 'resultado resultado-suspeito';
    }

    return (
        <div className="tela-dashboard">
            <aside className="barra-lateral">
                <Link to="/dashboard" className="marca-lateral" style={{ textDecoration: 'none' }}>
                    <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" />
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
                        <span className="icone-pulmao"> <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" /></span> Dashboard
                    </h1>
                    <div style={{display: 'flex', alignItems: 'center', gap: '15px'}}>
                        <span className="usuario-logado">Dr(a). {medicoNome}</span>
                        <button onClick={handleLogout} style={{padding: '5px 10px', background: 'transparent', border: '1px solid #ff4d4d', color: '#ff4d4d', borderRadius: '5px', cursor: 'pointer'}}>Sair</button>
                    </div>
                </header>

                <p className="texto-boasvindas">Boas Vindas, Dr(a). {medicoNome}!</p>

                <section className="cartoes-resumo">
                    <div className="cartao">
                        <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" />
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
                            Ver histórico completo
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
                                </tr>
                            </thead>
                            <tbody>
                                {examesRecentes.length === 0 ? (
                                    <tr><td colSpan="4" style={{textAlign: 'center', padding: '20px'}}>Nenhum exame realizado ainda.</td></tr>
                                ) : (
                                    examesRecentes.map(function (exame) {
                                        const dataFormatada = new Date(exame.data_exame).toLocaleString('pt-BR');
                                        
                                        // A IA já devolve algo como 96.21. Então basta fixar as casas decimais e adicionar o %
                                        const confianca = exame.confianca_resultado ? Number(exame.confianca_resultado).toFixed(1) + '%' : 'N/A';
                                        
                                        return (
                                            <tr key={exame.id}>
                                                <td>{exame.nome_paciente_temp || exame.codigo_exame_temp || 'Não informado'}</td>
                                                <td>{dataFormatada}</td>
                                                <td>
                                                    <span className={classeResultado(exame.resultado_ia)}>
                                                        {exame.resultado_ia} {exame.subtipo_ia && `- ${exame.subtipo_ia}`}
                                                    </span>
                                                </td>
                                                <td>{confianca}</td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>
                </section>
            </main>
        </div>
    );
}
