export function dadosResultado(exame) {
    return {
        registroId: exame.id,
        chaveExame: String(exame.id),
        chaveRelatorio: exame.imagem_url || String(exame.id),
        resultado: { resultado: exame.resultado_ia, confianca: exame.confianca_resultado,
            subtipo: exame.subtipo_ia, confianca_subtipo: exame.confianca_subtipo },
        previewUrl: exame.imagem_url,
        idPaciente: exame.codigo_exame_temp,
        nomePaciente: exame.nome_paciente_temp,
        dataExame: exame.data_exame ? new Date(exame.data_exame).toLocaleString('pt-BR') : '',
    };
}

export function filtrarExames(exames, { busca = '', resultado = '', inicio = '', fim = '' }) {
    const normalizar = (valor) => String(valor ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const procurado = normalizar(busca.trim());
    return exames.filter((exame) => {
        const corresponde = [exame.nome_paciente_temp, exame.codigo_exame_temp, exame.resultado_ia, exame.subtipo_ia]
            .some((valor) => normalizar(valor).includes(procurado));
        if (!corresponde || (resultado && exame.resultado_ia !== resultado)) return false;
        if (inicio || fim) {
            const data = new Date(exame.data_exame);
            if (Number.isNaN(data.getTime())) return false;
            const dia = `${data.getFullYear()}-${String(data.getMonth() + 1).padStart(2, '0')}-${String(data.getDate()).padStart(2, '0')}`;
            if ((inicio && dia < inicio) || (fim && dia > fim)) return false;
        }
        return true;
    });
}

export function ordenarExames(exames, ordem = 'recentes') {
    return [...exames].sort((a, b) => {
        if (ordem === 'paciente') {
            return String(a.nome_paciente_temp || '').localeCompare(String(b.nome_paciente_temp || ''), 'pt-BR', { sensitivity: 'base' })
                || String(a.id).localeCompare(String(b.id));
        }
        const dataA = new Date(a.data_exame).getTime() || 0;
        const dataB = new Date(b.data_exame).getTime() || 0;
        return (ordem === 'antigos' ? dataA - dataB : dataB - dataA)
            || String(a.id).localeCompare(String(b.id));
    });
}
