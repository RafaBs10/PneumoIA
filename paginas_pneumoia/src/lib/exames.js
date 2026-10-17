// funcoes auxiliares para padronizar, filtrar, ordenar, agrupar e excluir os exames
import { removerLocal, chaveResultado, chaveRelatorio } from './rascunhos';

// converte o registro vindo do banco supabase para o formato usado nas telas
export function dadosResultado(exame) {
    let dataFormatada = '';
    if (exame.data_exame) {
        dataFormatada = new Date(exame.data_exame).toLocaleString('pt-BR');
    }

    let chaveDoRelatorio = String(exame.id);
    if (exame.imagem_url) {
        chaveDoRelatorio = exame.imagem_url;
    }

    let subtipoFormatado = exame.subtipo_ia;
    let confiancaSubtipoFormatada = exame.confianca_subtipo;
    if (String(exame.resultado_ia || '').toUpperCase() === 'PNEUMONIA' && String(exame.subtipo_ia || '').toUpperCase() === 'NORMAL') {
        subtipoFormatado = null;
        confiancaSubtipoFormatada = null;
    }

    return {
        registroId: exame.id,
        chaveExame: String(exame.id),
        chaveRelatorio: chaveDoRelatorio,
        resultado: {
            resultado: exame.resultado_ia,
            confianca: exame.confianca_resultado,
            subtipo: subtipoFormatado,
            confianca_subtipo: confiancaSubtipoFormatada
        },
        previewUrl: exame.imagem_url,
        idPaciente: exame.codigo_exame_temp,
        nomePaciente: exame.nome_paciente_temp,
        dataExame: dataFormatada,
    };
}

// monta a chave do localStorage que guarda os IDs de exames apagados por este usuario
function chaveExcluidosLocais(usuarioId) {
    return 'exames-excluidos:' + String(usuarioId || '');
}

// le a lista de IDs de exames que ja foram apagados pelo usuario neste navegador
export function lerIdsExcluidosLocais(usuarioId) {
    if (!usuarioId) {
        return new Set();
    }
    try {
        const textoSalvo = localStorage.getItem(chaveExcluidosLocais(usuarioId));
        if (!textoSalvo) {
            return new Set();
        }
        const listaIds = JSON.parse(textoSalvo);
        if (Array.isArray(listaIds)) {
            return new Set(listaIds.map(String));
        }
        return new Set();
    } catch {
        return new Set();
    }
}

// adiciona novos IDs na lista local de exames apagados
function registrarIdsExcluidosLocais(usuarioId, listaDeIds) {
    if (!usuarioId) {
        return;
    }
    try {
        const conjuntoAtual = lerIdsExcluidosLocais(usuarioId);
        for (let i = 0; i < listaDeIds.length; i++) {
            conjuntoAtual.add(String(listaDeIds[i]));
        }
        localStorage.setItem(chaveExcluidosLocais(usuarioId), JSON.stringify(Array.from(conjuntoAtual)));
    } catch {
        // segue normalmente caso o armazenamento local esteja cheio
    }
}

// remove da lista os exames que ja foram apagados pelo usuario
export function removerExamesExcluidosDaLista(usuarioId, listaDeExames) {
    if (!Array.isArray(listaDeExames)) {
        return [];
    }
    const idsExcluidos = lerIdsExcluidosLocais(usuarioId);
    if (idsExcluidos.size === 0) {
        return listaDeExames;
    }
    return listaDeExames.filter(function (exame) {
        return !idsExcluidos.has(String(exame.id));
    });
}

// apaga um ou mais exames do banco supabase, do storage de imagens e do cache local
export async function excluirExamesDoSistema(supabase, usuarioId, examesParaExcluir) {
    if (!Array.isArray(examesParaExcluir) || examesParaExcluir.length === 0) {
        return;
    }

    const listaIds = [];
    const nomesArquivosStorage = [];

    for (let i = 0; i < examesParaExcluir.length; i++) {
        const exame = examesParaExcluir[i];
        if (exame && exame.id !== undefined && exame.id !== null) {
            listaIds.push(exame.id);
        }

        // extrai o nome do arquivo da URL publica para tentar remover do bucket exames-imagens
        if (exame && exame.imagem_url) {
            const marcadorBucket = '/exames-imagens/';
            const posicaoBucket = String(exame.imagem_url).indexOf(marcadorBucket);
            if (posicaoBucket !== -1) {
                const caminhoArquivo = String(exame.imagem_url).slice(posicaoBucket + marcadorBucket.length);
                if (caminhoArquivo) {
                    nomesArquivosStorage.push(decodeURIComponent(caminhoArquivo));
                }
            }
        }
    }

    if (listaIds.length === 0) {
        return;
    }

    //apaga os registros na tabela exames do supabase
    const { error: erroExclusaoBanco } = await supabase
        .from('exames')
        .delete()
        .eq('medico_id', usuarioId)
        .in('id', listaIds);

    if (erroExclusaoBanco) {
        throw new Error('Não foi possível excluir o exame no banco de dados. Tente novamente.');
    }

    // 2. tenta remover as imagens correspondentes no supabase storage (se permitido)
    if (nomesArquivosStorage.length > 0) {
        try {
            await supabase.storage.from('exames-imagens').remove(nomesArquivosStorage);
        } catch {
            // se o storage nao permitir remocao direta, o registro principal ja foi removido
        }
    }

    //limpa os dados salvos no navegador (rascunhos de relatorio e cache IndexedDB)
    registrarIdsExcluidosLocais(usuarioId, listaIds);

    for (let i = 0; i < examesParaExcluir.length; i++) {
        const exame = examesParaExcluir[i];
        const idTexto = String(exame.id);
        try {
            localStorage.removeItem(chaveRelatorio(usuarioId, idTexto));
            if (exame.imagem_url) {
                localStorage.removeItem(chaveRelatorio(usuarioId, exame.imagem_url));
            }
            await removerLocal(chaveResultado(usuarioId, idTexto));
        } catch {
            // limpeza local opcional
        }
    }
}

