import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom'; 
import { supabase } from '../../lib/supabase';
import './style.css'; 

export default function CadastroPneumoIA() { 
  const navegar = useNavigate();
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');
  const [termos, setTermos] = useState(false);
  const [erro, setErro] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [mostrarModal, setMostrarModal] = useState(false);

  async function handleCadastro(e) {
    e.preventDefault();
    setErro(null);

    if (!nome || !email || !senha || !confirmarSenha) {
      return setErro("Preencha todos os campos.");
    }
    if (senha !== confirmarSenha) {
      return setErro("As senhas não coincidem.");
    }
    if (!termos) {
      return setErro("Você precisa aceitar os Termos de Uso.");
    }

    setCarregando(true);
    
    const { data, error } = await supabase.auth.signUp({
      email: email,
      password: senha,
      options: {
        data: {
          nome: nome
        }
      }
    });

    if (error) {
      setErro(error.message);
    } else {
      setMostrarModal(true);
    }
    setCarregando(false);
  }

  return (
    <div className="tela-fundo">
      
      {/* Modal de Sucesso */}
      {mostrarModal && (
        <div className="modal-overlay">
          <div className="modal-conteudo">
            <div className="icone-sucesso">✔️</div>
            <h2>Cadastro Concluído!</h2>
            <p>Sua conta foi criada com sucesso. Você já pode acessar o sistema.</p>
            <button className="btn-ok-modal" onClick={() => navegar('/login')}>OK</button>
          </div>
        </div>
      )}

      <header className="cabecalho">
        <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img" />
        <h1 className="titulo">Pneumo<span className="destaque-azul">IA</span></h1>
      </header>

      <main className="caixa-azul">
        <div className="grupo-input">
          <label>NOME COMPLETO:</label>
          <div className="input-com-icone">
            <input type="text" placeholder="Seu nome completo" value={nome} onChange={e => setNome(e.target.value)} />
          </div>
        </div>

        <div className="grupo-input">
          <label>EMAIL:</label>
          <div className="input-com-icone">
            <input type="email" placeholder="seuemail@hospital.com" value={email} onChange={e => setEmail(e.target.value)} />
          </div>
        </div>

        <div className="grupo-input">
          <label>SENHA:</label>
          <div className="input-com-icone">
            <input type="password" placeholder="••••••••" value={senha} onChange={e => setSenha(e.target.value)} />
          </div>
        </div>

        <div className="grupo-input">
          <label>CONFIRMAR SENHA:</label>
          <div className="input-com-icone">
            <input type="password" placeholder="••••••••" value={confirmarSenha} onChange={e => setConfirmarSenha(e.target.value)} />
          </div>
        </div>

        {erro && <p style={{color: '#ffb3b3', marginTop: '10px'}}>{erro}</p>}

        <div className="rodape-form">
          <div className="checkboxes">
            <label><input type="checkbox" checked={termos} onChange={e => setTermos(e.target.checked)} /> Termos de Uso</label>
            <label><input type="checkbox" /> Política de Privacidade</label>
          </div>
          <button className="btn-cadastrar" onClick={handleCadastro} disabled={carregando}>
            {carregando ? 'CADASTRANDO...' : 'CADASTRAR'}
          </button>
        </div>
      </main>

      <div className="link-entrar">
        Já tem uma conta? <Link to="/login">Entrar</Link>
      </div>
    </div>
  );
}