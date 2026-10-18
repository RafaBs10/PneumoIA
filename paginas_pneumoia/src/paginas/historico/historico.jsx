import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import {
    dadosResultado,
    filtrarExames,
    ordenarExames,
    agruparExames,
    excluirExamesDoSistema,
    removerExamesExcluidosDaLista
} from '../../lib/exames';
import {
    guardarResultado,
    lerRelatorioLocal,
    lerPreferenciasLocais,
    salvarPreferenciasLocais
} from '../../lib/rascunhos';
import logoPneumoIA from '../../assets/PneumoIA.png';
import '../dashboard/style.css';
import './style.css';

const DATA_MINIMA = '1900-01-01';
const dataAtual = new Date();
const anoAtual = dataAtual.getFullYear();
const mesAtualFormatado = String(dataAtual.getMonth() + 1).padStart(2, '0');
const diaAtualFormatado = String(dataAtual.getDate()).padStart(2, '0');
const DATA_MAXIMA = `${anoAtual}-${mesAtualFormatado}-${diaAtualFormatado}`;

// valida se o formato da data e AAAA-MM-DD e se esta dentro do intervalo permitido
function dataPermitida(valor) {
    if (!valor) {
        return false;
    }
    const formatoValido = /^\d{4}-\d{2}-\d{2}$/.test(valor);
    if (!formatoValido) {
        return false;
    }
    if (valor < DATA_MINIMA || valor > DATA_MAXIMA) {
        return false;
    }
    return true;
}

