import React from 'react';
import { Link, NavLink } from 'react-router-dom';
import logo from '../assets/PneumoIA.png';

// abas principais que ficam na parte de cima da barra lateral
const paginasPrincipais = [
    { rota: '/dashboard', nome: 'Dashboard', icone: '▦' },
    { rota: '/novo-exame', nome: 'Novo exame', icone: '+' },
    { rota: '/historico', nome: 'Histórico', icone: '⏱' }
];

// opcoes de suporte e ajustes que ficam fixas na parte de baixo da barra lateral
const paginasInferiores = [
    { rota: '/configuracoes', nome: 'Configurações', icone: '⚙' },
    { rota: '/ajuda', nome: 'Central de ajuda', icone: '?' }
];

// define a classe do item do menu dependendo se a rota esta aberta ou nao
function obterClasseItemMenu(propriedadesNav) {
    if (propriedadesNav.isActive) {
        return 'item-menu item-menu-ativo';
    }
    return 'item-menu';
}

export default function BarraLateral() {
    return (
        <aside className="barra-lateral">
            <Link to="/dashboard" className="marca-lateral" aria-label="PneumoIA - início">
                <img src={logo} alt="" className="logo-img-lateral" />
                <span className="titulo-lateral">Pneumo<span className="destaque-claro">IA</span></span>
            </Link>

            <nav className="menu-lateral" aria-label="Navegação principal">
                {paginasPrincipais.map(function (item) {
                    return (
                        <NavLink
                            key={item.rota}
                            to={item.rota}
                            className={obterClasseItemMenu}
                        >
                            <span className="icone-menu" aria-hidden="true">{item.icone}</span>
                            <span>{item.nome}</span>
                        </NavLink>
                    );
                })}
            </nav>

            {/* bloco inferior com configuracoes, central de ajuda e selo de conformidade LGPD */}
            <div className="menu-lateral-inferior">
                <nav className="menu-lateral" aria-label="Configurações e suporte">
                    {paginasInferiores.map(function (item) {
                        return (
                            <NavLink
                                key={item.rota}
                                to={item.rota}
                                className={obterClasseItemMenu}
                            >
                                <span className="icone-menu" aria-hidden="true">{item.icone}</span>
                                <span>{item.nome}</span>
                            </NavLink>
                        );
                    })}
                </nav>

                <div className="selo-lgpd-lateral">
                    🔒 Adequado à LGPD (Lei 13.709/18)
                </div>
            </div>
        </aside>
    );
}