// tira acentos e deixa tudo em letra minuscula para facilitar a busca
function normalizarTexto(texto) {
    if (!texto) {
        return '';
    }
    return String(texto)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
}

// verifica se o exame tem confianca baixa e entra na faixa de resultado inconclusivo
export function exameEhInconclusivo(exame) {
    if (!exame) {
        return false;
    }

    const confiancaPrincipal = Number(exame.confianca_resultado) || 0;
    const confiancaSubtipo = Number(exame.confianca_subtipo) || 0;
    const resultadoIa = String(exame.resultado_ia || '').toUpperCase();

    if (confiancaPrincipal > 0 && confiancaPrincipal < 70) {
        return true;
    }

    if (resultadoIa === 'PNEUMONIA' && confiancaSubtipo > 0 && confiancaSubtipo < 65) {
        return true;
    }

    return false;
}

// filtra a lista de exames pelo texto digitado, resultado/subtipo e intervalo de datas
export function filtrarExames(listaDeExames, opcoesFiltro) {
    const busca = opcoesFiltro.busca || '';
    const resultadoEsperado = opcoesFiltro.resultado || '';
    const dataInicial = opcoesFiltro.inicio || '';
    const dataFinal = opcoesFiltro.fim || '';

    const textoBuscado = normalizarTexto(busca.trim());

    return listaDeExames.filter(function (exame) {
        // procura o texto digitado no nome do paciente, codigo, resultado ou subtipo
        const camposParaBuscar = [
            exame.nome_paciente_temp,
            exame.codigo_exame_temp,
            exame.resultado_ia,
            exame.subtipo_ia
        ];

        let encontrouTexto = false;
        if (!textoBuscado) {
            encontrouTexto = true;
        } else {
            for (let i = 0; i < camposParaBuscar.length; i++) {
                const valorAtual = normalizarTexto(camposParaBuscar[i]);
                if (valorAtual.includes(textoBuscado)) {
                    encontrouTexto = true;
                    break;
                }
            }
        }

        if (!encontrouTexto) {
            return false;
        }

        // filtro por resultado geral, subtipo (bacteriana/viral) ou inconclusivo
        if (resultadoEsperado) {
            const resultadoIa = String(exame.resultado_ia || '').toUpperCase();
            const subtipoIa = String(exame.subtipo_ia || '').toUpperCase();

            if (resultadoEsperado === 'NORMAL') {
                if (resultadoIa !== 'NORMAL') {
                    return false;
                }
            } else if (resultadoEsperado === 'PNEUMONIA') {
                if (resultadoIa !== 'PNEUMONIA') {
                    return false;
                }
            } else if (resultadoEsperado === 'BACTERIAL') {
                if (resultadoIa !== 'PNEUMONIA' || !subtipoIa.includes('BACTERIAL')) {
                    return false;
                }
            } else if (resultadoEsperado === 'VIRAL') {
                if (resultadoIa !== 'PNEUMONIA' || !subtipoIa.includes('VIRAL')) {
                    return false;
                }
            } else if (resultadoEsperado === 'INCONCLUSIVO') {
                if (!exameEhInconclusivo(exame)) {
                    return false;
                }
            } else if (exame.resultado_ia !== resultadoEsperado) {
                return false;
            }
        }

        // filtro por data inicial e data final
        if (dataInicial || dataFinal) {
            const dataObjeto = new Date(exame.data_exame);
            if (Number.isNaN(dataObjeto.getTime())) {
                return false;
            }

            const ano = dataObjeto.getFullYear();
            const mes = String(dataObjeto.getMonth() + 1).padStart(2, '0');
            const dia = String(dataObjeto.getDate()).padStart(2, '0');
            const diaDoExame = `${ano}-${mes}-${dia}`;

            if (dataInicial && diaDoExame < dataInicial) {
                return false;
            }
            if (dataFinal && diaDoExame > dataFinal) {
                return false;
            }
        }

        return true;
    });
}

