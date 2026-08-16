import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import '../dashboard/style.css';
import './style.css';

export default function Historico() {
    const [busca, setBusca] = useState('');

    // Futuramente, estes dados serão recebidos do backend.
    const exames = [
        {
            paciente: 'Ana Maria Silva',
            id: 'TX-9021',
            dataHora: '24/05/2026 14:30',
            resultado: 'Normal',
            confianca: 85
        },
        {
            paciente: 'João Pedro Santos',
            id: 'TX-9022',
            dataHora: '24/05/2026 11:15',
            resultado: 'Suspeito',
            confianca: 92
        },
        {
            paciente: 'Carlos Eduardo Lima',
            id: 'TX-9023',
            dataHora: '23/05/2026 16:40',
            resultado: 'Crítico',
            confianca: 72
        },
        {
            paciente: 'Mariana Costa',
            id: 'TX-9024',
            dataHora: '23/05/2026 10:20',
            resultado: 'Normal',
            confianca: 89
        },
        {
            paciente: 'Roberto Almeida',
            id: 'TX-9025',
            dataHora: '22/05/2026 15:10',
            resultado: 'Suspeito',
            confianca: 64
        }
    ];

    const textoBusca = busca.trim().toLowerCase();
    const examesFiltrados = exames.filter(function (exame) {
        return exame.paciente.toLowerCase().includes(textoBusca)
            || exame.id.toLowerCase().includes(textoBusca);
    });

    const totalExames = exames.length;
    const resultadosNormais = exames.filter(function (exame) {
        return exame.resultado === 'Normal';
    }).length;
    const examesComSuspeita = exames.filter(function (exame) {
        return exame.resultado === 'Suspeito' || exame.resultado === 'Crítico';
    }).length;

    function classeResultado(resultado) {
        return `resultado resultado-${resultado.toLowerCase().replace('í', 'i')}`;
    }

    return (
        <div className="tela-dashboard tela-historico">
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
                    <span className="usuario-logado">Dr.Pessoa aleatoria</span>
                </header>

                <section className="topo-historico">
                    <input
                        type="search"
                        className="campo-busca-historico"
                        placeholder="Buscar por paciente ou ID do exame"
                        aria-label="Buscar por paciente ou ID do exame"
                        value={busca}
                        onChange={function (evento) { setBusca(evento.target.value); }}
                    />

                    <Link to="/novo-exame" className="botao-novo-exame-historico">
                        Novo Exame
                    </Link>
                </section>

                <section className="cartao-tabela-historico">
                    {examesFiltrados.length > 0 ? (
                        <div className="rolagem-tabela-historico">
                            <table className="tabela-historico">
                                <thead>
                                    <tr>
                                        <th>Paciente</th>
                                        <th>ID do Exame</th>
                                        <th>Data e Hora</th>
                                        <th>Resultado IA</th>
                                        <th>Confiança</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {examesFiltrados.map(function (exame) {
                                        return (
                                            <tr key={exame.id}>
                                                <td>{exame.paciente}</td>
                                                <td>{exame.id}</td>
                                                <td>{exame.dataHora}</td>
                                                <td>
                                                    <span className={classeResultado(exame.resultado)}>
                                                        {exame.resultado}
                                                    </span>
                                                </td>
                                                <td>{exame.confianca}%</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="mensagem-sem-exames">Nenhum exame encontrado</p>
                    )}
                </section>

                <section className="resumo-historico">
                    <div className="cartao-resumo-historico">
                        <span className="rotulo-resumo-historico">Total de Exames</span>
                        <span className="numero-resumo-historico">{totalExames}</span>
                    </div>

                    <div className="cartao-resumo-historico">
                        <span className="rotulo-resumo-historico">Resultados Normais</span>
                        <span className="numero-resumo-historico">{resultadosNormais}</span>
                    </div>

                    <div className="cartao-resumo-historico">
                        <span className="rotulo-resumo-historico">Exames com Suspeita</span>
                        <span className="numero-resumo-historico">{examesComSuspeita}</span>
                    </div>
                </section>
            </main>
        </div>
    );
}
