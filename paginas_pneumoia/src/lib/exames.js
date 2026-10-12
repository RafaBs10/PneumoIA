// Funções auxiliares para padronização, filtragem e ordenação dos exames

// Converte o registro do Supabase para o formato padrão utilizado pela interface
export function dadosResultado(exame) {
    let dataFormatada = '';
    if (exame.data_exame) {
        dataFormatada = new Date(exame.data_exame).toLocaleString('pt-BR');
    }

    let chaveDoRelatorio = String(exame.id);
    if (exame.imagem_url) {
        chaveDoRelatorio = exame.imagem_url;
    }

    return {
        registroId: exame.id,
        chaveExame: String(exame.id),
        chaveRelatorio: chaveDoRelatorio,
        resultado: {
            resultado: exame.resultado_ia,
            confianca: exame.confianca_resultado,
            subtipo: exame.subtipo_ia,
            confianca_subtipo: exame.confianca_subtipo
        },
        previewUrl: exame.imagem_url,
        idPaciente: exame.codigo_exame_temp,
        nomePaciente: exame.nome_paciente_temp,
        dataExame: dataFormatada,
    };
}

// Remove acentos e converte para minúsculas para busca flexível
function normalizarTexto(texto) {
    if (!texto) {
        return '';
    }
    return String(texto)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
}

// Filtra a lista de exames com base no texto digitado, diagnóstico e datas
export function filtrarExames(listaDeExames, opcoesFiltro) {
    const busca = opcoesFiltro.busca || '';
    const resultadoEsperado = opcoesFiltro.resultado || '';
    const dataInicial = opcoesFiltro.inicio || '';
    const dataFinal = opcoesFiltro.fim || '';

    const textoBuscado = normalizarTexto(busca.trim());

    return listaDeExames.filter(function (exame) {
        // Verifica se a busca bate com paciente, código, diagnóstico ou subtipo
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

        // Filtro por resultado (NORMAL ou PNEUMONIA)
        if (resultadoEsperado && exame.resultado_ia !== resultadoEsperado) {
            return false;
        }

        // Filtro por intervalo de datas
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

// Ordena os exames de acordo com a preferência selecionada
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
            // Padrão: mais recentes primeiro
            diferencaData = dataSegundo - dataPrimeiro;
        }

        if (diferencaData !== 0) {
            return diferencaData;
        }

        return String(primeiro.id).localeCompare(String(segundo.id));
    });
}
