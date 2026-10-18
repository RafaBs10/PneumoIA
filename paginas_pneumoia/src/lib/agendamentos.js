// gerenciador de agendamentos e fila de pacientes a serem atendidos

const AGENDAMENTOS_PADRAO = [
    {
        id: 'AG-1',
        nome: 'Mariana Silva Santos',
        prontuario: 'RX-84910',
        telefone: '(11) 98765-4321',
        data: 'Hoje',
        horario: '14:30',
        idade: '34 anos',
        sintomas: 'Tosse seca há 5 dias e febre baixa persistente',
        foto: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&auto=format&fit=crop&q=80'
    },
    {
        id: 'AG-2',
        nome: 'Carlos Eduardo Lima',
        prontuario: 'RX-84911',
        telefone: '(11) 99123-8844',
        data: 'Hoje',
        horario: '15:15',
        idade: '58 anos',
        sintomas: 'Falta de ar progressiva e expectoração amarelada',
        foto: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&auto=format&fit=crop&q=80'
    },
    {
        id: 'AG-3',
        nome: 'Beatriz Santos Oliveira',
        prontuario: 'RX-84912',
        telefone: '(11) 97654-1230',
        data: 'Hoje',
        horario: '16:00',
        idade: '27 anos',
        sintomas: 'Febre de 38.8°C com calafrios e dor pleurítica',
        foto: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&auto=format&fit=crop&q=80'
    },
    {
        id: 'AG-4',
        nome: 'Roberto Nogueira',
        prontuario: 'RX-84913',
        telefone: '(11) 98234-5566',
        data: 'Hoje',
        horario: '16:45',
        idade: '62 anos',
        sintomas: 'Tosse produtiva intensa e dor na base do pulmão direito',
        foto: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&auto=format&fit=crop&q=80'
    }
];

function obterChaveAgendamentos(usuarioId) {
    return 'pneumoia_agendamentos_' + String(usuarioId || 'geral');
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
            return JSON.parse(salvo);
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
        // segue se o armazenamento local nao estiver disponivel
    }
}

// remove o paciente da fila de agendamento e registra o motivo da desmarcacao
export function desmarcarAgendamento(usuarioId, idAgendamento, motivo) {
    const listaAtual = carregarAgendamentos(usuarioId);
    const pacienteDesmarcado = listaAtual.find(function (item) {
        return item.id === idAgendamento;
    });

    const novaLista = listaAtual.filter(function (item) {
        return item.id !== idAgendamento;
    });

    salvarAgendamentos(usuarioId, novaLista);

    // salva no historico de cancelamentos com motivo e data
    if (pacienteDesmarcado) {
        try {
            const chaveCanc = obterChaveCancelamentos(usuarioId);
            const cancelamentosAtuais = JSON.parse(localStorage.getItem(chaveCanc) || '[]');
            cancelamentosAtuais.push({
                paciente: pacienteDesmarcado,
                motivo: motivo || 'Sem motivo especificado',
                dataCancelamento: new Date().toISOString()
            });
            localStorage.setItem(chaveCanc, JSON.stringify(cancelamentosAtuais));
        } catch {
            // segue normalmente caso o armazenamento esteja cheio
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
