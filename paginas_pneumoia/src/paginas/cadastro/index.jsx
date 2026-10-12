import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import logoPneumoIA from '../../assets/PneumoIA.png';
import './style.css';

export default function CadastroPneumoIA() {
    const navegar = useNavigate();
    const [nome, setNome] = useState('');
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [confirmarSenha, setConfirmarSenha] = useState('');
    const [termosAceitos, setTermosAceitos] = useState(false);
    const [erro, setErro] = useState(null);
    const [carregando, setCarregando] = useState(false);
    const [mostrarModalSucesso, setMostrarModalSucesso] = useState(false);

    // Função responsável por cadastrar uma nova conta no Supabase
    async function realizarCadastro(evento) {
        evento.preventDefault();
        setErro(null);

        // Validação detalhada de cada campo
        if (!nome || !email || !senha || !confirmarSenha) {
            setErro("Preencha todos os campos obrigatórios.");
            return;
        }

        if (senha !== confirmarSenha) {
            setErro("As senhas não coincidem. Digite novamente.");
            return;
        }

        if (!termosAceitos) {
            setErro("Você precisa aceitar os Termos de Uso para prosseguir.");
            return;
        }

        setCarregando(true);

        const { data: dadosResposta, error: erroSupabase } = await supabase.auth.signUp({
            email: email,
            password: senha,
            options: {
                data: {
                    nome: nome
                }
            }
        });

        if (erroSupabase) {
            setErro(erroSupabase.message);
        } else {
            setMostrarModalSucesso(true);
        }

        setCarregando(false);
    }

    // Texto descritivo do botão sem uso de operador ternário inline
    let textoDoBotao = 'CADASTRAR';
    if (carregando) {
        textoDoBotao = 'CADASTRANDO...';
    }

    return (
        <div className="tela-fundo">
            {/* Modal exibido quando o cadastro é concluído com sucesso */}
            {mostrarModalSucesso && (
                <div className="modal-overlay">
                    <div className="modal-conteudo">
                        <div className="icone-sucesso">✔️</div>
                        <h2>Cadastro Concluído!</h2>
                        <p>Sua conta foi criada com sucesso. Você já pode acessar o sistema.</p>
                        <button className="btn-ok-modal" onClick={function () { navegar('/login'); }}>
                            OK
                        </button>
                    </div>
                </div>
            )}

            <header className="cabecalho">
                <img src={logoPneumoIA} alt="Logo PneumoIA" className="logo-img" />
                <h1 className="titulo">Pneumo<span className="destaque-azul">IA</span></h1>
            </header>

            <main className="caixa-azul">
                <div className="grupo-input">
                    <label>NOME COMPLETO:</label>
                    <div className="input-com-icone">
                        <input
                            type="text"
                            placeholder="Seu nome completo"
                            value={nome}
                            onChange={function (evento) { setNome(evento.target.value); }}
                        />
                    </div>
                </div>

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

                <div className="grupo-input">
                    <label>CONFIRMAR SENHA:</label>
                    <div className="input-com-icone">
                        <input
                            type="password"
                            placeholder="••••••••"
                            value={confirmarSenha}
                            onChange={function (evento) { setConfirmarSenha(evento.target.value); }}
                        />
                    </div>
                </div>

                {erro && <p style={{ color: '#ffb3b3', marginTop: '10px' }}>{erro}</p>}

                <div className="rodape-form">
                    <div className="checkboxes">
                        <label>
                            <input
                                type="checkbox"
                                checked={termosAceitos}
                                onChange={function (evento) { setTermosAceitos(evento.target.checked); }}
                            />{' '}
                            Termos de Uso
                        </label>
                        <label>
                            <input type="checkbox" /> Política de Privacidade
                        </label>
                    </div>
                    <button className="btn-cadastrar" onClick={realizarCadastro} disabled={carregando}>
                        {textoDoBotao}
                    </button>
                </div>
            </main>

            <div className="link-entrar">
                Já tem uma conta? <Link to="/login">Entrar</Link>
            </div>
        </div>
    );
}