// ordena os exames por data (recentes ou antigos) ou por ordem alfabetica do paciente
export function ordenarExames(listaDeExames, criterio = 'recentes') {
    const listaCopiada = [...listaDeExames];

    return listaCopiada.sort(function (primeiro, segundo) {
        if (criterio === 'paciente') {
            const nomeA = String(primeiro.nome_paciente_temp || '');
            const nomeB = String(segundo.nome_paciente_temp || '');
            const comparacaoNome = nomeA.localeCompare(nomeB, 'pt-BR', { sensitivity: 'base' });
            if (comparacaoNome !== 0) {
                return comparacaoNome;
            }
            return String(primeiro.id).localeCompare(String(segundo.id));
        }

        const dataPrimeiro = new Date(primeiro.data_exame).getTime() || 0;
        const dataSegundo = new Date(segundo.data_exame).getTime() || 0;

        let diferencaData = 0;
        if (criterio === 'antigos') {
            diferencaData = dataPrimeiro - dataSegundo;
        } else {
            // padrao: coloca os exames mais novos no topo
            diferencaData = dataSegundo - dataPrimeiro;
        }

        if (diferencaData !== 0) {
            return diferencaData;
        }

        return String(primeiro.id).localeCompare(String(segundo.id));
    });
}

// descobre em qual grupo cada exame deve ficar dependendo da opcao escolhida na tela
function obterNomeDoGrupo(exame, criterioAgrupamento) {
    // 1. agrupamento por nome do paciente
    if (criterioAgrupamento === 'paciente') {
        if (exame.nome_paciente_temp && String(exame.nome_paciente_temp).trim()) {
            return 'Paciente: ' + String(exame.nome_paciente_temp).trim();
        }
        return 'Paciente: Não informado';
    }

    //agrupamento por diagnostico e subtipo da IA
    if (criterioAgrupamento === 'diagnostico') {
        const resultadoIa = String(exame.resultado_ia || '').toUpperCase();
        const subtipoIa = String(exame.subtipo_ia || '').toUpperCase();

        if (resultadoIa === 'NORMAL') {
            return 'Diagnóstico: Pulmão Normal';
        }
        if (resultadoIa === 'PNEUMONIA') {
            if (subtipoIa.includes('BACTERIAL')) {
                return 'Diagnóstico: Suspeita de Pneumonia Bacteriana';
            }
            if (subtipoIa.includes('VIRAL')) {
                return 'Diagnóstico: Suspeita de Pneumonia Viral';
            }
            return 'Diagnóstico: Suspeita de Pneumonia (Sem subtipo)';
        }
        return 'Diagnóstico: Não classificado';
    }

    //agrupamento por faixa de confianca do modelo (incluindo inconclusivos)
    if (criterioAgrupamento === 'confianca') {
        if (exameEhInconclusivo(exame)) {
            return 'Faixa de Confiança: Inconclusivo / Avaliação Complementar (< 70%)';
        }
        const confianca = Number(exame.confianca_resultado) || 0;
        if (confianca >= 85) {
            return 'Faixa de Confiança: Alta Consistência (85% ou mais)';
        }
        if (confianca >= 70) {
            return 'Faixa de Confiança: Consistência Moderada (70% a 84,9%)';
        }
        return 'Faixa de Confiança: Não informada';
    }

    //agrupamento por mes e ano do exame
    if (criterioAgrupamento === 'data') {
        const dataObjeto = new Date(exame.data_exame);
        if (!Number.isNaN(dataObjeto.getTime())) {
            const mesFormatado = String(dataObjeto.getMonth() + 1).padStart(2, '0');
            const anoFormatado = dataObjeto.getFullYear();
            return 'Período: ' + mesFormatado + '/' + anoFormatado;
        }
        return 'Período: Data não registrada';
    }

    return 'Todos os exames';
}

// separa uma lista de exames em blocos agrupados para mostrar na tabela do historico
export function agruparExames(listaDeExames, criterioAgrupamento = 'nenhum') {
    if (!criterioAgrupamento || criterioAgrupamento === 'nenhum') {
        return [
            {
                chaveGrupo: 'todos',
                tituloGrupo: '',
                itens: listaDeExames
            }
        ];
    }

    const mapaDeGrupos = new Map();

    for (let i = 0; i < listaDeExames.length; i++) {
        const exameAtual = listaDeExames[i];
        const tituloDoGrupo = obterNomeDoGrupo(exameAtual, criterioAgrupamento);

        if (!mapaDeGrupos.has(tituloDoGrupo)) {
            mapaDeGrupos.set(tituloDoGrupo, []);
        }
        mapaDeGrupos.get(tituloDoGrupo).push(exameAtual);
    }

    const gruposFormados = [];
    for (const [tituloGrupo, itensDoGrupo] of mapaDeGrupos.entries()) {
        gruposFormados.push({
            chaveGrupo: tituloGrupo,
            tituloGrupo: tituloGrupo,
            itens: itensDoGrupo
        });
    }

    return gruposFormados;
}
