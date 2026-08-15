import React from 'react';
//importa a parada que troca as pagina
import { Link } from 'react-router-dom';
import './style.css';

export default function NovoExame() {
    return (
        <div className="tela-dashboard">
             {/* menu lateral fixo para todas as abas */}
            <aside className="barra-lateral">
                <div className="marca-lateral">
                    <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" />
                    <span className="titulo-lateral">Pneumo<span className="destaque-azul">IA</span></span>
                </div>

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

            {/* conteudo principal da pagina */}
            <main className="conteudo-principal">
                {/* cabecalho com o titulo e o nome de quem ta logado */}
                <header className="cabecalho-novoexame">
                    <h1 className="titulo-pagina">
                        <span className="icone-pulmao"> <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" /></span> Dashboard
                    </h1>
                    <span className="usuario-logado">{/*nome da pessoa logada vai aqui */} Dr.Pessoa aleatoria</span>
                </header>

                {/* card para dados do paciente*/}
                <section className="cartao-formulario">
                    <div className="coluna-paciente">
                        <h2 className="titulo-coluna">Dados paciente</h2>
                        <label className="rotulo-campo">ID paciente</label>
                        <input type="text" className="campo-id-paciente" placeholder="Digite o ID do paciente"
                        />
                    </div>

                    <div className="coluna-imagem">
                        <h2 className="titulo-coluna">Imagem raio-X</h2>
                        <p className="formatos-suportados">Formatos suportados: DCM, PNG, JPG, JPEG</p>

                        <div className="area-upload">
                            <span className="icone-upload"><img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" /></span>
                            <p className="texto-upload-titulo">Upload</p>
                            <p className="texto-upload-sub"> Arraste e solte a imagem aqui <br/> ou clique para selecionar
                            </p>
                        </div>
                        <div className="acoes-formulario">
                            <button className="botao-upload">Upload</button>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}