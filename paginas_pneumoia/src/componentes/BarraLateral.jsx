import { Link, NavLink } from 'react-router-dom';
import logo from '../assets/PneumoIA.png';

const paginas = [
    ['/dashboard', 'Dashboard'], ['/novo-exame', 'Novo exame'],
    ['/historico', 'Histórico'], ['/perfil', 'Meu perfil'],
];

export default function BarraLateral() {
    return <aside className="barra-lateral">
        <Link to="/dashboard" className="marca-lateral" aria-label="PneumoIA - início">
            <img src={logo} alt="" className="logo-img-lateral" />
            <span className="titulo-lateral">Pneumo<span className="destaque-claro">IA</span></span>
        </Link>
        <nav className="menu-lateral" aria-label="Navegação principal">
            {paginas.map(([rota, nome]) => <NavLink key={rota} to={rota}
                className={({ isActive }) => `item-menu${isActive ? ' item-menu-ativo' : ''}`}>{nome}</NavLink>)}
        </nav>
    </aside>;
}
