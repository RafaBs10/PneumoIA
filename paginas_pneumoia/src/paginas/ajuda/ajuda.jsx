import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { lerPreferenciasLocais } from '../../lib/rascunhos';
import BarraLateral from '../../componentes/BarraLateral';
import logoPneumoIA from '../../assets/PneumoIA.png';
import '../dashboard/style.css';
import './style.css';

// topicos da central de ajuda que abrem ao clicar
const topicosAjuda = [
    {
        id: 'sobre-sistema',
        titulo: 'Qual é a função do PneumoIA no atendimento clínico?',
        texto: 'O PneumoIA é uma ferramenta de apoio à triagem radiológica para casos suspeitos de pneumonia. Ele analisa a radiografia de tórax e entrega uma estimativa de probabilidade para auxiliar médicos e enfermeiros na priorização do atendimento. O resultado do sistema funciona como uma segunda leitura e não substitui a avaliação presencial, a ausculta pulmonar e o diagnóstico final do médico.'
    },
    {
        id: 'envio-exame',
        titulo: 'Como enviar uma radiografia e gerar um laudo?',
        texto: 'Pelo Dashboard (clicando em Atender Paciente na fila do dia) ou pela aba Novo exame, informe o identificador do paciente e selecione a imagem do raio-X nos formatos PNG, JPG ou WEBP (até 25 MB). Durante o preenchimento, o rascunho fica salvo automaticamente no navegador. Ao finalizar a análise, você verá o resultado na tela, poderá ampliar a radiografia no zoom e baixar o relatório em PDF.'
    },
    {
        id: 'confianca-ia',
        titulo: 'Como interpretar a porcentagem de confiança e o aviso de exame inconclusivo?',
        texto: 'Resultados com confiança acima de 85% indicam que o padrão da imagem está bem definido para o modelo. Entre 70% e 84,9%, o achado é sugestivo e pede atenção redobrada à clínica do paciente. Quando a confiança geral fica abaixo de 70% (ou abaixo de 65% na definição entre bacteriana e viral), o sistema exibe um aviso de exame inconclusivo — o que geralmente acontece quando o raio-X está rodado, pouco inspirado ou com artefatos.'
    },
    {
        id: 'triagem-gravidade',
        titulo: 'Como funciona o quadro de sinais clínicos de gravidade na tela de resultado?',
        texto: 'Abaixo da radiografia, você pode marcar sinais clínicos observados no paciente durante a triagem: confusão mental, esforço respiratório (FR ≥ 30 irpm), queda de pressão arterial, saturação de O₂ menor que 90%, idade a partir de 65 anos e comorbidades. Com base nas diretrizes de Pneumonia Adquirida na Comunidade (PAC / CURB-65), o sistema indica a prioridade do caso e permite inserir esse resumo direto nas observações do PDF.'
    },
    {
        id: 'bacteriana-viral',
        titulo: 'Como o sistema diferencia a suspeita de pneumonia bacteriana e viral?',
        texto: 'Quando a análise principal aponta suspeita de pneumonia, uma segunda etapa avalia o padrão da opacidade pulmonar. Consolidações mais densas e concentradas em um lobo costumam puxar a probabilidade para o padrão bacteriano, enquanto infiltrados mais difusos e bilaterais tendem ao padrão viral. Essa estimativa serve apenas como referência inicial para correlacionar com o tempo de sintomas e exames de sangue.'
    },
    {
        id: 'configuracao-pdf',
        titulo: 'Como colocar meu nome, CRM ou COREN na assinatura automática dos PDFs?',
        texto: 'Entre em Configurações, no final da barra lateral esquerda, e preencha seu nome completo, cargo, registro profissional (CRM, COREN ou matrícula), unidade de saúde e setor. Ao salvar, todos os relatórios PDF gerados individualmente ou exportados em lote (.ZIP) na aba Histórico já sairão com a sua identificação e linha de assinatura preenchidas.'
    },
    {
        id: 'lgpd-privacidade',
        titulo: 'Proteção de dados de pacientes e adequação à LGPD (Lei nº 13.709/2018)',
        texto: 'O tratamento de dados e imagens no PneumoIA segue o Art. 11, inciso II, alínea "f" da LGPD, sendo voltado exclusivamente para a tutela da saúde por profissionais da área. O sistema coleta apenas o identificador do atendimento e a radiografia, sem pedir CPF ou endereço. Além disso, qualquer exame pode ser excluído definitivamente pelo profissional no Dashboard ou no Histórico, apagando o registro do banco de dados e a imagem armazenada.'
    },
    {
        id: 'termos-sigilo',
        titulo: 'Termos de uso, sigilo profissional e uso em computadores compartilhados',
        texto: 'O uso do sistema exige respeito ao sigilo de prontuários e imagens médicas previsto pelos conselhos de classe (CFM e COFEN), sendo proibido compartilhar exames fora da equipe de assistência. Se você estiver usando um computador compartilhado no hospital ou posto de saúde, lembre-se de usar o botão "Limpar rascunhos e dados locais" na aba Configurações e clicar em "Sair" ao encerrar o seu plantão.'
    }
];

