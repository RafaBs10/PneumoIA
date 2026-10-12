import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import logoPneumoIA from '../../assets/PneumoIA.png';
import './style.css';

export default function LoginPneumoIA() {
    const navegar = useNavigate();
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [erro, setErro] = useState(null);
    const [carregando, setCarregando] = useState(false);

    // Função responsável por autenticar o usuário no Supabase
    async function realizarLogin(evento) {
        evento.preventDefault();
        setErro(null);

        // Validação básica dos campos obrigatórios
        if (!email || !senha) {
            setErro("Preencha email e senha.");
            return;
        }

        setCarregando(true);

        const { data: dadosResposta, error: erroSupabase } = await supabase.auth.signInWithPassword({
            email: email,
            password: senha,
        });

        if (erroSupabase) {
            if (erroSupabase.message.includes('Email not confirmed')) {
                setErro("Confirme seu email antes de fazer login! (Ou desative a confirmação no Supabase)");
            } else if (erroSupabase.message) {
                setErro(erroSupabase.message);
            } else {
                setErro("Credenciais inválidas. Tente novamente.");
            }
        } else {
            navegar('/dashboard');
        }

        setCarregando(false);
    }

    // Define o texto do botão com if/else explícito em vez de operador ternário
    let textoDoBotao = 'ENTRAR';
    if (carregando) {
        textoDoBotao = 'ENTRANDO...';
    }

    return (
        <div className="tela-fundo">
            <header className="cabecalho">
                <img src={logoPneumoIA} alt="Logo PneumoIA" className="logo-img" />
                <h1 className="titulo">Pneumo<span className="destaque-azul">IA</span></h1>
            </header>

            <main className="caixa-login">
                <div className="corpo-azul">
                    <div className="grupo-input">
                        <label>EMAIL:</label>
                        <div className="input-com-icone">
                            <input
                                type="email"
                                placeholder="seuemail@hospital.com"
                                value={email}
                                onChange={function (evento) { setEmail(evento.target.value); }}
                            />
                        </div>
                    </div>

                    <div className="grupo-input">
                        <label>SENHA:</label>
                        <div className="input-com-icone">
                            <input
                                type="password"
                                placeholder="••••••••"
                                value={senha}
                                onChange={function (evento) { setSenha(evento.target.value); }}
                            />
                        </div>
                    </div>

                    {erro && <p style={{ color: '#ffb3b3', marginTop: '10px' }}>{erro}</p>}

                    <div className="rodape-login">
                        <div className="checkboxes">
                            <label><input type="checkbox" /> Lembrar-me</label>
                        </div>

                        <div className="acoes-direita">
                            <a href="#" className="link-esqueci">Esqueci a senha</a>
                            <button className="btn-cadastrar" onClick={realizarLogin} disabled={carregando}>
                                {textoDoBotao}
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