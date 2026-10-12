import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import '../dashboard/style.css';
import './style.css';

export default function Resultado() {
    const { state } = useLocation();
    const navegar = useNavigate();
    const [medicoNome, setMedicoNome] = useState('Carregando...');
    const [medicoRelatorio, setMedicoRelatorio] = useState('');
    const [crmRelatorio, setCrmRelatorio] = useState('');
    const [instituicaoRelatorio, setInstituicaoRelatorio] = useState('');
    const [observacoesRelatorio, setObservacoesRelatorio] = useState('');
    const [gerandoPdf, setGerandoPdf] = useState(false);
    const [erroPdf, setErroPdf] = useState('');
    const [statusPdf, setStatusPdf] = useState('');

    useEffect(() => {
        async function obterUsuario() {
            const { data: { user } } = await supabase.auth.getUser();
            if (user) {
                setMedicoNome(user.user_metadata?.nome || user.email);
                setMedicoRelatorio((atual) => atual || user.user_metadata?.nome || '');
            }
        }
        obterUsuario();
    }, []);

    async function handleLogout() {
        await supabase.auth.signOut();
        navegar('/login');
    }

    if (!state || !state.resultado) {
        return (
            <div className="tela-dashboard pagina-resultado">
                <aside className="barra-lateral">
                    <Link to="/dashboard" className="marca-lateral" style={{ textDecoration: 'none' }}>
                        <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" />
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
                    </nav>
                </aside>
                <main className="conteudo-principal" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                    <h2>Nenhum resultado selecionado para exibição.</h2>
                    <p style={{ color: '#6b7280', margin: '12px 0 24px' }}>Selecione um exame no Histórico ou faça uma nova análise.</p>
                    <div style={{ display: 'flex', gap: '12px' }}>
                        <button className="botao-novo-exame" onClick={() => navegar('/novo-exame')}>Fazer Novo Exame</button>
                        <button className="botao-novo-exame" style={{ background: '#4b5563' }} onClick={() => navegar('/historico')}>Ver Histórico</button>
                    </div>
                </main>
            </div>
        );
    }

    const { resultado, previewUrl, idPaciente, nomePaciente, dataExame } = state;

    async function gerarPdf() {
        if (gerandoPdf) return;
        setErroPdf('');
        setStatusPdf('');
        if (!medicoRelatorio.trim()) {
            setErroPdf('Informe o nome do médico nos dados do relatório.');
            return;
        }
        setGerandoPdf(true);
        try {
            const { baixarRelatorioPdf } = await import('../../lib/relatorioPdf.js');
            await baixarRelatorioPdf({
                nomePaciente, idExame: idPaciente, dataExame, resultado,
                imagemUrl: previewUrl, medicoNome: medicoRelatorio,
                crm: crmRelatorio, instituicao: instituicaoRelatorio,
                observacoes: observacoesRelatorio,
            });
            setStatusPdf('PDF gerado. Confira o arquivo nos downloads do navegador.');
        } catch (erro) {
            setErroPdf(erro.message || 'Não foi possível gerar o PDF. Tente novamente.');
        } finally {
            setGerandoPdf(false);
        }
    }

    function textoResultado() {
        if (resultado.resultado === 'NORMAL') return 'Pulmão Normal';
        if (resultado.subtipo) {
            const subtipo = resultado.subtipo.replace('_PNEUMONIA', '').replace('_', ' ');
            return `Suspeita de Pneumonia ${subtipo.charAt(0) + subtipo.slice(1).toLowerCase()}`;
        }
        return 'Suspeita de Pneumonia';
    }

    function corResultado() {
        return resultado.resultado === 'NORMAL' ? '#16a34a' : '#dc2626';
    }

    const confiancaNum = resultado.confianca ? Number(resultado.confianca) : 0;
    const confiancaSubtipoNum = resultado.confianca_subtipo ? Number(resultado.confianca_subtipo) : 0;

    return (
        <div className="tela-dashboard pagina-resultado">
            <aside className="barra-lateral">
                <Link to="/dashboard" className="marca-lateral" style={{ textDecoration: 'none' }}>
                    <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" />
                    <span className="titulo-lateral">Pneumo<span className="destaque-claro">IA</span></span>
                </Link>
                <nav className="menu-lateral">
                    <Link to="/dashboard" className="item-menu">
                        <span className="icone-menu">▦</span>
                        Dashboard
                    </Link>
                    <Link to="/novo-exame" className="item-menu item-menu-ativo">
                        <span className="icone-menu">+</span>
                        Novo Exame
                    </Link>
                    <Link to="/historico" className="item-menu">
                        <span className="icone-menu">⏱</span>
                        Histórico
                    </Link>
                </nav>
            </aside>

            <main className="conteudo-principal">
                <header className="cabecalho-novoexame">
                    <h1 className="titulo-pagina">
                        <span className="icone-pulmao">
                            <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" />
                        </span>
                        Laudo & Resultado do Exame
                    </h1>
                    <div className="area-usuario-header">
                        <span className="usuario-logado">Dr(a). {medicoNome}</span>
                        <button onClick={handleLogout} className="btn-logout-header" title="Encerrar sessão">
                            Sair
                        </button>
                    </div>
                </header>

                <section className="cartao-resultado">
                    <div className="resultado-imagem">
                        <p className="resultado-label-imagem">Visualização Diagnóstica (Raio-X)</p>
                        {previewUrl ? (
                            <img src={previewUrl} alt="Raio-X analisado" className="resultado-xray" />
                        ) : (
                            <div style={{ height: '320px', background: '#000', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', borderRadius: '8px' }}>
                                Imagem indisponível
                            </div>
                        )}
                    </div>

                    <div className="resultado-dados">
                        <div className="resultado-info-paciente">
                            <div className="resultado-info-item">
                                <span className="resultado-info-label">PACIENTE</span>
                                <span className="resultado-info-valor">{nomePaciente || 'Não informado'}</span>
                            </div>
                            <div className="resultado-info-item">
                                <span className="resultado-info-label">ID DO EXAME</span>
                                <span className="resultado-info-valor">{idPaciente || 'Não informado'}</span>
                            </div>
                            <div className="resultado-info-item">
                                <span className="resultado-info-label">DATA DO EXAME</span>
                                <span className="resultado-info-valor">{dataExame || 'Data não registrada'}</span>
                            </div>
                        </div>

                        <div className="resultado-card-ia">
                            <p className="resultado-card-titulo">Diagnóstico da Inteligência Artificial</p>
                            <p className="resultado-card-diagnostico" style={{ color: corResultado() }}>
                                {textoResultado()}
                            </p>
                            <p className="resultado-card-confianca-label">Confiança Geral da Detecção</p>
                            <div className="resultado-barra-container">
                                <div
                                    className="resultado-barra-preenchimento"
                                    style={{
                                        width: `${Math.min(100, Math.max(0, confiancaNum))}%`,
                                        background: corResultado()
                                    }}
                                />
                            </div>
                            <p className="resultado-confianca-valor" style={{ color: corResultado() }}>
                                {confiancaNum ? confiancaNum.toFixed(1) + '%' : 'N/A'}
                            </p>

                            {resultado.subtipo && (
                                <div className="resultado-subtipo">
                                    <p className="resultado-card-confianca-label">Subtipo Identificado: {resultado.subtipo.replace('_PNEUMONIA', '')}</p>
                                    <p className="resultado-confianca-valor" style={{ color: corResultado() }}>
                                        {confiancaSubtipoNum ? confiancaSubtipoNum.toFixed(1) + '%' : ''}
                                    </p>
                                </div>
                            )}
                        </div>

                        <section className="dados-relatorio" aria-labelledby="titulo-dados-relatorio">
                            <h2 id="titulo-dados-relatorio">Dados do relatório</h2>
                            <label htmlFor="relatorio-medico">Nome do médico</label>
                            <input id="relatorio-medico" value={medicoRelatorio} maxLength={120}
                                onChange={(e) => setMedicoRelatorio(e.target.value)} disabled={gerandoPdf}
                                autoComplete="name" required />
                            <label htmlFor="relatorio-crm">CRM / UF (opcional)</label>
                            <input id="relatorio-crm" value={crmRelatorio} maxLength={40}
                                onChange={(e) => setCrmRelatorio(e.target.value)} disabled={gerandoPdf}
                                placeholder="Ex.: 123456 / MG" />
                            <label htmlFor="relatorio-instituicao">Instituição (opcional)</label>
                            <input id="relatorio-instituicao" value={instituicaoRelatorio} maxLength={120}
                                onChange={(e) => setInstituicaoRelatorio(e.target.value)} disabled={gerandoPdf} />
                            <label htmlFor="relatorio-observacoes">Observações médicas (opcional)</label>
                            <textarea id="relatorio-observacoes" value={observacoesRelatorio} maxLength={3000}
                                onChange={(e) => setObservacoesRelatorio(e.target.value)} disabled={gerandoPdf}
                                rows={3} placeholder="Registre suas observações para incluir no PDF." />
                        </section>

                        <div className="resultado-acoes">
                            <button className="botao-novo-exame botao-gerar-pdf" type="button"
                                onClick={gerarPdf} disabled={gerandoPdf || !previewUrl} aria-busy={gerandoPdf}>
                                {gerandoPdf ? 'Gerando PDF...' : 'Gerar PDF'}
                            </button>
                            {!previewUrl && <p className="relatorio-mensagem">A radiografia precisa estar disponível para gerar o PDF.</p>}
                            {erroPdf && <p className="relatorio-mensagem relatorio-erro" role="alert">{erroPdf}</p>}
                            <p className="relatorio-mensagem" role="status" aria-live="polite">{statusPdf}</p>
                            <button className="botao-novo-exame" onClick={function () { navegar('/novo-exame'); }}>
                                + Realizar Novo Exame
                            </button>
                            <button
                                className="botao-novo-exame"
                                style={{ background: '#4b5563' }}
                                onClick={function () { navegar('/historico'); }}
                            >
                                ⏱ Ver no Histórico
                            </button>
                            <button
                                className="botao-novo-exame"
                                style={{ background: 'transparent', border: '1px solid #2f6fe0', color: '#2f6fe0' }}
                                onClick={function () { navegar('/dashboard'); }}
                            >
                                ← Voltar ao Dashboard
                            </button>
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}
