import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { dadosResultado, filtrarExames, ordenarExames } from '../../lib/exames';
import { guardarResultado, lerRelatorioLocal, lerPreferenciasLocais, salvarPreferenciasLocais } from '../../lib/rascunhos';
import '../dashboard/style.css';
import './style.css';

const DATA_MINIMA = '1900-01-01';
const hoje = new Date();
const DATA_MAXIMA = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
function dataPermitida(valor) {
    return /^\d{4}-\d{2}-\d{2}$/.test(valor) && valor >= DATA_MINIMA && valor <= DATA_MAXIMA;
}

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
    const [ordem, setOrdem] = useState('recentes');
    const [porPagina, setPorPagina] = useState('10');
    const [pagina, setPagina] = useState(1);
    const [selecionados, setSelecionados] = useState(new Set());
    const [gerandoLote, setGerandoLote] = useState(false);
    const [preferenciasCarregadas, setPreferenciasCarregadas] = useState(false);
    const checkboxPagina = useRef(null);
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
        const preferencias = lerPreferenciasLocais(user.id, 'historico') || {};
        setBusca(typeof preferencias.busca === 'string' ? preferencias.busca : '');
        setFiltroResultado(['NORMAL', 'PNEUMONIA'].includes(preferencias.resultado) ? preferencias.resultado : '');
        setDataInicio(dataPermitida(preferencias.inicio || '') ? preferencias.inicio : '');
        setDataFim(dataPermitida(preferencias.fim || '') ? preferencias.fim : '');
        setOrdem(['recentes', 'antigos', 'paciente'].includes(preferencias.ordem) ? preferencias.ordem : 'recentes');
        setPorPagina(preferencias.porPagina === 'todos' ? 'todos' : '10');
        setPagina(Number.isSafeInteger(preferencias.pagina) && preferencias.pagina > 0 ? preferencias.pagina : 1);
        setPreferenciasCarregadas(true);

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

    useEffect(() => {
        if (!usuarioId || !preferenciasCarregadas) return;
        try {
            salvarPreferenciasLocais(usuarioId, 'historico', { busca, resultado: filtroResultado,
                inicio: dataInicio, fim: dataFim, ordem, porPagina, pagina });
        } catch (falha) { setErro(falha.message); }
    }, [usuarioId, preferenciasCarregadas, busca, filtroResultado, dataInicio, dataFim, ordem, porPagina, pagina]);

    function alterarFiltro(setter, valor) {
        setter(valor);
        setPagina(1);
        setSelecionados(new Set());
    }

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
        if (pdfEmGeracao !== null || gerandoLote) return;
        setPdfEmGeracao(exame.id);
        setErro('');
        setMensagem('');
        try {
            const { baixarRelatorioPdf } = await import('../../lib/relatorioPdf.js');
            const dados = prepararRelatorio(exame);
            await baixarRelatorioPdf(dados);
            setMensagem(`PDF do exame ${dados.idExame || exame.id} gerado.`);
        } catch (falha) { setErro(falha.message || 'Não foi possível gerar o PDF. Abra o laudo e tente novamente.'); }
        finally { setPdfEmGeracao(null); }
    }

    function prepararRelatorio(exame) {
        const campos = lerRelatorioLocal(usuarioId, exame.imagem_url || String(exame.id)) || {};
        const medico = lerPreferenciasLocais(usuarioId, 'medico') || {};
        const dados = dadosResultado(exame);
        return { nomePaciente: dados.nomePaciente, idExame: dados.idPaciente, dataExame: dados.dataExame,
            resultado: dados.resultado, imagemUrl: dados.previewUrl,
            medicoNome: campos.medicoNome ?? medico.medicoNome ?? (medicoNome.includes('@') ? '' : medicoNome),
            crm: campos.crm ?? medico.crm, instituicao: campos.instituicao ?? medico.instituicao,
            observacoes: campos.observacoes };
    }

    async function baixarLote() {
        if (gerandoLote || pdfEmGeracao !== null || !selecionados.size) return;
        const examesDoLote = examesOrdenados.filter((exame) => selecionados.has(String(exame.id)));
        setGerandoLote(true);
        setErro('');
        try {
            const { baixarRelatoriosEmLote } = await import('../../lib/relatorioPdf.js');
            const resultado = await baixarRelatoriosEmLote(examesDoLote.map(prepararRelatorio), (atual, total) => {
                setMensagem(`Gerando relatório ${atual} de ${total}...`);
            });
            setMensagem(`${resultado.gerados} PDFs baixados em um arquivo ZIP.`);
            if (resultado.falhas.length) setErro(`${resultado.falhas.length} exames não puderam ser exportados. A lista está no ZIP.`);
        } catch (falha) { setErro(falha.message || 'Não foi possível baixar os relatórios. Tente novamente.'); }
        finally { setGerandoLote(false); }
    }

    function selecionarExame(id, marcado) {
        setSelecionados((atuais) => {
            const novos = new Set(atuais);
            if (marcado) novos.add(String(id)); else novos.delete(String(id));
            return novos;
        });
    }

    const dataInvalida = (dataInicio && !dataPermitida(dataInicio)) || (dataFim && !dataPermitida(dataFim));
    const periodoInvalido = dataInicio && dataFim && dataInicio > dataFim;
    const filtrosAtivos = busca || filtroResultado || dataInicio || dataFim;
    const examesFiltrados = (periodoInvalido || dataInvalida) ? [] : filtrarExames(exames, {
        busca, resultado: filtroResultado, inicio: dataInicio, fim: dataFim,
    });
    const examesOrdenados = ordenarExames(examesFiltrados, ordem);
    const totalPaginas = porPagina === 'todos' ? 1 : Math.max(1, Math.ceil(examesOrdenados.length / Number(porPagina)));
    const paginaAtual = Math.min(pagina, totalPaginas);
    const primeiro = porPagina === 'todos' ? 0 : (paginaAtual - 1) * Number(porPagina);
    const examesVisiveis = porPagina === 'todos' ? examesOrdenados : examesOrdenados.slice(primeiro, primeiro + Number(porPagina));
    const todosDaPagina = examesVisiveis.length > 0 && examesVisiveis.every((exame) => selecionados.has(String(exame.id)));
    const algunsDaPagina = examesVisiveis.some((exame) => selecionados.has(String(exame.id)));
    const pdfOcupado = gerandoLote || pdfEmGeracao !== null;
    useEffect(() => {
        if (checkboxPagina.current) checkboxPagina.current.indeterminate = algunsDaPagina && !todosDaPagina;
    }, [algunsDaPagina, todosDaPagina, carregando]);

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
                        onChange={(evento) => alterarFiltro(setBusca, evento.target.value)} disabled={gerandoLote}
                    />

                    <Link to="/novo-exame" className="botao-novo-exame-historico">
                        + Novo Exame
                    </Link>
                </section>

                <section className="filtros-historico" aria-label="Filtros do histórico">
                    <div className="filtro-historico">
                        <label htmlFor="historico-resultado">Resultado</label>
                        <select id="historico-resultado" value={filtroResultado} onChange={(e) => alterarFiltro(setFiltroResultado, e.target.value)} disabled={gerandoLote}>
                            <option value="">Todos</option>
                            <option value="NORMAL">Normal</option>
                            <option value="PNEUMONIA">Pneumonia</option>
                        </select>
                    </div>
                    <div className="filtro-historico"><label htmlFor="historico-inicio">Data inicial</label>
                        <input id="historico-inicio" type="date" min={DATA_MINIMA} max={DATA_MAXIMA} aria-invalid={Boolean(dataInicio && !dataPermitida(dataInicio))} value={dataInicio} onChange={(e) => alterarFiltro(setDataInicio, e.target.value)} onBlur={() => { if (dataInicio && !dataPermitida(dataInicio)) alterarFiltro(setDataInicio, ''); }} disabled={gerandoLote} /></div>
                    <div className="filtro-historico"><label htmlFor="historico-fim">Data final</label>
                        <input id="historico-fim" type="date" min={DATA_MINIMA} max={DATA_MAXIMA} aria-invalid={Boolean(dataFim && !dataPermitida(dataFim))} value={dataFim} onChange={(e) => alterarFiltro(setDataFim, e.target.value)} onBlur={() => { if (dataFim && !dataPermitida(dataFim)) alterarFiltro(setDataFim, ''); }} disabled={gerandoLote} /></div>
                    <div className="filtro-historico"><label htmlFor="historico-ordem">Ordenar por</label>
                        <select id="historico-ordem" value={ordem} onChange={(e) => { setOrdem(e.target.value); setPagina(1); }} disabled={gerandoLote}>
                            <option value="recentes">Mais recentes</option><option value="antigos">Mais antigos</option>
                            <option value="paciente">Paciente (A–Z)</option>
                        </select></div>
                    <button className="btn-ver-laudo" type="button" onClick={() => {
                        setBusca(''); setFiltroResultado(''); setDataInicio(''); setDataFim('');
                        setPagina(1); setSelecionados(new Set());
                    }} disabled={!filtrosAtivos || gerandoLote}>Limpar filtros</button>
                    <button className="btn-ver-laudo" type="button" onClick={() => {
                        setPorPagina(porPagina === 'todos' ? '10' : 'todos'); setPagina(1);
                    }}>{porPagina === 'todos' ? 'Voltar à paginação' : 'Mostrar todos'}</button>
                </section>
                {dataInvalida && <p role="alert">Informe uma data entre 01/01/1900 e hoje. Datas fora desse intervalo serão removidas ao sair do campo.</p>}
                {periodoInvalido && <p role="alert">A data inicial deve ser anterior ou igual à data final.</p>}
                {erro && <p className="historico-erro" role="alert">{erro}</p>}
                <p className="historico-status" role="status" aria-live="polite">{mensagem}</p>
                {!carregando && <p className="historico-contagem">Exibindo {examesFiltrados.length} de {exames.length} exames.</p>}
                {!carregando && examesOrdenados.length > 0 && <div className="acoes-lote">
                    <span>{selecionados.size} exames selecionados</span>
                    <button className="btn-ver-laudo" type="button" disabled={pdfOcupado}
                        onClick={() => setSelecionados(new Set(examesOrdenados.map((exame) => String(exame.id))))}>Selecionar todos os filtrados</button>
                    <button className="btn-ver-laudo" type="button" disabled={!selecionados.size || pdfOcupado}
                        onClick={() => setSelecionados(new Set())}>Limpar seleção</button>
                    <button className="btn-ver-laudo" type="button" disabled={!selecionados.size || pdfOcupado}
                        onClick={baixarLote}>{gerandoLote ? 'Gerando relatórios...' : 'Baixar PDFs selecionados'}</button>
                </div>}

                <section className="cartao-tabela-historico">
                    {carregando ? (
                        <p className="mensagem-sem-exames">Carregando histórico do banco de dados...</p>
                    ) : examesFiltrados.length > 0 ? (
                        <div className="rolagem-tabela-historico">
                            <table className="tabela-historico">
                                <thead>
                                    <tr>
                                        <th><input type="checkbox" ref={checkboxPagina} checked={todosDaPagina}
                                            aria-label="Selecionar exames desta página" title={algunsDaPagina && !todosDaPagina ? 'Parte dos exames desta página está selecionada. Clique para selecionar todos.' : 'Selecionar ou desmarcar todos os exames desta página'} disabled={pdfOcupado}
                                            onChange={(evento) => setSelecionados((atuais) => {
                                                const novos = new Set(atuais);
                                                for (const exame of examesVisiveis) {
                                                    if (evento.target.checked) novos.add(String(exame.id)); else novos.delete(String(exame.id));
                                                }
                                                return novos;
                                            })} /><span className="rotulo-selecao-pagina">{algunsDaPagina && !todosDaPagina ? 'Seleção parcial' : 'Selecionar página'}</span></th>
                                        <th>Paciente</th>
                                        <th>ID do Exame</th>
                                        <th>Data e Hora</th>
                                        <th>Diagnóstico IA</th>
                                        <th>Confiança</th>
                                        <th>Ação</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {examesVisiveis.map(function (exame) {
                                        const dataFormatada = new Date(exame.data_exame).toLocaleString('pt-BR');
                                        const confianca = exame.confianca_resultado
                                            ? Number(exame.confianca_resultado).toFixed(1) + '%'
                                            : 'N/A';

                                        return (
                                            <tr key={exame.id}>
                                                <td><input type="checkbox" checked={selecionados.has(String(exame.id))}
                                                    aria-label={`Selecionar exame ${exame.codigo_exame_temp || exame.id}`} disabled={pdfOcupado}
                                                    onChange={(evento) => selecionarExame(exame.id, evento.target.checked)} /></td>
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
                                                        onClick={() => baixarPdf(exame)} disabled={pdfOcupado}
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

                {!carregando && examesOrdenados.length > 0 && <nav className="paginacao-historico" aria-label="Paginação do histórico">
                    <span>Mostrando {primeiro + 1}–{primeiro + examesVisiveis.length} de {examesOrdenados.length} exames filtrados</span>
                    {porPagina !== 'todos' && <>
                        <button className="btn-ver-laudo" type="button" disabled={paginaAtual === 1} onClick={() => setPagina(paginaAtual - 1)}>Anterior</button>
                        <span>Página {paginaAtual} de {totalPaginas}</span>
                        <button className="btn-ver-laudo" type="button" disabled={paginaAtual === totalPaginas} onClick={() => setPagina(paginaAtual + 1)}>Próxima</button>
                    </>}
                </nav>}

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
