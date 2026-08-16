import React from 'react';
//importa a parada que troca as pagina
import { Link } from 'react-router-dom';
import './style.css';

export default function Dashboard() {
    // Futuramente, estes dados serão recebidos do backend.
    const examesRecentes = [
        {
            paciente: 'Ana Maria Silva',
            id: 'TX-9021',
            resultado: 'Normal',
            dataHora: '24/05/2026 14:30'
        },
        {
            paciente: 'João Pedro Santos',
            id: 'TX-9022',
            resultado: 'Suspeito',
            dataHora: '24/05/2026 11:15'
        },
        {
            paciente: 'Carlos Eduardo Lima',
            id: 'TX-9023',
            resultado: 'Crítico',
            dataHora: '23/05/2026 16:40'
        }
    ];

    function classeResultado(resultado) {
        if (resultado === 'Normal') return 'resultado resultado-normal';
        if (resultado === 'Suspeito') return 'resultado resultado-suspeito';
        return 'resultado resultado-critico';
    }

    return (
        <div className="tela-dashboard">
            {/* menu lateral fixo para todas as abas */}
            <aside className="barra-lateral">
                <Link to="/dashboard" className="marca-lateral" style={{ textDecoration: 'none' }}>
                    <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" />
                    <span className="titulo-lateral">Pneumo<span className="destaque-azul">IA</span></span>
                </Link>

                <nav className="menu-lateral">

                    <Link to="/dashboard" className="item-menu item-menu-ativo">
                        <span className="icone-menu">▦</span>
                        Dashboard
                    </Link>

                    <Link to="/novo-exame" className="item-menu">
                        <span className="icone-menu">+</span>
                        Novo Exame
                    </Link>

                    <Link to="/historico" className="item-menu">
                        <span className="icone-menu">⏱</span>
                        Histórico
                    </Link>
                </nav>
            </aside>

            {/* conteudo principal da pagina */}
            <main className="conteudo-principal">
                {/* cabecalho com o titulo e o nome de quem ta logado */}
                <header className="cabecalho-dashboard">
                    <h1 className="titulo-pagina">
                        <span className="icone-pulmao"> <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" /></span> Dashboard
                    </h1>
                    <span className="usuario-logado">{/*nome da pessoa logada vai aqui */} Dr.Pessoa aleatoria</span>
                </header>

                <p className="texto-boasvindas">{/* texto de boas vindas do medico entra aq */}Boas Vindas Dr. Aleatorio</p>

                {/* cartoes com os numeros resumidos e espaco reservado */}
                <section className="cartoes-resumo">
                    <div className="cartao">
                        <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" />
                        <div className="cartao-texto">

                            <span className="cartao-label">Total de Exames</span>
                            <span className="cartao-numero">{/* numero do cartao total de exames */}500</span>
                        </div>
                    </div>

                    <div className="cartao">
                        <span className="cartao-icone">🩺</span>
                        <div className="cartao-texto">
                            <span className="cartao-label">Exames Recentes</span>
                            <span className="cartao-numero">{examesRecentes.length}</span>
                        </div>
                    </div>
                </section>

                {/* tabela com os ultimos exames*/}
                <section className="secao-tabela">
                    <div className="cabecalho-secao-dashboard">
                        <h2 className="titulo-secao">Exames Recentes</h2>
                        <Link to="/historico" className="link-historico-dashboard">
                            Ver histórico completo
                        </Link>
                    </div>

                    <div className="tabela-cartao">
                        <table className="tabela-exames">
                            <thead>
                                <tr>
                                    <th>Paciente</th>
                                    <th>ID do Exame</th>
                                    <th>Resultado IA</th>
                                    <th>Data e Hora</th>
                                </tr>
                            </thead>
                            <tbody>
                                {examesRecentes.map(function (exame) {
                                    return (
                                        <tr key={exame.id}>
                                            <td>{exame.paciente}</td>
                                            <td>{exame.id}</td>
                                            <td>
                                                <span className={classeResultado(exame.resultado)}>
                                                    {exame.resultado}
                                                </span>
                                            </td>
                                            <td>{exame.dataHora}</td>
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
