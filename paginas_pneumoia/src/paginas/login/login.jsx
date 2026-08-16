import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import './style.css';

export default function LoginPneumoIA() {
    const navegar = useNavigate();
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [erro, setErro] = useState(null);
    const [carregando, setCarregando] = useState(false);

    async function handleLogin(e) {
        e.preventDefault();
        setErro(null);
        
        if (!email || !senha) {
            return setErro("Preencha email e senha.");
        }

        setCarregando(true);
        const { data, error } = await supabase.auth.signInWithPassword({
            email: email,
            password: senha,
        });

        if (error) {
            // Se for erro de email não confirmado, a mensagem será em inglês, mas ajuda a entender o problema
            if (error.message.includes('Email not confirmed')) {
                setErro("Confirme seu email antes de fazer login! (Ou desative a confirmação no Supabase)");
            } else {
                setErro(error.message || "Credenciais inválidas. Tente novamente.");
            }
        } else {
            navegar('/dashboard');
        }
        setCarregando(false);
    }

    return (
        <div className="tela-fundo">
            <header className="cabecalho">
                  <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img" />
                <h1 className="titulo">Pneumo<span className="destaque-azul">IA</span></h1>
            </header>

            <main className="caixa-login">
                <div className="corpo-azul">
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

                    {erro && <p style={{color: '#ffb3b3', marginTop: '10px'}}>{erro}</p>}

                    <div className="rodape-login">
                        <div className="checkboxes">
                            <label><input type="checkbox" /> Lembrar-me</label>
                        </div>

                        <div className="acoes-direita">
                            <a href="#" className="link-esqueci">Esqueci a senha</a>
                            <button className="btn-cadastrar" onClick={handleLogin} disabled={carregando}>
                                {carregando ? 'ENTRANDO...' : 'ENTRAR'}
                            </button>
                        </div>
                    </div>
                </div>
            </main>

            <div className="link-entrar">
                Não tem uma conta? <Link to="/cadastro">Cadastrar</Link>
            </div>
        </div>
    );
}