import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { mensagemAutenticacao } from '../../lib/feedback';
import logo from '../../assets/PneumoIA.png';
import './style.css';

export default function CadastroPneumoIA() {
    const navegar = useNavigate();
    const [nome, setNome] = useState('');
    const [email, setEmail] = useState('');
    const [senha, setSenha] = useState('');
    const [confirmarSenha, setConfirmarSenha] = useState('');
    const [erro, setErro] = useState('');
    const [carregando, setCarregando] = useState(false);
    const [sucesso, setSucesso] = useState(null);
    const dialogo = useRef(null);
    const mensagem = useRef(null);
    useEffect(() => { if (erro) mensagem.current?.focus(); }, [erro]);
    useEffect(() => { if (sucesso && !dialogo.current.open) dialogo.current.showModal(); }, [sucesso]);

    async function handleCadastro(evento) {
        evento.preventDefault();
        if (carregando) return;
        setErro('');
        if (!nome.trim()) { setErro('Informe seu nome completo.'); return; }
        if (senha !== confirmarSenha) { setErro('As senhas não coincidem. Confira os dois campos.'); return; }
        setCarregando(true);
        try {
            const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: senha, options: { data: { nome: nome.trim() } } });
            if (error) setErro(mensagemAutenticacao(error, 'cadastrar'));
            else setSucesso({ confirmacao: !data?.session });
        } catch (falha) { setErro(mensagemAutenticacao(falha, 'cadastrar')); }
        finally { setCarregando(false); }
    }
    function continuar() { navegar(sucesso?.confirmacao ? '/login' : '/dashboard'); }

    return <div className="tela-fundo">
        <header className="cabecalho">
            <img src={logo} alt="" className="logo-img" />
            <h1 className="titulo">Pneumo<span className="destaque-azul">IA</span></h1>
        </header>
        <main className="caixa-azul">
            <h2 className="titulo-autenticacao">Crie sua conta</h2>
            <p className="descricao-autenticacao">Informe seus dados para acessar o PneumoIA.</p>
            <form onSubmit={handleCadastro} aria-busy={carregando}>
                <div className="grupo-input">
                    <label htmlFor="cadastro-nome">Nome completo</label>
                    <div className="input-com-icone"><input id="cadastro-nome" name="nome" type="text" required autoComplete="name"
                        value={nome} onChange={e => setNome(e.target.value)} disabled={carregando} /></div>
                </div>
                <div className="grupo-input">
                    <label htmlFor="cadastro-email">Email</label>
                    <div className="input-com-icone"><input id="cadastro-email" name="email" type="email" required autoComplete="email"
                        placeholder="seuemail@hospital.com" value={email} onChange={e => setEmail(e.target.value)} disabled={carregando} /></div>
                </div>
                <div className="grupo-input">
                    <label htmlFor="cadastro-senha">Senha</label>
                    <div className="input-com-icone"><input id="cadastro-senha" name="senha" type="password" required autoComplete="new-password"
                        value={senha} onChange={e => setSenha(e.target.value)} disabled={carregando} /></div>
                </div>
                <div className="grupo-input">
                    <label htmlFor="cadastro-confirmacao">Confirmar senha</label>
                    <div className="input-com-icone"><input id="cadastro-confirmacao" name="confirmarSenha" type="password" required autoComplete="new-password"
                        value={confirmarSenha} onChange={e => setConfirmarSenha(e.target.value)} disabled={carregando} aria-invalid={Boolean(erro && senha !== confirmarSenha)} /></div>
                </div>
                {erro && <p ref={mensagem} className="erro-autenticacao" role="alert" tabIndex={-1}>{erro}</p>}
                <button type="submit" className="btn-cadastrar" disabled={carregando}>{carregando ? 'Criando conta…' : 'Cadastrar'}</button>
            </form>
        </main>
        <p className="link-entrar">Já tem uma conta? <Link to="/login">Entrar</Link></p>
        {sucesso && <dialog ref={dialogo} className="modal-conteudo" aria-labelledby="cadastro-sucesso" aria-describedby="cadastro-confirmar"
            onCancel={evento => { evento.preventDefault(); continuar(); }}>
            <h2 id="cadastro-sucesso">Conta criada</h2>
            <p id="cadastro-confirmar">{sucesso.confirmacao ? 'Confira seu email e use o link recebido para confirmar a conta. Depois, entre com seu email e senha.' : 'Sua conta está pronta. Você já pode acessar seus exames.'}</p>
            <button type="button" className="btn-ok-modal" onClick={continuar} autoFocus>{sucesso.confirmacao ? 'Ir para o login' : 'Acessar o sistema'}</button>
        </dialog>}
    </div>;
}