export default function CentralDeAjuda() {
    const navegar = useNavigate();

    const [identificacaoTopo, setIdentificacaoTopo] = useState('Carregando...');
    const [termoBusca, setTermoBusca] = useState('');
    const [abertoId, setAbertoId] = useState('');

    useEffect(function () {
        async function carregarUsuarioLogado() {
            const resposta = await supabase.auth.getUser();
            const usuario = resposta?.data?.user;

            if (usuario) {
                const preferenciasSalvas = lerPreferenciasLocais(usuario.id, 'medico') || {};

                let nomeExibicao = 'Profissional';
                if (preferenciasSalvas.medicoNome) {
                    nomeExibicao = preferenciasSalvas.medicoNome;
                } else if (usuario.user_metadata && usuario.user_metadata.nome) {
                    nomeExibicao = usuario.user_metadata.nome;
                } else if (usuario.email) {
                    nomeExibicao = usuario.email;
                }

                let cargoSalvo = 'Médico(a)';
                if (preferenciasSalvas.cargo) {
                    cargoSalvo = preferenciasSalvas.cargo;
                } else if (usuario.user_metadata && usuario.user_metadata.cargo) {
                    cargoSalvo = usuario.user_metadata.cargo;
                }

                let prefixo = 'Dr(a).';
                if (cargoSalvo === 'Enfermeiro(a)') {
                    prefixo = 'Enf(a).';
                } else if (cargoSalvo === 'Técnico(a) em Enfermagem / Radiologia') {
                    prefixo = 'Téc.';
                } else if (cargoSalvo === 'Estudante / Residente') {
                    prefixo = 'Acad.';
                }

                setIdentificacaoTopo(prefixo + ' ' + nomeExibicao);
            }
        }

        carregarUsuarioLogado();
    }, []);

    async function fazerLogout() {
        await supabase.auth.signOut();
        navegar('/login');
    }

    function clicarItem(id) {
        if (abertoId === id) {
            setAbertoId('');
        } else {
            setAbertoId(id);
        }
    }

    const listaFiltrada = topicosAjuda.filter(function (item) {
        const busca = termoBusca.trim().toLowerCase();
        if (!busca) {
            return true;
        }
        return (
            item.titulo.toLowerCase().includes(busca) ||
            item.texto.toLowerCase().includes(busca)
        );
    });

    return (
        <div className="tela-dashboard">
            <BarraLateral />

            <main className="conteudo-principal">
                <header className="cabecalho-dashboard">
                    <h1 className="titulo-pagina">
                        <span className="icone-pulmao">
                            <img src={logoPneumoIA} alt="Logo PneumoIA" className="logo-img-lateral" />
                        </span>
                        Central de ajuda
                    </h1>
                    <div className="area-usuario-header">
                        <span className="usuario-logado">{identificacaoTopo}</span>
                        <button onClick={fazerLogout} className="btn-logout-header" title="Encerrar sessão">
                            Sair
                        </button>
                    </div>
                </header>

                <div className="topo-ajuda">
                    <p className="subtitulo-ajuda">
                        Tire dúvidas sobre o funcionamento do sistema, critérios de triagem e proteção de dados (LGPD).
                    </p>
                    <input
                        type="search"
                        className="busca-ajuda"
                        placeholder="Buscar assunto..."
                        value={termoBusca}
                        onChange={function (evento) { setTermoBusca(evento.target.value); }}
                    />
                </div>

                <section className="cartao-lista-ajuda">
                    {listaFiltrada.length === 0 && (
                        <p className="ajuda-sem-resultado">
                            Nenhum assunto encontrado para essa busca.
                        </p>
                    )}

                    {listaFiltrada.length > 0 && listaFiltrada.map(function (item) {
                        const estaAberto = abertoId === item.id;

                        let classeLinha = 'linha-ajuda';
                        let classeSeta = 'seta-ajuda';
                        if (estaAberto) {
                            classeLinha = 'linha-ajuda linha-ajuda-aberta';
                            classeSeta = 'seta-ajuda seta-ajuda-aberta';
                        }

                        return (
                            <div key={item.id} className={classeLinha}>
                                <button
                                    type="button"
                                    className="botao-pergunta-ajuda"
                                    onClick={function () { clicarItem(item.id); }}
                                    aria-expanded={estaAberto}
                                >
                                    <span>{item.titulo}</span>
                                    <span className={classeSeta} aria-hidden="true">▾</span>
                                </button>

                                {estaAberto && (
                                    <div className="aba-resposta-ajuda">
                                        <p>{item.texto}</p>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </section>
            </main>
        </div>
    );
}
