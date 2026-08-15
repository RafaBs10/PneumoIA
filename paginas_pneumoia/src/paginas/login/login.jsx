import React from 'react';
//importa a parada que troca as pagina
import { Link } from 'react-router-dom';
import './style.css';

export default function LoginPneumoIA() {

    return (
        <div className="tela-fundo">

            {/* cabecalho igual ao de cadastro */}
            <header className="cabecalho">
                  <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img" />
                <h1 className="titulo">Pneumo<span className="destaque-azul">IA</span></h1>
            </header>

            {/* caixa principal dividida em duas partes */}
            <main className="caixa-login">


                {/* a caixa azul com os capos */}
                <div className="corpo-azul">

                    <div className="grupo-input">
                        <label>EMAIL:</label>
                        <div className="input-com-icone">
                            <input type="email" placeholder="seuemail@hospital.com" />
                        </div>
                    </div>

                    <div className="grupo-input">
                        <label>SENHA:</label>
                        <div className="input-com-icone">
                            <input type="password" placeholder="••••••••" />
                        </div>
                    </div>

                    {/* rodape do login */}
                    <div className="rodape-login">
                        <div className="checkboxes">
                            <label><input type="checkbox" /> Lembrar-me</label>
                        </div>

                        <div className="acoes-direita">
                            <a href="#" className="link-esqueci">Esqueci a senha</a>
                            <button className="btn-cadastrar">ENTRAR</button>
                        </div>
                    </div>

                </div>
            </main>

            {/* link pra caso a pessoa nao tenha cadastro ainda */}
            <div className="link-entrar">
                Não tem uma conta? <Link to="/cadastro">Cadastrar</Link>
            </div>

        </div>
    );
}