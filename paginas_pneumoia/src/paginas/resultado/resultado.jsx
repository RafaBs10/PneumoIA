import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import './style.css';

export default function Resultado() {
    const { state } = useLocation();
    const navegar = useNavigate();

    if (!state) {
        navegar('/novo-exame');
        return null;
    }

    const { resultado, previewUrl, idPaciente, nomePaciente, dataExame } = state;

    function textoResultado() {
        if (resultado.resultado === 'NORMAL') return 'Pulmão Normal';
        if (resultado.subtipo) {
            const subtipo = resultado.subtipo.replace('_PNEUMONIA', '').replace('_', ' ');
            return `Suspeita de Pneumonia ${subtipo.charAt(0) + subtipo.slice(1).toLowerCase()}`;
        }
        return 'Suspeita de Pneumonia';
    }

    function corResultado() {
        return resultado.resultado === 'NORMAL' ? '#16a34a' : '#dc2626';
    }

    return (
        <div className="tela-dashboard">
            <aside className="barra-lateral">
                <Link to="/dashboard" className="marca-lateral" style={{ textDecoration: 'none' }}>
                    <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" />
                    <span className="titulo-lateral">Pneumo<span className="destaque-azul">IA</span></span>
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
                        Resultado da Análise Digital
                    </h1>
                    <span className="usuario-logado">Dr. Pessoa aleatória</span>
                </header>

                <section className="cartao-resultado">
                    <div className="resultado-imagem">
                        <p className="resultado-label-imagem">Visualização Diagnóstica</p>
                        <img src={previewUrl} alt="Raio-X analisado" className="resultado-xray" />
                    </div>

                    <div className="resultado-dados">
                        <div className="resultado-info-paciente">
                            <div className="resultado-info-item">
                                <span className="resultado-info-label">PACIENTE</span>
                                <span className="resultado-info-valor">{nomePaciente || 'Não informado'}</span>
                            </div>
                            <div className="resultado-info-item">
                                <span className="resultado-info-label">ID DO EXAME</span>
                                <span className="resultado-info-valor">{idPaciente || 'Não informado'}</span>
                            </div>
                            <div className="resultado-info-item">
                                <span className="resultado-info-label">DATA DO EXAME</span>
                                <span className="resultado-info-valor">{dataExame}</span>
                            </div>
                        </div>

                        <div className="resultado-card-ia">
                            <p className="resultado-card-titulo">Resultado da IA</p>
                            <p className="resultado-card-diagnostico" style={{ color: corResultado() }}>
                                {textoResultado()}
                            </p>
                            <p className="resultado-card-confianca-label">Confiança da Análise</p>
                            <div className="resultado-barra-container">
                                <div
                                    className="resultado-barra-preenchimento"
                                    style={{
                                        width: `${resultado.confianca}%`,
                                        background: corResultado()
                                    }}
                                />
                            </div>
                            <p className="resultado-confianca-valor" style={{ color: corResultado() }}>
                                {resultado.confianca}%
                            </p>
                            {resultado.subtipo && (
                                <div className="resultado-subtipo">
                                    <p className="resultado-card-confianca-label">Confiança do Subtipo</p>
                                    <p className="resultado-confianca-valor" style={{ color: corResultado() }}>
                                        {resultado.confianca_subtipo}%
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="resultado-acoes">
                            <button className="botao-novo-exame" onClick={function () { navegar('/novo-exame'); }}>
                                Novo Exame
                            </button>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}