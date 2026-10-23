import { comPrazo } from '../../lib/feedback';
import BarraLateral from '../../componentes/BarraLateral';
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import {
    lerPreferenciasLocais,
    salvarPreferenciasLocais,
    limparRascunhoNovo
} from '../../lib/rascunhos';
import { removerExamesExcluidosDaLista } from '../../lib/exames';
import logoPneumoIA from '../../assets/PneumoIA.png';
import '../dashboard/style.css';
import './style.css';

export default function Configuracoes() {
    const navegar = useNavigate();

    // controla qual aba esta selecionada no topo do cartao
    const [abaAtiva, setAbaAtiva] = useState('profissional');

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
    const [dataUltimoExame, setDataUltimoExame] = useState('Nenhum exame registrado');

    const [carregando, setCarregando] = useState(true);
    const [erroCarregamento, setErroCarregamento] = useState('');
    const [salvandoDados, setSalvandoDados] = useState(false);
    const [salvandoSenha, setSalvandoSenha] = useState(false);
    const [mensagemSucesso, setMensagemSucesso] = useState('');
    const [mensagemErro, setMensagemErro] = useState('');

    // carrega os dados do usuario logado e as preferencias salvas
    const carregarConfiguracoes = useCallback(async function () {
        setCarregando(true);
        setErroCarregamento('');
        try {
            const { data: respostaAuth, error: erroAuth } = await comPrazo(
                supabase.auth.getUser(),
                'Não foi possível verificar sua conta.'
            );
            if (erroAuth) {
                throw erroAuth;
            }
            const usuarioLogado = respostaAuth?.user;

            if (!usuarioLogado) {
                navegar('/login');
                return;
            }

            setUsuarioId(usuarioLogado.id);
            setEmailConta(usuarioLogado.email || '');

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

            const { data: examesEncontrados, error: erroConsulta } = await comPrazo(
                supabase
                    .from('exames')
                    .select('id, data_exame')
                    .eq('medico_id', usuarioLogado.id)
                    .order('data_exame', { ascending: false }),
                'A consulta dos exames demorou mais que o esperado.'
            );
            if (erroConsulta) {
                throw erroConsulta;
            }

            if (examesEncontrados) {
                const examesAtivos = removerExamesExcluidosDaLista(usuarioLogado.id, examesEncontrados);
                setTotalAnalisados(examesAtivos.length);

                if (examesAtivos.length > 0 && examesAtivos[0].data_exame) {
                    const dataFormatada = new Date(examesAtivos[0].data_exame).toLocaleString('pt-BR');
                    setDataUltimoExame(dataFormatada);
                }
            }
        } catch {
            setErroCarregamento('Não foi possível carregar as configurações. Confira sua conexão e tente novamente.');
        } finally {
            setCarregando(false);
        }
    }, [navegar]);

    useEffect(function () {
        carregarConfiguracoes();
    }, [carregarConfiguracoes]);

    function trocarAba(nomeAba) {
        setAbaAtiva(nomeAba);
        setMensagemErro('');
        setMensagemSucesso('');
    }

    function obterClasseAba(nomeAba) {
        if (abaAtiva === nomeAba) {
            return 'item-aba-config item-aba-config-ativa';
        }
        return 'item-aba-config';
    }

    // salva os dados profissionais e padroes de laudo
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
            const { error: erroAtualizacao } = await comPrazo(
                supabase.auth.updateUser({
                    data: { nome: nomeProfissional.trim(), cargo: cargoProfissional }
                }),
                'A atualização da conta demorou mais que o esperado.'
            );
            if (erroAtualizacao) {
                throw new Error('Não foi possível atualizar as configurações. Confira sua conexão e tente novamente.');
            }

            salvarPreferenciasLocais(usuarioId, 'medico', {
                medicoNome: nomeProfissional.trim(),
                cargo: cargoProfissional,
                crm: registroProfissional.trim(),
                instituicao: instituicaoPadrao.trim(),
                setor: setorPadrao.trim(),
                observacaoPadrao: observacaoPadrao.trim()
            });

            setMensagemSucesso('Configurações salvas com sucesso.');
        } catch (falha) {
            if (falha && falha.message) {
                setMensagemErro(falha.message);
            } else {
                setMensagemErro('Não foi possível salvar as configurações.');
            }
        } finally {
            setSalvandoDados(false);
        }
    }

    // valida a senha atual e grava a nova senha no supabase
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
            setMensagemSucesso('Senha alterada com sucesso.');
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

    // limpa rascunhos e preferencias locais da maquina
    async function limparDadosLocaisDoNavegador() {
        const confirmou = window.confirm(
            'Deseja limpar os rascunhos de exames e preferências salvos localmente neste navegador? Seus exames já salvos no banco de dados continuarão seguros.'
        );
        if (!confirmou) {
            return;
        }

        setMensagemErro('');
        setMensagemSucesso('');

        try {
            if (usuarioId) {
                await limparRascunhoNovo(usuarioId);
            }

            const chavesParaRemover = [];
            for (let i = 0; i < window.localStorage.length; i++) {
                const chave = window.localStorage.key(i);
                if (chave && chave.startsWith('pneumoia:')) {
                    chavesParaRemover.push(chave);
                }
            }

            for (let j = 0; j < chavesParaRemover.length; j++) {
                window.localStorage.removeItem(chavesParaRemover[j]);
            }

            setRegistroProfissional('');
            setInstituicaoPadrao('');
            setSetorPadrao('');
            setObservacaoPadrao('');
            setMensagemSucesso('Dados e rascunhos locais deste navegador foram removidos.');
        } catch {
            setMensagemErro('Não foi possível limpar todos os dados locais deste navegador.');
        }
    }

    async function fazerLogout() {
        await supabase.auth.signOut();
        navegar('/login');
    }

    let prefixoTitulo = 'Dr(a).';
    if (cargoProfissional === 'Enfermeiro(a)') {
        prefixoTitulo = 'Enf(a).';
    } else if (cargoProfissional === 'Técnico(a) em Enfermagem / Radiologia') {
        prefixoTitulo = 'Téc.';
    } else if (cargoProfissional === 'Estudante / Residente') {
        prefixoTitulo = 'Acad.';
    }

    let textoBotaoSalvar = 'Salvar configurações';
    if (salvandoDados) {
        textoBotaoSalvar = 'Salvando...';
    }

    let textoBotaoSenha = 'Atualizar senha';
    if (salvandoSenha) {
        textoBotaoSenha = 'Atualizando...';
    }

    return (
        <div className="tela-dashboard tela-perfil">
            <BarraLateral />

            <main className="conteudo-principal">
                <header className="cabecalho-dashboard">
                    <h1 className="titulo-pagina">
                        <span className="icone-pulmao">
                            <img src={logoPneumoIA} alt="Logo PneumoIA" className="logo-img-lateral" />
                        </span>
                        Configurações
                    </h1>
                    <div className="area-usuario-header">
                        <span className="usuario-logado">{prefixoTitulo} {nomeProfissional || 'Carregando...'}</span>
                        <button onClick={fazerLogout} className="btn-logout-header" title="Encerrar sessão">
                            Sair
                        </button>
                    </div>
                </header>

                <div className="topo-config">
                    <p className="subtitulo-config">
                        Gerencie sua identificação profissional, os padrões dos relatórios em PDF e a segurança da sua conta.
                    </p>
                </div>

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

                {erroCarregamento && (
                    <section className="estado-dados">
                        <p role="alert">{erroCarregamento}</p>
                        <button type="button" className="btn-ver-laudo" onClick={carregarConfiguracoes}>
                            Tentar novamente
                        </button>
                    </section>
                )}

                {carregando && (
                    <div className="cartao-config">
                        <p className="config-carregando">Carregando configurações...</p>
                    </div>
                )}

                {!carregando && !erroCarregamento && (
                    <div className="cartao-config">
                        {/* barra de abas simples integrada no topo do cartao */}
                        <div className="barra-abas-config" role="tablist">
                            <button
                                type="button"
                                role="tab"
                                aria-selected={abaAtiva === 'profissional'}
                                className={obterClasseAba('profissional')}
                                onClick={function () { trocarAba('profissional'); }}
                            >
                                Dados profissionais
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={abaAtiva === 'laudos'}
                                className={obterClasseAba('laudos')}
                                onClick={function () { trocarAba('laudos'); }}
                            >
                                Laudos em PDF
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={abaAtiva === 'senha'}
                                className={obterClasseAba('senha')}
                                onClick={function () { trocarAba('senha'); }}
                            >
                                Alterar senha
                            </button>
                            <button
                                type="button"
                                role="tab"
                                aria-selected={abaAtiva === 'conta'}
                                className={obterClasseAba('conta')}
                                onClick={function () { trocarAba('conta'); }}
                            >
                                Conta e navegador
                            </button>
                        </div>

                        {/* ABA 1: DADOS PROFISSIONAIS */}
                        {abaAtiva === 'profissional' && (
                            <form className="corpo-aba-config" onSubmit={salvarDadosProfissionais}>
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
                                            placeholder="Ex: CRM 123456"
                                        />
                                    </div>
                                </div>

                                <div className="acoes-secao-config">
                                    <button type="submit" className="botao-salvar-perfil" disabled={salvandoDados}>
                                        {textoBotaoSalvar}
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* ABA 2: LAUDOS EM PDF */}
                        {abaAtiva === 'laudos' && (
                            <form className="corpo-aba-config" onSubmit={salvarDadosProfissionais}>
                                <div className="linha-dupla-perfil">
                                    <div className="campo-perfil">
                                        <label htmlFor="perfil-instituicao">Unidade de Saúde / Hospital</label>
                                        <input
                                            id="perfil-instituicao"
                                            type="text"
                                            value={instituicaoPadrao}
                                            maxLength={120}
                                            onChange={function (evento) { setInstituicaoPadrao(evento.target.value); }}
                                            placeholder="Ex: UPA Contagem / Hospital Municipal"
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
                                            placeholder="Ex: Triagem / Radiologia"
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
                                        placeholder="Texto padrão para iniciar o campo de observações dos relatórios em PDF."
                                    />
                                </div>

                                <div className="acoes-secao-config">
                                    <button type="submit" className="botao-salvar-perfil" disabled={salvandoDados}>
                                        {textoBotaoSalvar}
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* ABA 3: ALTERAR SENHA */}
                        {abaAtiva === 'senha' && (
                            <form className="corpo-aba-config" onSubmit={atualizarSenhaDaConta}>
                                <div className="linha-tripla-perfil">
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
                                </div>

                                <div className="acoes-secao-config">
                                    <button type="submit" className="botao-salvar-perfil" disabled={salvandoSenha}>
                                        {textoBotaoSenha}
                                    </button>
                                </div>
                            </form>
                        )}

                        {/* ABA 4: CONTA E NAVEGADOR */}
                        {abaAtiva === 'conta' && (
                            <div className="corpo-aba-config">
                                <div className="linha-tripla-perfil">
                                    <div className="campo-perfil">
                                        <label htmlFor="perfil-email">E-mail de acesso</label>
                                        <input
                                            id="perfil-email"
                                            type="email"
                                            value={emailConta}
                                            disabled
                                        />
                                    </div>

                                    <div className="campo-perfil">
                                        <label>Exames analisados</label>
                                        <input
                                            type="text"
                                            value={String(totalAnalisados)}
                                            disabled
                                        />
                                    </div>

                                    <div className="campo-perfil">
                                        <label>Último atendimento</label>
                                        <input
                                            type="text"
                                            value={dataUltimoExame}
                                            disabled
                                        />
                                    </div>
                                </div>

                                <div className="acoes-secao-config">
                                    <button
                                        type="button"
                                        className="botao-limpar-local"
                                        onClick={limparDadosLocaisDoNavegador}
                                    >
                                        Limpar dados locais deste navegador
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}
