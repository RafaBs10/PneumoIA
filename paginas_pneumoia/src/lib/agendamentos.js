// gerenciador de agendamentos e fila de pacientes a serem atendidos

const AGENDAMENTOS_PADRAO = [
    {
        id: 'AG-1',
        nome: 'Mariana Silva Santos',
        prontuario: 'RX-84910',
        data: 'Hoje',
        horario: '08:30',
        sintomas: 'Tosse seca há 5 dias e febre baixa persistente',
        foto: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80'
    },
    {
        id: 'AG-2',
        nome: 'Carlos Eduardo Lima',
        prontuario: 'RX-84911',
        data: 'Hoje',
        horario: '09:15',
        sintomas: 'Falta de ar progressiva e expectoração amarelada',
        foto: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'
    },
    {
        id: 'AG-3',
        nome: 'Beatriz Santos Oliveira',
        prontuario: 'RX-84912',
        data: 'Hoje',
        horario: '10:00',
        sintomas: 'Febre de 38.8°C com calafrios e dor pleurítica',
        foto: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80'
    },
    {
        id: 'AG-4',
        nome: 'Roberto Nogueira',
        prontuario: 'RX-84913',
        data: 'Hoje',
        horario: '10:45',
        sintomas: 'Tosse produtiva intensa e dor na base do pulmão direito',
        foto: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80'
    },
    {
        id: 'AG-5',
        nome: 'Juliana Ferreira Costa',
        prontuario: 'RX-84914',
        data: 'Hoje',
        horario: '11:30',
        sintomas: 'Dor torácica ventilatório-dependente e dispneia leve',
        foto: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
    },
    {
        id: 'AG-6',
        nome: 'Fernando Henrique Dias',
        prontuario: 'RX-84915',
        data: 'Hoje',
        horario: '13:30',
        sintomas: 'Tosse persistente há 2 semanas e cansaço aos esforços',
        foto: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=150&auto=format&fit=crop&q=80'
    },
    {
        id: 'AG-7',
        nome: 'Patrícia Helena Mendes',
        prontuario: 'RX-84916',
        data: 'Hoje',
        horario: '14:15',
        sintomas: 'Febre alta súbita, tosse com secreção esverdeada e mialgia',
        foto: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=150&auto=format&fit=crop&q=80'
    },
    {
        id: 'AG-8',
        nome: 'Marcos Vinícius Azevedo',
        prontuario: 'RX-84917',
        data: 'Hoje',
        horario: '15:00',
        sintomas: 'Desconforto respiratório noturno e estertores crepitantes',
        foto: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&auto=format&fit=crop&q=80'
    },
    {
        id: 'AG-9',
        nome: 'Camila Rodrigues Alves',
        prontuario: 'RX-84918',
        data: 'Hoje',
        horario: '15:45',
        sintomas: 'Crise de tosse seca pós-viral e dor subesternal',
        foto: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&auto=format&fit=crop&q=80'
    },
    {
        id: 'AG-10',
        nome: 'Lucas Gabriel Moreira',
        prontuario: 'RX-84919',
        data: 'Hoje',
        horario: '16:30',
        sintomas: 'Sensação de opressão no peito e febrícula vespertina',
        foto: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=150&auto=format&fit=crop&q=80'
    }
];

function obterChaveAgendamentos(usuarioId) {
    return 'pneumoia_agendamentos_v3_' + String(usuarioId || 'geral');
}

function obterChaveCancelamentos(usuarioId) {
    return 'pneumoia_cancelamentos_' + String(usuarioId || 'geral');
}

// recupera a lista de pacientes com horario marcado no dia
export function carregarAgendamentos(usuarioId) {
    try {
        const chave = obterChaveAgendamentos(usuarioId);
        const salvo = localStorage.getItem(chave);
        if (salvo !== null) {
            const parsed = JSON.parse(salvo);
            if (Array.isArray(parsed)) {
                return parsed;
            }
        }
        // se ainda nao tiver nada salvo, inicializa com os agendamentos padrao
        localStorage.setItem(chave, JSON.stringify(AGENDAMENTOS_PADRAO));
        return AGENDAMENTOS_PADRAO;
    } catch {
        return AGENDAMENTOS_PADRAO;
    }
}

// salva a lista de agendamentos no armazenamento local
export function salvarAgendamentos(usuarioId, lista) {
    try {
        const chave = obterChaveAgendamentos(usuarioId);
        localStorage.setItem(chave, JSON.stringify(lista));
    } catch {
        throw new Error('Não foi possível atualizar a fila neste navegador. Confira o espaço disponível e tente novamente.');
    }
}

// remove o paciente da fila de agendamento e registra o motivo da desmarcacao
export function desmarcarAgendamento(usuarioId, idAgendamento, motivo) {
    if (!motivo?.trim()) throw new Error('Informe o motivo da desmarcação.');
    const listaAtual = carregarAgendamentos(usuarioId);
    const pacienteDesmarcado = listaAtual.find(function (item) {
        return item.id === idAgendamento;
    });

    const novaLista = listaAtual.filter(function (item) {
        return item.id !== idAgendamento;
    });

    // salva no historico de cancelamentos com motivo e data
    if (pacienteDesmarcado) {
        const chaveCanc = obterChaveCancelamentos(usuarioId);
        let historicoAnterior;
        try {
            historicoAnterior = localStorage.getItem(chaveCanc);
            const cancelamentosAtuais = JSON.parse(historicoAnterior || '[]');
            if (!Array.isArray(cancelamentosAtuais)) throw new Error('Histórico inválido.');
            cancelamentosAtuais.push({
                paciente: pacienteDesmarcado,
                motivo: motivo.trim(),
                dataCancelamento: new Date().toISOString()
            });
            localStorage.setItem(chaveCanc, JSON.stringify(cancelamentosAtuais));
        } catch {
            throw new Error('Não foi possível registrar a desmarcação neste navegador. O paciente foi mantido na fila.');
        }
        try {
            salvarAgendamentos(usuarioId, novaLista);
        } catch (erro) {
            try {
                if (historicoAnterior === null) localStorage.removeItem(chaveCanc);
                else localStorage.setItem(chaveCanc, historicoAnterior);
            } catch { /* O navegador pode ter bloqueado o armazenamento. */ }
            throw erro;
        }
    }

    return novaLista;
}

// remove o paciente da fila apos ser atendido
export function removerPacienteAtendido(usuarioId, idAgendamento) {
    const listaAtual = carregarAgendamentos(usuarioId);
    const novaLista = listaAtual.filter(function (item) {
        return item.id !== idAgendamento;
    });
    salvarAgendamentos(usuarioId, novaLista);
    return novaLista;
}
