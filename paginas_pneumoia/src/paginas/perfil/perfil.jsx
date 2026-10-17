import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import {
    lerPreferenciasLocais,
    salvarPreferenciasLocais
} from '../../lib/rascunhos';
import { removerExamesExcluidosDaLista } from '../../lib/exames';
import logoPneumoIA from '../../assets/PneumoIA.png';
import '../dashboard/style.css';
import './style.css';

export default function Perfil() {
    const navegar = useNavigate();

    const [usuarioId, setUsuarioId] = useState('');
    const [emailConta, setEmailConta] = useState('');
    const [nomeProfissional, setNomeProfissional] = useState('');
    const [cargoProfissional, setCargoProfissional] = useState('Médico(a)');
    const [registroProfissional, setRegistroProfissional] = useState('');
    const [instituicaoPadrao, setInstituicaoPadrao] = useState('');
    const [setorPadrao, setSetorPadrao] = useState('');
    const [observacaoPadrao, setObservacaoPadrao] = useState('');

    const [senhaAtual, setSenhaAtual] = useState('');
    const [novaSenha, setNovaSenha] = useState('');
    const [confirmarNovaSenha, setConfirmarNovaSenha] = useState('');

    const [totalAnalisados, setTotalAnalisados] = useState(0);
    const [dataUltimoExame, setDataUltimoExame] = useState('Nenhum exame ainda');

    const [carregando, setCarregando] = useState(true);
    const [salvandoDados, setSalvandoDados] = useState(false);
    const [salvandoSenha, setSalvandoSenha] = useState(false);
    const [mensagemSucesso, setMensagemSucesso] = useState('');
    const [mensagemErro, setMensagemErro] = useState('');

    useEffect(function () {
        carregarDadosDoPerfil();
    }, []);

    // pega os dados do usuario logado no supabase e o que ja tiver salvo no navegador
    async function carregarDadosDoPerfil() {
        setCarregando(true);

        const { data: respostaAuth } = await supabase.auth.getUser();
        const usuarioLogado = respostaAuth?.user;

        if (!usuarioLogado) {
            navegar('/login');
            return;
        }

        setUsuarioId(usuarioLogado.id);
        setEmailConta(usuarioLogado.email || '');

        // puxa o que ja estava salvo nas preferencias locais do medico/enfermeiro
        const preferenciasSalvas = lerPreferenciasLocais(usuarioLogado.id, 'medico') || {};

        let nomeInicial = '';
        if (preferenciasSalvas.medicoNome) {
            nomeInicial = preferenciasSalvas.medicoNome;
        } else if (usuarioLogado.user_metadata && usuarioLogado.user_metadata.nome) {
            nomeInicial = usuarioLogado.user_metadata.nome;
        } else if (usuarioLogado.email) {
            nomeInicial = usuarioLogado.email;
        }

        let cargoInicial = 'Médico(a)';
        if (preferenciasSalvas.cargo) {
            cargoInicial = preferenciasSalvas.cargo;
        } else if (usuarioLogado.user_metadata && usuarioLogado.user_metadata.cargo) {
            cargoInicial = usuarioLogado.user_metadata.cargo;
        }

        setNomeProfissional(nomeInicial);
        setCargoProfissional(cargoInicial);
        setRegistroProfissional(preferenciasSalvas.crm || '');
        setInstituicaoPadrao(preferenciasSalvas.instituicao || '');
        setSetorPadrao(preferenciasSalvas.setor || '');
        setObservacaoPadrao(preferenciasSalvas.observacaoPadrao || '');

        // busca quantos exames essa conta ja fez pra mostrar nos cards de cima
        const { data: examesEncontrados } = await supabase
            .from('exames')
            .select('id, data_exame')
            .eq('medico_id', usuarioLogado.id)
            .order('data_exame', { ascending: false });

        if (examesEncontrados) {
            const examesAtivos = removerExamesExcluidosDaLista(usuarioLogado.id, examesEncontrados);
            setTotalAnalisados(examesAtivos.length);

            if (examesAtivos.length > 0 && examesAtivos[0].data_exame) {
                const dataFormatada = new Date(examesAtivos[0].data_exame).toLocaleString('pt-BR');
                setDataUltimoExame(dataFormatada);
            }
        }

        setCarregando(false);
    }

    // salva os dados profissionais pra ja preencher automatico nos proximos laudos em PDF
    async function salvarDadosProfissionais(evento) {
        evento.preventDefault();
        setMensagemErro('');
        setMensagemSucesso('');

        if (!nomeProfissional.trim()) {
            setMensagemErro('Informe seu nome completo antes de salvar.');
            return;
        }

        setSalvandoDados(true);

        try {
            // salva no navegador pra puxar rapido na tela de resultado e no PDF
            salvarPreferenciasLocais(usuarioId, 'medico', {
                medicoNome: nomeProfissional.trim(),
                cargo: cargoProfissional,
                crm: registroProfissional.trim(),
                instituicao: instituicaoPadrao.trim(),
                setor: setorPadrao.trim(),
                observacaoPadrao: observacaoPadrao.trim()
            });

            // atualiza tambem o nome no cadastro do supabase
            await supabase.auth.updateUser({
                data: {
                    nome: nomeProfissional.trim(),
                    cargo: cargoProfissional
                }
            });

            setMensagemSucesso('Dados do perfil salvos! Eles já serão usados automaticamente nos próximos relatórios.');
        } catch (falha) {
            if (falha && falha.message) {
                setMensagemErro(falha.message);
            } else {
                setMensagemErro('Não foi possível salvar os dados do perfil.');
            }
        } finally {
            setSalvandoDados(false);
        }
    }

    // confere a senha antiga primeiro e so depois troca pela senha nova no supabase
    async function atualizarSenhaDaConta(evento) {
        evento.preventDefault();
        setMensagemErro('');
        setMensagemSucesso('');

        if (!senhaAtual || !novaSenha || !confirmarNovaSenha) {
            setMensagemErro('Preencha a senha atual e a nova senha nos campos abaixo para alterar.');
            return;
        }

        if (novaSenha.length < 6) {
            setMensagemErro('A nova senha precisa ter pelo menos 6 caracteres.');
            return;
        }

        if (novaSenha !== confirmarNovaSenha) {
            setMensagemErro('As novas senhas digitadas não são iguais.');
            return;
        }

        if (senhaAtual === novaSenha) {
            setMensagemErro('A nova senha precisa ser diferente da senha atual.');
            return;
        }

        setSalvandoSenha(true);

        try {
            // confere se a senha atual digitada esta certa antes de deixar trocar
            const { error: erroSenhaAtual } = await supabase.auth.signInWithPassword({
                email: emailConta,
                password: senhaAtual
            });

            if (erroSenhaAtual) {
                throw new Error('A senha atual informada está incorreta.');
            }

            const { error: erroUpdateSenha } = await supabase.auth.updateUser({
                password: novaSenha
            });

            if (erroUpdateSenha) {
                throw new Error(erroUpdateSenha.message);
            }

            setSenhaAtual('');
            setNovaSenha('');
            setConfirmarNovaSenha('');
            setMensagemSucesso('Senha alterada com sucesso!');
        } catch (falha) {
            if (falha && falha.message) {
                setMensagemErro(falha.message);
            } else {
                setMensagemErro('Não foi possível alterar a senha. Tente novamente.');
            }
        } finally {
            setSalvandoSenha(false);
        }
    }

    // sai da conta e volta pro login
    async function fazerLogout() {
        await supabase.auth.signOut();
        navegar('/login');
    }

    // monta o prefixo (Dr(a) ou Enf(a)) de acordo com a funcao escolhida
    let prefixoTitulo = 'Dr(a).';
    if (cargoProfissional === 'Enfermeiro(a)') {
        prefixoTitulo = 'Enf(a).';
    } else if (cargoProfissional === 'Técnico(a) em Enfermagem / Radiologia') {
        prefixoTitulo = 'Téc.';
    } else if (cargoProfissional === 'Estudante / Residente') {
        prefixoTitulo = 'Acad.';
    }

    let textoBotaoSalvar = 'Salvar Dados do Perfil';
    if (salvandoDados) {
        textoBotaoSalvar = 'Salvando...';
    }

    let textoBotaoSenha = 'Atualizar Senha';
    if (salvandoSenha) {
        textoBotaoSenha = 'Atualizando...';
    }

    return (
        <div className="tela-dashboard tela-perfil">
            <aside className="barra-lateral">
                <Link to="/dashboard" className="marca-lateral" style={{ textDecoration: 'none' }}>
                    <img src={logoPneumoIA} alt="Logo PneumoIA" className="logo-img-lateral" />
                    <span className="titulo-lateral">Pneumo<span className="destaque-claro">IA</span></span>
                </Link>

                <nav className="menu-lateral">
                    <Link to="/dashboard" className="item-menu">
                        <span className="icone-menu">▦</span> Dashboard
                    </Link>
                    <Link to="/novo-exame" className="item-menu">
                        <span className="icone-menu">+</span> Novo Exame
                    </Link>
                    <Link to="/historico" className="item-menu">
                        <span className="icone-menu">⏱</span> Histórico
                    </Link>
                    <Link to="/perfil" className="item-menu item-menu-ativo">
                        <span className="icone-menu">👤</span> Meu Perfil
                    </Link>
                </nav>
            </aside>

            <main className="conteudo-principal">
                <header className="cabecalho-dashboard">
                    <h1 className="titulo-pagina">
                        <span className="icone-pulmao">
                            <img src={logoPneumoIA} alt="Logo PneumoIA" className="logo-img-lateral" />
                        </span>
                        Meu Perfil Profissional
                    </h1>
                    <div className="area-usuario-header">
                        <span className="usuario-logado">{prefixoTitulo} {nomeProfissional || 'Carregando...'}</span>
                        <button onClick={fazerLogout} className="btn-logout-header" title="Encerrar sessão">
                            Sair
                        </button>
                    </div>
                </header>

                {/* cards de resumo da conta igual no dashboard */}
                <section className="cartoes-resumo" style={{ marginTop: '20px' }}>
                    <div className="cartao">
                        <span className="cartao-icone">👤</span>
                        <div className="cartao-texto">
                            <span className="cartao-label">Função no Sistema</span>
                            <span className="cartao-numero" style={{ fontSize: '20px' }}>{cargoProfissional}</span>
                        </div>
                    </div>

                    <div className="cartao">
                        <span className="cartao-icone">🫁</span>
                        <div className="cartao-texto">
                            <span className="cartao-label">Exames Analisados por Você</span>
                            <span className="cartao-numero">{totalAnalisados}</span>
                        </div>
                    </div>

                    <div className="cartao">
                        <span className="cartao-icone">🕒</span>
                        <div className="cartao-texto">
                            <span className="cartao-label">Último Atendimento</span>
                            <span className="cartao-numero" style={{ fontSize: '16px' }}>{dataUltimoExame}</span>
                        </div>
                    </div>
                </section>

                {mensagemSucesso && (
                    <div className="alerta-perfil-sucesso" role="status">
                        {mensagemSucesso}
                    </div>
                )}

                {mensagemErro && (
                    <div className="alerta-perfil-erro" role="alert">
                        {mensagemErro}
                    </div>
                )}

                {carregando && (
                    <div className="cartao-perfil">
                        <p style={{ color: '#6b7280' }}>Carregando informações do seu perfil...</p>
                    </div>
                )}

                {!carregando && (
                    <div className="grade-perfil">
                        {/* coluna da esquerda: dados profissionais e do laudo */}
                        <form className="cartao-perfil" onSubmit={salvarDadosProfissionais}>
                            <h2 className="titulo-cartao-perfil">Dados do Profissional e Laudo PDF</h2>
                            <p className="subtitulo-cartao-perfil">
                                Essas informações preenchem automaticamente seus relatórios em PDF.
                            </p>

                            <div className="campo-perfil">
                                <label htmlFor="perfil-nome">Nome completo</label>
                                <input
                                    id="perfil-nome"
                                    type="text"
                                    value={nomeProfissional}
                                    maxLength={120}
                                    onChange={function (evento) { setNomeProfissional(evento.target.value); }}
                                    placeholder="Digite seu nome completo"
                                    required
                                />
                            </div>

                            <div className="linha-dupla-perfil">
                                <div className="campo-perfil">
                                    <label htmlFor="perfil-cargo">Cargo / Atuação</label>
                                    <select
                                        id="perfil-cargo"
                                        value={cargoProfissional}
                                        onChange={function (evento) { setCargoProfissional(evento.target.value); }}
                                    >
                                        <option value="Médico(a)">Médico(a)</option>
                                        <option value="Enfermeiro(a)">Enfermeiro(a)</option>
                                        <option value="Técnico(a) em Enfermagem / Radiologia">Técnico(a) em Enfermagem / Radiologia</option>
                                        <option value="Estudante / Residente">Estudante / Residente</option>
                                    </select>
                                </div>

                                <div className="campo-perfil">
                                    <label htmlFor="perfil-registro">Registro (CRM / COREN / Matrícula)</label>
                                    <input
                                        id="perfil-registro"
                                        type="text"
                                        value={registroProfissional}
                                        maxLength={40}
                                        onChange={function (evento) { setRegistroProfissional(evento.target.value); }}
                                        placeholder="Ex.: CRM 123456 / MG ou COREN 654321"
                                    />
                                </div>
                            </div>

                            <div className="linha-dupla-perfil">
                                <div className="campo-perfil">
                                    <label htmlFor="perfil-instituicao">Unidade de Saúde / Hospital</label>
                                    <input
                                        id="perfil-instituicao"
                                        type="text"
                                        value={instituicaoPadrao}
                                        maxLength={120}
                                        onChange={function (evento) { setInstituicaoPadrao(evento.target.value); }}
                                        placeholder="Ex.: UPA Contagem / UBS Centro"
                                    />
                                </div>

                                <div className="campo-perfil">
                                    <label htmlFor="perfil-setor">Setor / Cidade (opcional)</label>
                                    <input
                                        id="perfil-setor"
                                        type="text"
                                        value={setorPadrao}
                                        maxLength={80}
                                        onChange={function (evento) { setSetorPadrao(evento.target.value); }}
                                        placeholder="Ex.: Triagem / Pronto Atendimento"
                                    />
                                </div>
                            </div>

                            <div className="campo-perfil">
                                <label htmlFor="perfil-observacao">Observação padrão para novos laudos (opcional)</label>
                                <textarea
                                    id="perfil-observacao"
                                    rows={3}
                                    value={observacaoPadrao}
                                    maxLength={1000}
                                    onChange={function (evento) { setObservacaoPadrao(evento.target.value); }}
                                    placeholder="Se quiser que um texto padrão já venha escrito nas observações do PDF, digite aqui."
                                />
                            </div>

                            <button
                                type="submit"
                                className="botao-salvar-perfil"
                                disabled={salvandoDados}
                            >
                                {textoBotaoSalvar}
                            </button>
                        </form>

                        {/* coluna da direita: conta e seguranca */}
                        <div className="coluna-lateral-perfil">
                            <div className="cartao-perfil">
                                <h2 className="titulo-cartao-perfil">Dados de Acesso</h2>
                                <div className="campo-perfil">
                                    <label htmlFor="perfil-email">E-mail cadastrado</label>
                                    <input
                                        id="perfil-email"
                                        type="email"
                                        value={emailConta}
                                        disabled
                                    />
                                </div>
                            </div>

                            <form className="cartao-perfil" onSubmit={atualizarSenhaDaConta}>
                                <h2 className="titulo-cartao-perfil">Alterar Senha</h2>
                                <p className="subtitulo-cartao-perfil">
                                    Confirme sua senha atual para definir uma nova senha de acesso.
                                </p>

                                <div className="campo-perfil">
                                    <label htmlFor="perfil-senha-atual">Senha atual</label>
                                    <input
                                        id="perfil-senha-atual"
                                        type="password"
                                        value={senhaAtual}
                                        onChange={function (evento) { setSenhaAtual(evento.target.value); }}
                                        placeholder="Digite sua senha atual"
                                    />
                                </div>

                                <div className="campo-perfil">
                                    <label htmlFor="perfil-nova-senha">Nova senha</label>
                                    <input
                                        id="perfil-nova-senha"
                                        type="password"
                                        value={novaSenha}
                                        onChange={function (evento) { setNovaSenha(evento.target.value); }}
                                        placeholder="Mínimo de 6 caracteres"
                                    />
                                </div>

                                <div className="campo-perfil">
                                    <label htmlFor="perfil-confirmar-senha">Confirmar nova senha</label>
                                    <input
                                        id="perfil-confirmar-senha"
                                        type="password"
                                        value={confirmarNovaSenha}
                                        onChange={function (evento) { setConfirmarNovaSenha(evento.target.value); }}
                                        placeholder="Repita a nova senha"
                                    />
                                </div>

                                <button
                                    type="submit"
                                    className="botao-salvar-perfil botao-secundario-perfil"
                                    disabled={salvandoSenha}
                                >
                                    {textoBotaoSenha}
                                </button>
                            </form>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
