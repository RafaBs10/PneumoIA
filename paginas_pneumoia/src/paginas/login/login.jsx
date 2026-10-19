import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { mensagemAutenticacao } from '../../lib/feedback';
import logo from '../../assets/PneumoIA.png';
import '../cadastro/style.css';
import './style.css';

export default function LoginPneumoIA() {
    const navegar = useNavigate();
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [erro, setErro] = useState('');
    const [carregando, setCarregando] = useState(false);
    const mensagem = useRef(null);
    useEffect(() => { if (erro) mensagem.current?.focus(); }, [erro]);

    async function handleLogin(evento) {
        evento.preventDefault();
        if (carregando) return;
        setErro('');
        setCarregando(true);
        try {
            const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
            if (error) setErro(mensagemAutenticacao(error));
            else navegar('/dashboard');
        } catch (falha) { setErro(mensagemAutenticacao(falha)); }
        finally { setCarregando(false); }
    }

    return <div className="tela-fundo">
        <header className="cabecalho">
            <img src={logo} alt="" className="logo-img" />
            <h1 className="titulo">Pneumo<span className="destaque-azul">IA</span></h1>
        </header>
        <main className="caixa-login">
            <h2 className="titulo-autenticacao">Acesse sua conta</h2>
            <p className="descricao-autenticacao">Entre para consultar e organizar seus exames.</p>
            <form onSubmit={handleLogin} aria-busy={carregando}>
                <div className="grupo-input">
                    <label htmlFor="login-email">Email</label>
                    <div className="input-com-icone"><input id="login-email" name="email" type="email" required autoComplete="username"
                        placeholder="seuemail@hospital.com" value={email} onChange={e => setEmail(e.target.value)} disabled={carregando} /></div>
                </div>
                <div className="grupo-input">
                    <label htmlFor="login-senha">Senha</label>
                    <div className="input-com-icone"><input id="login-senha" name="senha" type="password" required autoComplete="current-password"
                        value={senha} onChange={e => setSenha(e.target.value)} disabled={carregando} /></div>
                </div>
                {erro && <p ref={mensagem} className="erro-autenticacao" role="alert" tabIndex={-1}>{erro}</p>}
                <button type="submit" className="btn-cadastrar" disabled={carregando}>{carregando ? 'Entrando…' : 'Entrar'}</button>
            </form>
        </main>
        <p className="link-entrar">Não tem uma conta? <Link to="/cadastro">Cadastrar</Link></p>
    </div>;
}