export default function Historico() {
    const [termoDeBusca, setTermoDeBusca] = useState('');
    const [listaDeExames, setListaDeExames] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [medicoNome, setMedicoNome] = useState('Carregando...');
    const [prefixoProfissional, setPrefixoProfissional] = useState('Dr(a).');
    const [usuarioId, setUsuarioId] = useState('');
    const [filtroResultado, setFiltroResultado] = useState('');
    const [dataInicio, setDataInicio] = useState('');
    const [dataFim, setDataFim] = useState('');
    const [pdfEmGeracaoId, setPdfEmGeracaoId] = useState(null);
    const [excluindoId, setExcluindoId] = useState(null);
    const [excluindoEmLote, setExcluindoEmLote] = useState(false);
    const [mensagemErro, setMensagemErro] = useState('');
    const [mensagemStatus, setMensagemStatus] = useState('');
    const [criterioOrdenacao, setCriterioOrdenacao] = useState('recentes');
    const [criterioAgrupamento, setCriterioAgrupamento] = useState('nenhum');
    const [itensPorPagina, setItensPorPagina] = useState('10');
    const [paginaAtual, setPaginaAtual] = useState(1);
    const [examesSelecionados, setExamesSelecionados] = useState(new Set());
    const [gerandoRelatoriosLote, setGerandoRelatoriosLote] = useState(false);
    const [preferenciasCarregadas, setPreferenciasCarregadas] = useState(false);

    const checkboxCabecalhoRef = useRef(null);
    const navegar = useNavigate();

    // carrega dados do profissional logado, preferencias salvas e lista de exames do banco
    useEffect(function () {
        let componenteAtivo = true;

        async function carregarHistoricoDoBanco() {
            setCarregando(true);
            setMensagemErro('');

            try {
                const { data: respostaAuth } = await supabase.auth.getUser();
                if (!componenteAtivo) return;

                const usuarioLogado = respostaAuth?.user;
                if (!usuarioLogado) {
                    navegar('/login');
                    return;
                }

                const preferenciasMedico = lerPreferenciasLocais(usuarioLogado.id, 'medico') || {};

                let nomeIdentificado = usuarioLogado.email;
                if (preferenciasMedico.medicoNome) {
                    nomeIdentificado = preferenciasMedico.medicoNome;
                } else if (usuarioLogado.user_metadata && usuarioLogado.user_metadata.nome) {
                    nomeIdentificado = usuarioLogado.user_metadata.nome;
                }

                let cargoSalvo = '';
                if (preferenciasMedico.cargo) {
                    cargoSalvo = preferenciasMedico.cargo;
                } else if (usuarioLogado.user_metadata && usuarioLogado.user_metadata.cargo) {
                    cargoSalvo = usuarioLogado.user_metadata.cargo;
                }

                let prefixoCalculado = 'Dr(a).';
                if (cargoSalvo === 'Enfermeiro(a)') {
                    prefixoCalculado = 'Enf(a).';
                } else if (cargoSalvo === 'Técnico(a) em Enfermagem / Radiologia') {
                    prefixoCalculado = 'Téc.';
                } else if (cargoSalvo === 'Estudante / Residente') {
                    prefixoCalculado = 'Acad.';
                }

                setMedicoNome(nomeIdentificado);
                setPrefixoProfissional(prefixoCalculado);
                setUsuarioId(usuarioLogado.id);

                // recupera os filtros e agrupamento que o usuario escolheu na ultima visita
                const preferenciasSalvas = lerPreferenciasLocais(usuarioLogado.id, 'historico') || {};

                if (typeof preferenciasSalvas.busca === 'string') {
                    setTermoDeBusca(preferenciasSalvas.busca);
                } else {
                    setTermoDeBusca('');
                }

                const resultadosValidos = ['NORMAL', 'PNEUMONIA', 'BACTERIAL', 'VIRAL', 'INCONCLUSIVO'];
                if (resultadosValidos.includes(preferenciasSalvas.resultado)) {
                    setFiltroResultado(preferenciasSalvas.resultado);
                } else {
                    setFiltroResultado('');
                }

                if (dataPermitida(preferenciasSalvas.inicio)) {
                    setDataInicio(preferenciasSalvas.inicio);
                } else {
                    setDataInicio('');
                }

                if (dataPermitida(preferenciasSalvas.fim)) {
                    setDataFim(preferenciasSalvas.fim);
                } else {
                    setDataFim('');
                }

                if (['recentes', 'antigos', 'paciente'].includes(preferenciasSalvas.ordem)) {
                    setCriterioOrdenacao(preferenciasSalvas.ordem);
                } else {
                    setCriterioOrdenacao('recentes');
                }

                const agrupamentosValidos = ['nenhum', 'paciente', 'diagnostico', 'confianca', 'data'];
                if (agrupamentosValidos.includes(preferenciasSalvas.agrupamento)) {
                    setCriterioAgrupamento(preferenciasSalvas.agrupamento);
                } else {
                    setCriterioAgrupamento('nenhum');
                }

                if (preferenciasSalvas.porPagina === 'todos') {
                    setItensPorPagina('todos');
                } else {
                    setItensPorPagina('10');
                }

                if (Number.isSafeInteger(preferenciasSalvas.pagina) && preferenciasSalvas.pagina > 0) {
                    setPaginaAtual(preferenciasSalvas.pagina);
                } else {
                    setPaginaAtual(1);
                }

                setPreferenciasCarregadas(true);

                // busca no supabase todos os exames cadastrados por este usuario
                const { data: examesDoBanco, error: erroConsulta } = await supabase
                    .from('exames')
                    .select('*')
                    .eq('medico_id', usuarioLogado.id)
                    .order('data_exame', { ascending: false });

                if (!componenteAtivo) return;

                if (erroConsulta) {
                    throw new Error('Não foi possível carregar o histórico. Confira sua conexão e atualize a página.');
                }

                if (examesDoBanco) {
                    const examesAtivos = removerExamesExcluidosDaLista(usuarioLogado.id, examesDoBanco);
                    setListaDeExames(examesAtivos);
                }
            } catch (falha) {
                if (componenteAtivo) {
                    if (falha.message) {
                        setMensagemErro(falha.message);
                    } else {
                        setMensagemErro('Não foi possível carregar o histórico.');
                    }
                }
            } finally {
                if (componenteAtivo) {
                    setCarregando(false);
                }
            }
        }

        carregarHistoricoDoBanco();

        return function () {
            componenteAtivo = false;
        };
    }, [navegar]);

    // salva no navegador as opcoes de filtro, ordenacao e agrupamento sempre que mudam
    useEffect(function () {
        if (!usuarioId || !preferenciasCarregadas) return;

        try {
            salvarPreferenciasLocais(usuarioId, 'historico', {
                busca: termoDeBusca,
                resultado: filtroResultado,
                inicio: dataInicio,
                fim: dataFim,
                ordem: criterioOrdenacao,
                agrupamento: criterioAgrupamento,
                porPagina: itensPorPagina,
                pagina: paginaAtual
            });
        } catch (erroSalvarPref) {
            setMensagemErro(erroSalvarPref.message);
        }
    }, [usuarioId, preferenciasCarregadas, termoDeBusca, filtroResultado, dataInicio, dataFim, criterioOrdenacao, criterioAgrupamento, itensPorPagina, paginaAtual]);

    // atualiza um filtro, volta para a primeira pagina e limpa os checkboxes marcados
    function atualizarFiltro(funcaoSetter, novoValor) {
        funcaoSetter(novoValor);
        setPaginaAtual(1);
        setExamesSelecionados(new Set());
    }

    // encerra a sessao do usuario
    async function fazerLogout() {
        await supabase.auth.signOut();
        navegar('/login');
    }

    // escolhe a cor da etiqueta (verde, vermelha ou amarela) conforme o resultado da IA
    function obterClasseEstiloDoResultado(resultado) {
        if (!resultado) {
            return 'resultado';
        }
        const resultadoEmMaiusculo = resultado.toUpperCase();
        if (resultadoEmMaiusculo === 'NORMAL') {
            return 'resultado resultado-normal';
        }
        if (resultadoEmMaiusculo === 'PNEUMONIA') {
            return 'resultado resultado-critico';
        }
        return 'resultado resultado-suspeito';
    }

    // abre a tela de resultado mostrando a radiografia e o laudo completo do exame
    async function abrirDetalhesDoLaudo(exame) {
        const dadosDoExame = dadosResultado(exame);
        try {
            await guardarResultado(usuarioId, dadosDoExame);
        } catch {
            // segue para a tela de resultado mesmo se nao conseguir salvar no cache local
        }
        navegar(`/resultado?exame=${encodeURIComponent(dadosDoExame.chaveExame)}`, { state: dadosDoExame });
    }

    // reune as informacoes do exame e do profissional para montar o PDF
    function prepararDadosParaRelatorio(exame) {
        const dadosLocaisRelatorio = lerRelatorioLocal(usuarioId, exame.imagem_url || String(exame.id)) || {};
        const medicoPreferencias = lerPreferenciasLocais(usuarioId, 'medico') || {};
        const dadosDoExame = dadosResultado(exame);

        let nomeMedicoFinal = '';
        if (dadosLocaisRelatorio.medicoNome) {
            nomeMedicoFinal = dadosLocaisRelatorio.medicoNome;
        } else if (medicoPreferencias.medicoNome) {
            nomeMedicoFinal = medicoPreferencias.medicoNome;
        } else if (!medicoNome.includes('@')) {
            nomeMedicoFinal = medicoNome;
        }

        let crmFinal = '';
        if (dadosLocaisRelatorio.crm) {
            crmFinal = dadosLocaisRelatorio.crm;
        } else if (medicoPreferencias.crm) {
            crmFinal = medicoPreferencias.crm;
        }

        let instituicaoFinal = '';
        if (dadosLocaisRelatorio.instituicao) {
            instituicaoFinal = dadosLocaisRelatorio.instituicao;
        } else if (medicoPreferencias.instituicao) {
            instituicaoFinal = medicoPreferencias.instituicao;
        }

        let observacoesFinal = '';
        if (dadosLocaisRelatorio.observacoes) {
            observacoesFinal = dadosLocaisRelatorio.observacoes;
        } else if (medicoPreferencias.observacaoPadrao) {
            observacoesFinal = medicoPreferencias.observacaoPadrao;
        }

        return {
            nomePaciente: dadosDoExame.nomePaciente,
            idExame: dadosDoExame.idPaciente,
            dataExame: dadosDoExame.dataExame,
            resultado: dadosDoExame.resultado,
            imagemUrl: dadosDoExame.previewUrl,
            medicoNome: nomeMedicoFinal,
            cargo: medicoPreferencias.cargo || '',
            crm: crmFinal,
            instituicao: instituicaoFinal,
            setor: medicoPreferencias.setor || '',
            observacoes: observacoesFinal
        };
    }

    // gera e baixa o PDF de um unico exame direto pelo botao da tabela
    async function baixarPdfIndividual(exame) {
        if (pdfEmGeracaoId !== null || gerandoRelatoriosLote || excluindoId !== null || excluindoEmLote) return;

        setPdfEmGeracaoId(exame.id);
        setMensagemErro('');
        setMensagemStatus('');

        try {
            const { baixarRelatorioPdf } = await import('../../lib/relatorioPdf.js');
            const dadosParaPdf = prepararDadosParaRelatorio(exame);
            await baixarRelatorioPdf(dadosParaPdf);
            const identificadorExame = dadosParaPdf.idExame || exame.id;
            setMensagemStatus(`PDF do exame ${identificadorExame} gerado com sucesso.`);
        } catch (falha) {
            if (falha.message) {
                setMensagemErro(falha.message);
            } else {
                setMensagemErro('Não foi possível gerar o PDF. Abra o laudo e tente novamente.');
            }
        } finally {
            setPdfEmGeracaoId(null);
        }
    }

    // gera um arquivo ZIP com os PDFs de todos os exames marcados nos checkboxes
    async function baixarRelatoriosEmLote() {
        if (gerandoRelatoriosLote || pdfEmGeracaoId !== null || excluindoId !== null || excluindoEmLote || examesSelecionados.size === 0) return;

        const listaSelecionados = listaDeExames.filter(function (exame) {
            return examesSelecionados.has(String(exame.id));
        });

        setGerandoRelatoriosLote(true);
        setMensagemErro('');

        try {
            const { baixarRelatoriosEmLote } = await import('../../lib/relatorioPdf.js');
            const listaPreparada = listaSelecionados.map(prepararDadosParaRelatorio);

            const resultadoLote = await baixarRelatoriosEmLote(listaPreparada, function (atual, total) {
                setMensagemStatus(`Gerando relatório ${atual} de ${total}...`);
            });

            setMensagemStatus(`${resultadoLote.gerados} PDFs baixados com sucesso em arquivo ZIP.`);

            if (resultadoLote.falhas.length > 0) {
                setMensagemErro(`${resultadoLote.falhas.length} exames não puderam ser exportados. A lista de detalhes está no ZIP.`);
            }
        } catch (falha) {
            if (falha.message) {
                setMensagemErro(falha.message);
            } else {
                setMensagemErro('Não foi possível baixar os relatórios. Tente novamente.');
            }
        } finally {
            setGerandoRelatoriosLote(false);
        }
    }

    // apaga um unico exame apos confirmacao do usuario
    async function apagarExameIndividual(exame) {
        if (pdfEmGeracaoId !== null || gerandoRelatoriosLote || excluindoId !== null || excluindoEmLote) return;

        let identificacaoExibicao = 'este exame';
        if (exame.nome_paciente_temp) {
            identificacaoExibicao = 'o exame de ' + exame.nome_paciente_temp;
        } else if (exame.codigo_exame_temp) {
            identificacaoExibicao = 'o exame ' + exame.codigo_exame_temp;
        }

        const confirmou = window.confirm(`Deseja realmente excluir ${identificacaoExibicao}? Esta ação não pode ser desfeita.`);
        if (!confirmou) {
            return;
        }

        setExcluindoId(exame.id);
        setMensagemErro('');
        setMensagemStatus('');

        try {
            await excluirExamesDoSistema(supabase, usuarioId, [exame]);

            setListaDeExames(function (listaAtual) {
                return listaAtual.filter(function (item) {
                    return String(item.id) !== String(exame.id);
                });
            });

            setExamesSelecionados(function (selecoesAtuais) {
                const novoConjunto = new Set(selecoesAtuais);
                novoConjunto.delete(String(exame.id));
                return novoConjunto;
            });

            setMensagemStatus('Exame excluído com sucesso.');
        } catch (falha) {
            if (falha.message) {
                setMensagemErro(falha.message);
            } else {
                setMensagemErro('Não foi possível excluir o exame. Tente novamente.');
            }
        } finally {
            setExcluindoId(null);
        }
    }

    // apaga de uma vez todos os exames marcados nos checkboxes
    async function apagarSelecionadosEmLote() {
        if (gerandoRelatoriosLote || pdfEmGeracaoId !== null || excluindoId !== null || excluindoEmLote || examesSelecionados.size === 0) return;

        const listaParaApagar = listaDeExames.filter(function (exame) {
            return examesSelecionados.has(String(exame.id));
        });

        if (listaParaApagar.length === 0) {
            return;
        }

        let textoQuantidade = listaParaApagar.length + ' exames selecionados';
        if (listaParaApagar.length === 1) {
            textoQuantidade = '1 exame selecionado';
        }

        const confirmou = window.confirm(`Deseja realmente excluir ${textoQuantidade}? Esta ação não pode ser desfeita.`);
        if (!confirmou) {
            return;
        }

        setExcluindoEmLote(true);
        setMensagemErro('');
        setMensagemStatus('Excluindo exames selecionados...');

        try {
            await excluirExamesDoSistema(supabase, usuarioId, listaParaApagar);

            const conjuntoApagados = new Set(
                listaParaApagar.map(function (item) {
                    return String(item.id);
                })
            );

            setListaDeExames(function (listaAtual) {
                return listaAtual.filter(function (item) {
                    return !conjuntoApagados.has(String(item.id));
                });
            });

            setExamesSelecionados(new Set());
            setMensagemStatus(`${listaParaApagar.length} exame(s) excluído(s) com sucesso.`);
        } catch (falha) {
            if (falha.message) {
                setMensagemErro(falha.message);
            } else {
                setMensagemErro('Não foi possível excluir os exames selecionados.');
            }
        } finally {
            setExcluindoEmLote(false);
        }
    }

    // marca ou desmarca um exame individualmente
    function alternarSelecaoDoExame(id, marcado) {
        setExamesSelecionados(function (selecoesAtuais) {
            const novoConjunto = new Set(selecoesAtuais);
            if (marcado) {
                novoConjunto.add(String(id));
            } else {
                novoConjunto.delete(String(id));
            }
            return novoConjunto;
        });
    }

    // marca ou desmarca todos os exames de um grupo especifico de uma so vez
    function alternarSelecaoDoGrupo(itensDoGrupo) {
        const todosDoGrupoMarcados = itensDoGrupo.every(function (exame) {
            return examesSelecionados.has(String(exame.id));
        });

        setExamesSelecionados(function (selecoesAtuais) {
            const novoConjunto = new Set(selecoesAtuais);
            for (let i = 0; i < itensDoGrupo.length; i++) {
                const idTexto = String(itensDoGrupo[i].id);
                if (todosDoGrupoMarcados) {
                    novoConjunto.delete(idTexto);
                } else {
                    novoConjunto.add(idTexto);
                }
            }
            return novoConjunto;
        });
    }

    // limpa todos os filtros e volta a exibicao para o estado inicial
    function limparTodosOsFiltros() {
        setTermoDeBusca('');
        setFiltroResultado('');
        setDataInicio('');
        setDataFim('');
        setCriterioAgrupamento('nenhum');
        setPaginaAtual(1);
        setExamesSelecionados(new Set());
    }

    // checagem de validade das datas preenchidas
    const dataInicialInvalida = Boolean(dataInicio && !dataPermitida(dataInicio));
    const dataFinalInvalida = Boolean(dataFim && !dataPermitida(dataFim));
    const dataInvalida = dataInicialInvalida || dataFinalInvalida;
    const periodoInvalido = Boolean(dataInicio && dataFim && dataInicio > dataFim);

    const filtrosAtivos = Boolean(
        termoDeBusca ||
        filtroResultado ||
        dataInicio ||
        dataFim ||
        criterioAgrupamento !== 'nenhum'
    );

    // aplica a filtragem e ordenacao na lista de exames
    let examesFiltrados = [];
    if (!periodoInvalido && !dataInvalida) {
        examesFiltrados = filtrarExames(listaDeExames, {
            busca: termoDeBusca,
            resultado: filtroResultado,
            inicio: dataInicio,
            fim: dataFim,
        });
    }

    const examesOrdenados = ordenarExames(examesFiltrados, criterioOrdenacao);

    // calcula a paginacao usando if/else explicito
    let totalPaginas = 1;
    if (itensPorPagina !== 'todos') {
        const limitePorPagina = Number(itensPorPagina);
        totalPaginas = Math.max(1, Math.ceil(examesOrdenados.length / limitePorPagina));
    }

    let paginaCalculada = paginaAtual;
    if (paginaCalculada > totalPaginas) {
        paginaCalculada = totalPaginas;
    }

    let indicePrimeiroItem = 0;
    if (itensPorPagina !== 'todos') {
        indicePrimeiroItem = (paginaCalculada - 1) * Number(itensPorPagina);
    }

    let examesVisiveis = examesOrdenados;
    if (itensPorPagina !== 'todos') {
        examesVisiveis = examesOrdenados.slice(
            indicePrimeiroItem,
            indicePrimeiroItem + Number(itensPorPagina)
        );
    }

    // separa os exames visiveis em grupos caso o usuario tenha escolhido agrupar
    const gruposDeExamesVisiveis = agruparExames(examesVisiveis, criterioAgrupamento);

    const todosDaPagina = examesVisiveis.length > 0 && examesVisiveis.every(function (exame) {
        return examesSelecionados.has(String(exame.id));
    });

    const algunsDaPagina = examesVisiveis.some(function (exame) {
        return examesSelecionados.has(String(exame.id));
    });

    const acaoOcupada = gerandoRelatoriosLote || pdfEmGeracaoId !== null || excluindoId !== null || excluindoEmLote;

    useEffect(function () {
        if (checkboxCabecalhoRef.current) {
            checkboxCabecalhoRef.current.indeterminate = algunsDaPagina && !todosDaPagina;
        }
    }, [algunsDaPagina, todosDaPagina, carregando]);

    // contadores para os cartoes de resumo no final da pagina
    const totalExamesGeral = listaDeExames.length;
    const quantidadeNormais = listaDeExames.filter(function (exame) {
        return (exame.resultado_ia || '').toUpperCase() === 'NORMAL';
    }).length;
    const quantidadePneumonia = listaDeExames.filter(function (exame) {
        return (exame.resultado_ia || '').toUpperCase() === 'PNEUMONIA';
    }).length;

    // textos auxiliares preparados com if/else para evitar operador ternario no JSX
    let textoBotaoPaginacao = 'Mostrar todos';
    if (itensPorPagina === 'todos') {
        textoBotaoPaginacao = 'Voltar à paginação';
    }

    let textoBotaoLote = 'Baixar PDFs selecionados';
    if (gerandoRelatoriosLote) {
        textoBotaoLote = 'Gerando relatórios...';
    }

    let textoBotaoExcluirLote = 'Excluir selecionados';
    if (excluindoEmLote) {
        textoBotaoExcluirLote = 'Excluindo...';
    }

    let mensagemSemExames = 'Nenhum exame cadastrado ainda no seu histórico.';
    if (filtrosAtivos) {
        mensagemSemExames = 'Nenhum exame corresponde aos filtros aplicados.';
    }

    let tituloCheckboxPagina = 'Selecionar ou desmarcar todos os exames desta página';
    let rotuloCheckboxPagina = 'Selecionar página';
    if (algunsDaPagina && !todosDaPagina) {
        tituloCheckboxPagina = 'Parte dos exames desta página está selecionada. Clique para selecionar todos.';
        rotuloCheckboxPagina = 'Seleção parcial';
    }

    return (
        <div className="tela-dashboard tela-historico">
            <aside className="barra-lateral">
                <Link to="/dashboard" className="marca-lateral" style={{ textDecoration: 'none' }}>
                    <img src={logoPneumoIA} alt="Logo PneumoIA" className="logo-img-lateral" />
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

                    <Link to="/perfil" className="item-menu">
                        <span className="icone-menu">👤</span>
                        Meu Perfil
                    </Link>
                </nav>
            </aside>

            <main className="conteudo-principal">
                <header className="cabecalho-historico">
                    <h1 className="titulo-pagina">
                        <span className="icone-pulmao">
                            <img src={logoPneumoIA} alt="Logo PneumoIA" className="logo-img-lateral" />
                        </span>
                        Histórico de Exames
                    </h1>
                    <div className="area-usuario-header">
                        <span className="usuario-logado">{prefixoProfissional} {medicoNome}</span>
                        <button onClick={fazerLogout} className="btn-logout-header" title="Encerrar sessão">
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
                        value={termoDeBusca}
                        onChange={function (evento) { atualizarFiltro(setTermoDeBusca, evento.target.value); }}
                        disabled={acaoOcupada}
                    />

                    <Link to="/novo-exame" className="botao-novo-exame-historico">
                        + Novo Exame
                    </Link>
                </section>

                <section className="resumo-historico">
                    <div className="cartao-resumo-historico">
                        <span className="rotulo-resumo-historico">Total de Exames</span>
                        <span className="numero-resumo-historico">{totalExamesGeral}</span>
                    </div>

                    <div className="cartao-resumo-historico">
                        <span className="rotulo-resumo-historico">Resultados Normais</span>
                        <span className="numero-resumo-historico" style={{ color: '#16a34a' }}>
                            {quantidadeNormais}
                        </span>
                    </div>

                    <div className="cartao-resumo-historico">
                        <span className="rotulo-resumo-historico">Casos com Pneumonia</span>
                        <span className="numero-resumo-historico" style={{ color: '#dc2626' }}>
                            {quantidadePneumonia}
                        </span>
                    </div>
                </section>

                <section className="filtros-historico" aria-label="Filtros do histórico">
                    <div className="filtro-historico">
                        <label htmlFor="historico-resultado">Resultado</label>
                        <select
                            id="historico-resultado"
                            value={filtroResultado}
                            onChange={function (evento) { atualizarFiltro(setFiltroResultado, evento.target.value); }}
                            disabled={acaoOcupada}
                        >
                            <option value="">Todos</option>
                            <option value="NORMAL">Pulmão Normal</option>
                            <option value="PNEUMONIA">Pneumonia (Todas)</option>
                            <option value="BACTERIAL">Pneumonia Bacteriana</option>
                            <option value="VIRAL">Pneumonia Viral</option>
                            <option value="INCONCLUSIVO">Inconclusivo (&lt; 70%)</option>
                        </select>
                    </div>

                    <div className="filtro-historico">
                        <label htmlFor="historico-inicio">Data inicial</label>
                        <input
                            id="historico-inicio"
                            type="date"
                            min={DATA_MINIMA}
                            max={DATA_MAXIMA}
                            aria-invalid={dataInicialInvalida}
                            value={dataInicio}
                            onChange={function (evento) { atualizarFiltro(setDataInicio, evento.target.value); }}
                            onBlur={function () {
                                if (dataInicio && !dataPermitida(dataInicio)) {
                                    atualizarFiltro(setDataInicio, '');
                                }
                            }}
                            disabled={acaoOcupada}
                        />
                    </div>

                    <div className="filtro-historico">
                        <label htmlFor="historico-fim">Data final</label>
                        <input
                            id="historico-fim"
                            type="date"
                            min={DATA_MINIMA}
                            max={DATA_MAXIMA}
                            aria-invalid={dataFinalInvalida}
                            value={dataFim}
                            onChange={function (evento) { atualizarFiltro(setDataFim, evento.target.value); }}
                            onBlur={function () {
                                if (dataFim && !dataPermitida(dataFim)) {
                                    atualizarFiltro(setDataFim, '');
                                }
                            }}
                            disabled={acaoOcupada}
                        />
                    </div>

                    <div className="filtro-historico">
                        <label htmlFor="historico-ordem">Ordenar por</label>
                        <select
                            id="historico-ordem"
                            value={criterioOrdenacao}
                            onChange={function (evento) {
                                setCriterioOrdenacao(evento.target.value);
                                setPaginaAtual(1);
                            }}
                            disabled={acaoOcupada}
                        >
                            <option value="recentes">Mais recentes</option>
                            <option value="antigos">Mais antigos</option>
                            <option value="paciente">Paciente (A–Z)</option>
                        </select>
                    </div>

                    <div className="filtro-historico">
                        <label htmlFor="historico-agrupamento">Agrupar por</label>
                        <select
                            id="historico-agrupamento"
                            value={criterioAgrupamento}
                            onChange={function (evento) {
                                setCriterioAgrupamento(evento.target.value);
                                setPaginaAtual(1);
                            }}
                            disabled={acaoOcupada}
                        >
                            <option value="nenhum">Sem agrupamento</option>
                            <option value="paciente">Por Paciente</option>
                            <option value="diagnostico">Por Diagnóstico / Subtipo</option>
                            <option value="confianca">Por Faixa de Confiança</option>
                            <option value="data">Por Mês / Ano</option>
                        </select>
                    </div>

                    <button
                        className="btn-ver-laudo"
                        type="button"
                        onClick={limparTodosOsFiltros}
                        disabled={!filtrosAtivos || acaoOcupada}
                    >
                        Limpar filtros
                    </button>

                    <button
                        className="btn-ver-laudo"
                        type="button"
                        disabled={acaoOcupada}
                        onClick={function () {
                            if (itensPorPagina === 'todos') {
                                setItensPorPagina('10');
                            } else {
                                setItensPorPagina('todos');
                            }
                            setPaginaAtual(1);
                        }}
                    >
                        {textoBotaoPaginacao}
                    </button>
                </section>

                {dataInvalida && (
                    <p role="alert">Informe uma data entre 01/01/1900 e hoje. Datas fora desse intervalo serão removidas ao sair do campo.</p>
                )}

                {periodoInvalido && (
                    <p role="alert">A data inicial deve ser anterior ou igual à data final.</p>
                )}

                {mensagemErro && (
                    <p className="historico-erro" role="alert">{mensagemErro}</p>
                )}

                <p className="historico-status" role="status" aria-live="polite">{mensagemStatus}</p>

                {!carregando && (
                    <p className="historico-contagem">
                        Exibindo {examesFiltrados.length} de {listaDeExames.length} exames.
                    </p>
                )}

                {!carregando && examesOrdenados.length > 0 && (
                    <div className="acoes-lote">
                        <span>{examesSelecionados.size} exames selecionados</span>

                        <button
                            className="btn-ver-laudo"
                            type="button"
                            disabled={acaoOcupada}
                            onClick={function () {
                                const todosIds = examesOrdenados.map(function (exame) {
                                    return String(exame.id);
                                });
                                setExamesSelecionados(new Set(todosIds));
                            }}
                        >
                            Selecionar todos os filtrados
                        </button>

                        <button
                            className="btn-ver-laudo"
                            type="button"
                            disabled={examesSelecionados.size === 0 || acaoOcupada}
                            onClick={function () {
                                setExamesSelecionados(new Set());
                            }}
                        >
                            Limpar seleção
                        </button>

                        <button
                            className="btn-ver-laudo"
                            type="button"
                            disabled={examesSelecionados.size === 0 || acaoOcupada}
                            onClick={baixarRelatoriosEmLote}
                        >
                            {textoBotaoLote}
                        </button>

                        <button
                            className="btn-excluir-exame"
                            type="button"
                            disabled={examesSelecionados.size === 0 || acaoOcupada}
                            onClick={apagarSelecionadosEmLote}
                        >
                            {textoBotaoExcluirLote}
                        </button>
                    </div>
                )}

                <section className="cartao-tabela-historico">
                    {carregando && (
                        <p className="mensagem-sem-exames">Carregando histórico do banco de dados...</p>
                    )}

                    {!carregando && examesFiltrados.length > 0 && (
                        <div className="rolagem-tabela-historico">
                            <table className="tabela-historico">
                                <thead>
                                    <tr>
                                        <th>
                                            <input
                                                type="checkbox"
                                                ref={checkboxCabecalhoRef}
                                                checked={todosDaPagina}
                                                aria-label="Selecionar exames desta página"
                                                title={tituloCheckboxPagina}
                                                disabled={acaoOcupada}
                                                onChange={function (evento) {
                                                    setExamesSelecionados(function (selecoesAtuais) {
                                                        const novasSelecoes = new Set(selecoesAtuais);
                                                        for (const exame of examesVisiveis) {
                                                            if (evento.target.checked) {
                                                                novasSelecoes.add(String(exame.id));
                                                            } else {
                                                                novasSelecoes.delete(String(exame.id));
                                                            }
                                                        }
                                                        return novasSelecoes;
                                                    });
                                                }}
                                            />
                                            <span className="rotulo-selecao-pagina">
                                                {rotuloCheckboxPagina}
                                            </span>
                                        </th>
                                        <th>Paciente</th>
                                        <th>ID do Exame</th>
                                        <th>Data e Hora</th>
                                        <th>Diagnóstico IA</th>
                                        <th>Confiança</th>
                                        <th>Ação</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {gruposDeExamesVisiveis.map(function (grupo) {
                                        // verifica se todos os exames deste grupo ja estao selecionados
                                        const todosDoGrupoMarcados = grupo.itens.every(function (item) {
                                            return examesSelecionados.has(String(item.id));
                                        });

                                        let textoBotaoGrupo = 'Selecionar grupo';
                                        if (todosDoGrupoMarcados) {
                                            textoBotaoGrupo = 'Desmarcar grupo';
                                        }

                                        let textoQuantidadeGrupo = grupo.itens.length + ' exames';
                                        if (grupo.itens.length === 1) {
                                            textoQuantidadeGrupo = '1 exame';
                                        }

                                        return (
                                            <React.Fragment key={grupo.chaveGrupo}>
                                                {criterioAgrupamento !== 'nenhum' && (
                                                    <tr className="linha-grupo-historico">
                                                        <td colSpan={7}>
                                                            <div className="cabecalho-grupo-historico">
                                                                <div className="info-grupo-historico">
                                                                    <strong>{grupo.tituloGrupo}</strong>
                                                                    <span className="contador-grupo-historico">
                                                                        {textoQuantidadeGrupo}
                                                                    </span>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    className="botao-selecionar-grupo"
                                                                    disabled={acaoOcupada}
                                                                    onClick={function () {
                                                                        alternarSelecaoDoGrupo(grupo.itens);
                                                                    }}
                                                                >
                                                                    {textoBotaoGrupo}
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )}

                                                {grupo.itens.map(function (exame) {
                                                    const dataFormatada = new Date(exame.data_exame).toLocaleString('pt-BR');

                                                    let textoConfianca = 'N/A';
                                                    if (exame.confianca_resultado) {
                                                        textoConfianca = Number(exame.confianca_resultado).toFixed(1) + '%';
                                                    }

                                                    let nomePaciente = 'Não informado';
                                                    if (exame.nome_paciente_temp) {
                                                        nomePaciente = exame.nome_paciente_temp;
                                                    }

                                                    let idExame = 'Não informado';
                                                    if (exame.codigo_exame_temp) {
                                                        idExame = exame.codigo_exame_temp;
                                                    }

                                                    let textoSubtipo = '';
                                                    const subtipoValido = exame.subtipo_ia && String(exame.subtipo_ia).toUpperCase() !== 'NORMAL';
                                                    if (subtipoValido) {
                                                        const subtipoLimpo = String(exame.subtipo_ia).replace('_PNEUMONIA', '');
                                                        textoSubtipo = ` - ${subtipoLimpo}`;
                                                    }

                                                    let textoBotaoPdf = 'Gerar PDF';
                                                    if (pdfEmGeracaoId === exame.id) {
                                                        textoBotaoPdf = 'Gerando...';
                                                    }

                                                    let textoBotaoExcluir = 'Excluir';
                                                    if (excluindoId === exame.id) {
                                                        textoBotaoExcluir = 'Excluindo...';
                                                    }

                                                    const estaSelecionado = examesSelecionados.has(String(exame.id));

                                                    return (
                                                        <tr key={exame.id}>
                                                            <td>
                                                                <input
                                                                    type="checkbox"
                                                                    checked={estaSelecionado}
                                                                    aria-label={`Selecionar exame ${idExame}`}
                                                                    disabled={acaoOcupada}
                                                                    onChange={function (evento) {
                                                                        alternarSelecaoDoExame(exame.id, evento.target.checked);
                                                                    }}
                                                                />
                                                            </td>
                                                            <td>
                                                                <strong>{nomePaciente}</strong>
                                                            </td>
                                                            <td>{idExame}</td>
                                                            <td>{dataFormatada}</td>
                                                            <td>
                                                                <span className={obterClasseEstiloDoResultado(exame.resultado_ia)}>
                                                                    {exame.resultado_ia}{textoSubtipo}
                                                                </span>
                                                            </td>
                                                            <td>{textoConfianca}</td>
                                                            <td>
                                                                <div className="acoes-historico">
                                                                    <button
                                                                        className="btn-ver-laudo"
                                                                        onClick={function () { abrirDetalhesDoLaudo(exame); }}
                                                                        title="Ver laudo completo e imagem"
                                                                    >
                                                                        Ver Laudo
                                                                    </button>
                                                                    <button
                                                                        className="btn-ver-laudo"
                                                                        type="button"
                                                                        onClick={function () { baixarPdfIndividual(exame); }}
                                                                        disabled={acaoOcupada}
                                                                        aria-label={`Gerar PDF do exame ${idExame}`}
                                                                    >
                                                                        {textoBotaoPdf}
                                                                    </button>
                                                                    <button
                                                                        className="btn-excluir-exame"
                                                                        type="button"
                                                                        onClick={function () { apagarExameIndividual(exame); }}
                                                                        disabled={acaoOcupada}
                                                                        aria-label={`Excluir exame ${idExame}`}
                                                                        title="Excluir este exame"
                                                                    >
                                                                        {textoBotaoExcluir}
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </React.Fragment>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}

                    {!carregando && examesFiltrados.length === 0 && (
                        <p className="mensagem-sem-exames">
                            {mensagemSemExames}
                        </p>
                    )}
                </section>

                {!carregando && examesOrdenados.length > 0 && (
                    <nav className="paginacao-historico" aria-label="Paginação do histórico">
                        <span>
                            Mostrando {indicePrimeiroItem + 1}–{indicePrimeiroItem + examesVisiveis.length} de {examesOrdenados.length} exames filtrados
                        </span>
                        {itensPorPagina !== 'todos' && (
                            <>
                                <button
                                    className="btn-ver-laudo"
                                    type="button"
                                    disabled={paginaCalculada === 1}
                                    onClick={function () { setPaginaAtual(paginaCalculada - 1); }}
                                >
                                    Anterior
                                </button>
                                <span>Página {paginaCalculada} de {totalPaginas}</span>
                                <button
                                    className="btn-ver-laudo"
                                    type="button"
                                    disabled={paginaCalculada === totalPaginas}
                                    onClick={function () { setPaginaAtual(paginaCalculada + 1); }}
                                >
                                    Próxima
                                </button>
                            </>
                        )}
                    </nav>
                )}
            </main>
        </div>
    );
}
