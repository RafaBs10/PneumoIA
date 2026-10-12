import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { dadosResultado, filtrarExames } from '../../lib/exames';
import { guardarResultado, lerRelatorioLocal } from '../../lib/rascunhos';
import '../dashboard/style.css';
import './style.css';

export default function Historico() {
    const [busca, setBusca] = useState('');
    const [exames, setExames] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [medicoNome, setMedicoNome] = useState('Carregando...');
    const [usuarioId, setUsuarioId] = useState('');
    const [filtroResultado, setFiltroResultado] = useState('');
    const [dataInicio, setDataInicio] = useState('');
    const [dataFim, setDataFim] = useState('');
    const [pdfEmGeracao, setPdfEmGeracao] = useState(null);
    const [erro, setErro] = useState('');
    const [mensagem, setMensagem] = useState('');
    const navegar = useNavigate();

    useEffect(() => {
        let ativo = true;
        async function carregarDados() {
        setCarregando(true);
        setErro('');
        try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!ativo) return;

        if (!user) {
            navegar('/login');
            return;
        }

        setMedicoNome(user.user_metadata?.nome || user.email);
        setUsuarioId(user.id);

        const { data, error } = await supabase
            .from('exames')
            .select('*')
            .eq('medico_id', user.id)
            .order('data_exame', { ascending: false });

        if (!ativo) return;
        if (error) throw new Error('Não foi possível carregar o histórico. Confira sua conexão e atualize a página.');
        if (data) {
            setExames(data);
        }
        } catch (falha) {
            if (ativo) setErro(falha.message || 'Não foi possível carregar o histórico.');
        } finally { if (ativo) setCarregando(false); }
        }
        carregarDados();
        return () => { ativo = false; };
    }, [navegar]);

    async function handleLogout() {
        await supabase.auth.signOut();
        navegar('/login');
    }

    function classeResultado(resultado) {
        if (!resultado) return 'resultado';
        const res = resultado.toUpperCase();
        if (res === 'NORMAL') return 'resultado resultado-normal';
        if (res === 'PNEUMONIA') return 'resultado resultado-critico';
        return 'resultado resultado-suspeito';
    }

    async function verLaudo(exame) {
        const dados = dadosResultado(exame);
        try { await guardarResultado(usuarioId, dados); }
        catch { /* A tela de resultado mostrará se o navegador não permite preservar dados. */ }
        navegar(`/resultado?exame=${encodeURIComponent(dados.chaveExame)}`, { state: dados });
    }

    async function baixarPdf(exame) {
        if (pdfEmGeracao !== null) return;
        setPdfEmGeracao(exame.id);
        setErro('');
        setMensagem('');
        try {
            const campos = lerRelatorioLocal(usuarioId, exame.imagem_url || String(exame.id)) || {};
            const { baixarRelatorioPdf } = await import('../../lib/relatorioPdf.js');
            const dados = dadosResultado(exame);
            await baixarRelatorioPdf({ nomePaciente: dados.nomePaciente, idExame: dados.idPaciente,
                dataExame: dados.dataExame, resultado: dados.resultado, imagemUrl: dados.previewUrl,
                medicoNome: campos.medicoNome || (medicoNome.includes('@') ? '' : medicoNome),
                crm: campos.crm, instituicao: campos.instituicao, observacoes: campos.observacoes });
            setMensagem(`PDF do exame ${dados.idPaciente || exame.id} gerado.`);
        } catch (falha) { setErro(falha.message || 'Não foi possível gerar o PDF. Abra o laudo e tente novamente.'); }
        finally { setPdfEmGeracao(null); }
    }

    const periodoInvalido = dataInicio && dataFim && dataInicio > dataFim;
    const filtrosAtivos = busca || filtroResultado || dataInicio || dataFim;
    const examesFiltrados = periodoInvalido ? [] : filtrarExames(exames, {
        busca, resultado: filtroResultado, inicio: dataInicio, fim: dataFim,
    });

    const totalExames = exames.length;
    const resultadosNormais = exames.filter(function (exame) {
        return (exame.resultado_ia || '').toUpperCase() === 'NORMAL';
    }).length;
    const examesComSuspeita = exames.filter(function (exame) {
        return (exame.resultado_ia || '').toUpperCase() === 'PNEUMONIA';
    }).length;

    return (
        <div className="tela-dashboard tela-historico">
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

                    <Link to="/novo-exame" className="item-menu">
                        <span className="icone-menu">+</span>
                        Novo Exame
                    </Link>

                    <Link to="/historico" className="item-menu item-menu-ativo">
                        <span className="icone-menu">⏱</span>
                        Histórico
                    </Link>
                </nav>
            </aside>

            <main className="conteudo-principal">
                <header className="cabecalho-historico">
                    <h1 className="titulo-pagina">
                        <span className="icone-pulmao">
                            <img src="src/assets/PneumoIA.png" alt="Logo PneumoIA" className="logo-img-lateral" />
                        </span>
                        Histórico de Exames
                    </h1>
                    <div className="area-usuario-header">
                        <span className="usuario-logado">Dr(a). {medicoNome}</span>
                        <button onClick={handleLogout} className="btn-logout-header" title="Encerrar sessão">
                            Sair
                        </button>
                    </div>
                </header>

                <section className="topo-historico">
                    <input
                        type="search"
                        className="campo-busca-historico"
                        placeholder="Buscar por paciente, ID do exame ou resultado..."
                        aria-label="Buscar por paciente, ID do exame ou resultado"
                        value={busca}
                        onChange={function (evento) { setBusca(evento.target.value); }}
                    />

                    <Link to="/novo-exame" className="botao-novo-exame-historico">
                        + Novo Exame
                    </Link>
                </section>

                <section className="filtros-historico" aria-label="Filtros do histórico">
                    <div className="filtro-historico">
                        <label htmlFor="historico-resultado">Resultado</label>
                        <select id="historico-resultado" value={filtroResultado} onChange={(e) => setFiltroResultado(e.target.value)}>
                            <option value="">Todos</option>
                            <option value="NORMAL">Normal</option>
                            <option value="PNEUMONIA">Pneumonia</option>
                        </select>
                    </div>
                    <div className="filtro-historico"><label htmlFor="historico-inicio">Data inicial</label>
                        <input id="historico-inicio" type="date" value={dataInicio} onChange={(e) => setDataInicio(e.target.value)} /></div>
                    <div className="filtro-historico"><label htmlFor="historico-fim">Data final</label>
                        <input id="historico-fim" type="date" value={dataFim} onChange={(e) => setDataFim(e.target.value)} /></div>
                    <button className="btn-ver-laudo" type="button" onClick={() => {
                        setBusca(''); setFiltroResultado(''); setDataInicio(''); setDataFim('');
                    }} disabled={!filtrosAtivos}>Limpar filtros</button>
                </section>
                {periodoInvalido && <p role="alert">A data inicial deve ser anterior ou igual à data final.</p>}
                {erro && <p className="historico-erro" role="alert">{erro}</p>}
                <p className="historico-status" role="status" aria-live="polite">{mensagem}</p>
                {!carregando && <p className="historico-contagem">Exibindo {examesFiltrados.length} de {exames.length} exames.</p>}

                <section className="cartao-tabela-historico">
                    {carregando ? (
                        <p className="mensagem-sem-exames">Carregando histórico do banco de dados...</p>
                    ) : examesFiltrados.length > 0 ? (
                        <div className="rolagem-tabela-historico">
                            <table className="tabela-historico">
                                <thead>
                                    <tr>
                                        <th>Paciente</th>
                                        <th>ID do Exame</th>
                                        <th>Data e Hora</th>
                                        <th>Diagnóstico IA</th>
                                        <th>Confiança</th>
                                        <th>Ação</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {examesFiltrados.map(function (exame) {
                                        const dataFormatada = new Date(exame.data_exame).toLocaleString('pt-BR');
                                        const confianca = exame.confianca_resultado
                                            ? Number(exame.confianca_resultado).toFixed(1) + '%'
                                            : 'N/A';

                                        return (
                                            <tr key={exame.id}>
                                                <td>
                                                    <strong>{exame.nome_paciente_temp || 'Não informado'}</strong>
                                                </td>
                                                <td>{exame.codigo_exame_temp || 'Não informado'}</td>
                                                <td>{dataFormatada}</td>
                                                <td>
                                                    <span className={classeResultado(exame.resultado_ia)}>
                                                        {exame.resultado_ia} {exame.subtipo_ia ? `- ${exame.subtipo_ia}` : ''}
                                                    </span>
                                                </td>
                                                <td>{confianca}</td>
                                                <td>
                                                    <div className="acoes-historico">
                                                    <button
                                                        className="btn-ver-laudo"
                                                        onClick={() => verLaudo(exame)}
                                                        title="Ver laudo completo e imagem"
                                                    >
                                                        Ver Laudo
                                                    </button>
                                                    <button className="btn-ver-laudo" type="button"
                                                        onClick={() => baixarPdf(exame)} disabled={pdfEmGeracao !== null}
                                                        aria-label={`Gerar PDF do exame ${exame.codigo_exame_temp || exame.id}`}>
                                                        {pdfEmGeracao === exame.id ? 'Gerando...' : 'Gerar PDF'}
                                                    </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="mensagem-sem-exames">
                            {filtrosAtivos ? 'Nenhum exame corresponde aos filtros.' : 'Nenhum exame cadastrado ainda no seu histórico.'}
                        </p>
                    )}
                </section>

                <section className="resumo-historico">
                    <div className="cartao-resumo-historico">
                        <span className="rotulo-resumo-historico">Total de Exames</span>
                        <span className="numero-resumo-historico">{totalExames}</span>
                    </div>

                    <div className="cartao-resumo-historico">
                        <span className="rotulo-resumo-historico">Resultados Normais</span>
                        <span className="numero-resumo-historico" style={{ color: '#16a34a' }}>{resultadosNormais}</span>
                    </div>

                    <div className="cartao-resumo-historico">
                        <span className="rotulo-resumo-historico">Casos com Pneumonia</span>
                        <span className="numero-resumo-historico" style={{ color: '#dc2626' }}>{examesComSuspeita}</span>
                    </div>
                </section>
            </main>
        </div>
    );
}
