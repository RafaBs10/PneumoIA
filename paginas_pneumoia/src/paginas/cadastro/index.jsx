import React from 'react';
//importa a parada que troca as pagina
import { Link } from 'react-router-dom'; 
import './style.css'; 
export default function CadastroPneumoIA() { 

  return (
    <div className="tela-fundo">

      {/* header com logo e nome */}
      <header className="cabecalho">
        <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img" />
        <h1 className="titulo">Pneumo<span className="destaque-azul">IA</span></h1>
      </header>

      {/* caixa azul central */}
      <main className="caixa-azul">

        {/* campo nome */}
        <div className="grupo-input">
          <label>NOME COMPLETO:</label>
          <div className="input-com-icone">
            <input type="text" placeholder="Seu nome completo" />
          </div>
        </div>

        {/* campo email */}
        <div className="grupo-input">
          <label>EMAIL:</label>
          <div className="input-com-icone">
            <input type="email" placeholder="seuemail@hospital.com" />
          </div>
        </div>

        {/* campo senha */}
        <div className="grupo-input">
          <label>SENHA:</label>
          <div className="input-com-icone">
            <input type="password" placeholder="••••••••" />
          </div>
        </div>

        {/* campo confirmar senha */}
        <div className="grupo-input">
          <label>CONFIRMAR SENHA:</label>
          <div className="input-com-icone">
            <input type="password" placeholder="••••••••" />
          </div>
        </div>

        {/* caixinhas e botão */}
        <div className="rodape-form">
          <div className="checkboxes">
            <label><input type="checkbox" /> Termos de Uso</label>
            <label><input type="checkbox" /> Política de Privacidade</label>
          </div>
          <button className="btn-cadastrar">CADASTRAR</button>
        </div>

      </main>

      {/* link pra login */}
      <div className="link-entrar">
        Já tem uma conta? <Link to="/login">Entrar</Link>
      </div>

    </div>
  );
}