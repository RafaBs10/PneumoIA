import React from 'react';
//importa a parada que troca as pagina
import { Link } from 'react-router-dom';
import './style.css';

export default function Dashboard() {
    return (
        <div className="tela-dashboard">
            {/* menu lateral fixo para todas as abas */}
            <aside className="barra-lateral">
                <div className="marca-lateral">
                    <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" />
                    <span className="titulo-lateral">Pneumo<span className="destaque-azul">IA</span></span>
                </div>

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
                            <span className="cartao-numero">{/* numero do exames recentes */}10</span>
                        </div>
                    </div>
                </section>

                {/* tabela com os ultimos exames*/}
                <section className="secao-tabela">
                    <h2 className="titulo-secao">Exames Recentes</h2>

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
                                {/* as linhas da tabela vao entrar aqui */}
                            </tbody>
                        </table>
                    </div>
                </section>
            </main>
        </div>
    );
}