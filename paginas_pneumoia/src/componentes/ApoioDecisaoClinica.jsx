import React, { useState } from 'react';

// componente que mostra uma orientacao clara e humana logo abaixo do raio-x
// pensado para ajudar qualquer profissional de saude na triagem (medico, enfermeiro ou tecnico)
export default function ApoioDecisaoClinica({ resultado, onInserirObservacoes }) {
    // guarda os sinais e sintomas que o profissional pode marcar sobre o paciente
    // todos comecam desmarcados (false) e atualizam a recomendacao na hora quando clicados
    const [sinaisDoPaciente, setSinaisDoPaciente] = useState({
        idoso: false,
        faltaDeAr: false,
        saturacaoBaixa: false,
        febreOuTosse: false,
        pressaoBaixaOuConfusao: false,
        doencasCronicas: false,
        imunidadeBaixa: false,
        sintomasProlongados: false
    });

    // se o exame ainda nao tiver resultado carregado, nao desenha nada na tela
    if (!resultado || !resultado.resultado) {
        return null;
    }

    // inverte o estado de um sinal quando o profissional clica no checkbox
    function alternarSinal(nomeDoSinal) {
        setSinaisDoPaciente(function (estadoAnterior) {
            const novoEstado = { ...estadoAnterior };
            if (novoEstado[nomeDoSinal]) {
                novoEstado[nomeDoSinal] = false;
            } else {
                novoEstado[nomeDoSinal] = true;
            }
            return novoEstado;
        });
    }

    // organiza os valores vindos da IA usando if/else explicito
    const classificacaoIa = String(resultado.resultado).toUpperCase();

    let subtipoIa = '';
    if (resultado.subtipo) {
        subtipoIa = String(resultado.subtipo).toUpperCase();
    }

    let confiancaGeral = 0;
    if (resultado.confianca) {
        confiancaGeral = Number(resultado.confianca);
    }

    let confiancaSubtipo = 0;
    if (resultado.confianca_subtipo) {
        confiancaSubtipo = Number(resultado.confianca_subtipo);
    }

    // verifica se a IA classificou como normal, bacteriana ou viral
    let ehNormal = false;
    if (classificacaoIa === 'NORMAL') {
        ehNormal = true;
    }

    let ehBacteriana = false;
    let ehViral = false;
    if (!ehNormal) {
        if (subtipoIa.includes('BACTERIAL')) {
            ehBacteriana = true;
        } else if (subtipoIa.includes('VIRAL')) {
            ehViral = true;
        }
    }

    // regra de incerteza: se a confianca geral for menor que 70% (ou subtipo menor que 65%),
    // avisa que o resultado e inconclusivo e precisa de avaliacao complementar
    let baixaConfiancaGeral = false;
    if (confiancaGeral > 0 && confiancaGeral < 70) {
        baixaConfiancaGeral = true;
    }

    let baixaConfiancaSubtipo = false;
    if (!ehNormal && confiancaSubtipo > 0 && confiancaSubtipo < 65) {
        baixaConfiancaSubtipo = true;
    }

    let ehInconclusivo = false;
    if (baixaConfiancaGeral || baixaConfiancaSubtipo) {
        ehInconclusivo = true;
    }

    // soma pontos de gravidade conforme os sinais marcados (idade, falta de ar e pressao/confusao)
    let pontosDeGravidade = 0;
    if (sinaisDoPaciente.idoso) {
        pontosDeGravidade = pontosDeGravidade + 1;
    }
    if (sinaisDoPaciente.faltaDeAr) {
        pontosDeGravidade = pontosDeGravidade + 1;
    }
    if (sinaisDoPaciente.pressaoBaixaOuConfusao) {
        pontosDeGravidade = pontosDeGravidade + 2;
    }

    // define a cor da etiqueta (verde, amarela ou vermelha) usando as classes que ja existem no index.css
    let classeBadgePrioridade = 'resultado resultado-normal';
    let textoBadgePrioridade = 'Baixo Risco • Acompanhamento Simples';
    let resumoEncaminhamento = 'O paciente não apresenta sinais graves marcados. Pode ser avaliado em consulta comum ou acompanhamento domiciliar, conforme orientação médica.';

    if (sinaisDoPaciente.saturacaoBaixa || sinaisDoPaciente.pressaoBaixaOuConfusao || pontosDeGravidade >= 3) {
        classeBadgePrioridade = 'resultado resultado-critico';
        textoBadgePrioridade = 'Prioridade Alta • Atendimento Hospitalar';
        resumoEncaminhamento = 'Presença de sinais de alerta importantes. Recomenda-se encaminhamento imediato para avaliação médica hospitalar, controle de oxigênio e exames de urgência.';
    } else if (!ehNormal || ehInconclusivo || pontosDeGravidade >= 1 || sinaisDoPaciente.doencasCronicas || sinaisDoPaciente.imunidadeBaixa) {
        classeBadgePrioridade = 'resultado resultado-suspeito';
        textoBadgePrioridade = 'Atenção Moderada • Avaliação Presencial';
        resumoEncaminhamento = 'Recomenda-se avaliação médica presencial e realização de exames complementares para definir o tratamento adequado.';
    }

    // monta a explicacao simples sobre o que aparece na imagem do raio-x
    let explicacaoDaImagem = '';
    if (ehNormal) {
        explicacaoDaImagem = 'A inteligência artificial não encontrou manchas claras de pneumonia nesta radiografia. Mesmo assim, se a pessoa estiver muito mal, vale lembrar que no começo da doença o raio-X pode parecer normal.';
    } else if (ehBacteriana) {
        explicacaoDaImagem = 'A imagem apresenta áreas mais brancas e concentradas (consolidações ou infiltrados), um padrão que costuma aparecer em infecções causadas por bactérias.';
    } else if (ehViral) {
        explicacaoDaImagem = 'A imagem apresenta manchas mais espalhadas e suaves nos dois pulmões (aspecto esbranquiçado difuso), padrão comum em gripes fortes e viroses respiratórias.';
    } else {
        explicacaoDaImagem = 'Foram identificadas manchas nos pulmões que sugerem inflamação ou acúmulo de secreção, exigindo avaliação clínica.';
    }

    // monta a lista de orientacoes praticas de acordo com o caso
    const orientacoesPraticas = [];

    if (ehInconclusivo) {
        orientacoesPraticas.push(
            'Resultado inconclusivo (avaliação complementar necessária): a pontuação da IA ficou em uma faixa de dúvida. Não confie apenas na imagem e peça avaliação médica com exames de sangue ou tomografia.'
        );
    }

    if (ehNormal) {
        if (sinaisDoPaciente.febreOuTosse || sinaisDoPaciente.faltaDeAr || sinaisDoPaciente.saturacaoBaixa) {
            orientacoesPraticas.push(
                'Paciente com sintomas fortes mesmo com raio-X normal: até 1 em cada 3 casos iniciais não aparece bem no raio-X simples. Vale investigar com exames de sangue ou tomografia.'
            );
        } else {
            orientacoesPraticas.push(
                'Manter observação e hidratação. Orientar o paciente a procurar atendimento se tiver febre persistente, falta de ar ou piora da tosse.'
            );
        }
    } else if (ehBacteriana) {
        orientacoesPraticas.push(
            'Suspeita de causa bacteriana: o médico deve avaliar a necessidade de iniciar antibiótico adequado ao perfil do paciente (levando em conta se ele tem outras doenças crônicas).'
        );
        orientacoesPraticas.push(
            'Exames de sangue (como hemograma e marcadores de inflamação) ajudam a confirmar a gravidade e acompanhar a melhora nos primeiros 3 a 4 dias.'
        );
    } else if (ehViral) {
        orientacoesPraticas.push(
            'Suspeita de causa viral: o cuidado principal envolve hidratação, controle da febre e acompanhamento da respiração. Se os sintomas começaram há menos de 2 dias, o médico pode avaliar uso de antiviral.'
        );
        orientacoesPraticas.push(
            'Evitar uso de antibióticos por conta própria, pois eles não funcionam contra vírus e só devem ser usados se o médico identificar infecção bacteriana junto.'
        );
    }

    if (sinaisDoPaciente.saturacaoBaixa) {
        orientacoesPraticas.push(
            'Oxigênio baixo no sangue (menor ou igual a 90%): sinal de alerta importante. O paciente precisa de avaliação imediata para receber oxigênio suplementar.'
        );
    }

    if (sinaisDoPaciente.imunidadeBaixa || sinaisDoPaciente.sintomasProlongados) {
        orientacoesPraticas.push(
            'Imunidade baixa ou sintomas há mais de 1 semana: além de pneumonia comum, é importante investigar outras causas como tuberculose, fungos ou problemas cardíacos/pulmonares prévios.'
        );
    }

    // copia o resumo das orientacoes direto para o campo de observacoes do PDF
    function copiarOrientacaoParaRelatorio() {
        if (typeof onInserirObservacoes !== 'function') {
            return;
        }

        let tituloDiagnostico = 'Suspeita de Pneumonia';
        if (ehNormal) {
            tituloDiagnostico = 'Pulmão Normal';
        } else if (ehBacteriana) {
            tituloDiagnostico = 'Suspeita de Pneumonia Bacteriana';
        } else if (ehViral) {
            tituloDiagnostico = 'Suspeita de Pneumonia Viral';
        }

        let observacaoIncerteza = '';
        if (ehInconclusivo) {
            observacaoIncerteza = ' (Resultado inconclusivo - requer avaliação complementar)';
        }

        const linhasDoTexto = [
            'Resumo da Triagem e Orientação Clínica:',
            '- Resultado da análise por IA: ' + tituloDiagnostico + ' com confiança de ' + confiancaGeral.toFixed(1) + '%' + observacaoIncerteza + '.',
            '- Classificação de prioridade: ' + textoBadgePrioridade.replace('•', '-') + '. ' + resumoEncaminhamento,
            '- O que foi observado: ' + explicacaoDaImagem,
            '- Recomendações: ' + orientacoesPraticas.join(' '),
            'Importante: Este relatório é uma ferramenta de apoio à triagem e não substitui a avaliação presencial.'
        ];

        onInserirObservacoes(linhasDoTexto.join('\n'));
    }

    return (
        <div className="apoio-secao">
            <p className="resultado-label-imagem">Orientação e Triagem do Paciente</p>

            {/* card azul claro no mesmo estilo do diagnostico da IA */}
            <div className="apoio-card-resumo">
                <div className="apoio-topo-resumo">
                    <span className="resultado-card-titulo">Interpretação do Resultado</span>
                    <span className={classeBadgePrioridade}>{textoBadgePrioridade}</span>
                </div>

                <p className="apoio-texto-principal">{explicacaoDaImagem}</p>

                <p className="apoio-aviso-leve">
                    Lembrete: A radiografia sozinha não confirma com certeza absoluta o tipo de microrganismo, pois diferentes infecções podem causar manchas parecidas.
                </p>
            </div>

            {/* lista de sinais do paciente com o mesmo visual das tabelas do sistema */}
            <div className="apoio-quadro-sinais">
                <div className="apoio-quadro-cabecalho">
                    <span>Sinais apresentados pelo paciente (marque o que estiver presente)</span>
                </div>

                <div className="apoio-lista-sinais">
                    <label className="apoio-linha-sinal">
                        <input
                            type="checkbox"
                            checked={sinaisDoPaciente.febreOuTosse}
                            onChange={function () { alternarSinal('febreOuTosse'); }}
                        />
                        <span>Febre alta (acima de 38°C), tosse com catarro ou dor no peito ao respirar</span>
                    </label>

                    <label className="apoio-linha-sinal">
                        <input
                            type="checkbox"
                            checked={sinaisDoPaciente.faltaDeAr}
                            onChange={function () { alternarSinal('faltaDeAr'); }}
                        />
                        <span>Falta de ar (cansaço para falar ou respiração muito acelerada)</span>
                    </label>

                    <label className="apoio-linha-sinal">
                        <input
                            type="checkbox"
                            checked={sinaisDoPaciente.saturacaoBaixa}
                            onChange={function () { alternarSinal('saturacaoBaixa'); }}
                        />
                        <span>Oxigenação do sangue baixa no oxímetro (saturação de O₂ em 90% ou menos)</span>
                    </label>

                    <label className="apoio-linha-sinal">
                        <input
                            type="checkbox"
                            checked={sinaisDoPaciente.idoso}
                            onChange={function () { alternarSinal('idoso'); }}
                        />
                        <span>Paciente idoso (65 anos ou mais)</span>
                    </label>

                    <label className="apoio-linha-sinal">
                        <input
                            type="checkbox"
                            checked={sinaisDoPaciente.pressaoBaixaOuConfusao}
                            onChange={function () { alternarSinal('pressaoBaixaOuConfusao'); }}
                        />
                        <span>Pressão arterial muito baixa, tontura forte ou confusão mental / sonolência</span>
                    </label>

                    <label className="apoio-linha-sinal">
                        <input
                            type="checkbox"
                            checked={sinaisDoPaciente.doencasCronicas}
                            onChange={function () { alternarSinal('doencasCronicas'); }}
                        />
                        <span>Possui problemas crônicos de saúde (diabetes, problemas cardíacos, renais ou pulmonares)</span>
                    </label>

                    <label className="apoio-linha-sinal">
                        <input
                            type="checkbox"
                            checked={sinaisDoPaciente.imunidadeBaixa}
                            onChange={function () { alternarSinal('imunidadeBaixa'); }}
                        />
                        <span>Imunidade baixa (tratamento oncológico, HIV ou uso contínuo de corticoides)</span>
                    </label>

                    <label className="apoio-linha-sinal">
                        <input
                            type="checkbox"
                            checked={sinaisDoPaciente.sintomasProlongados}
                            onChange={function () { alternarSinal('sintomasProlongados'); }}
                        />
                        <span>Sintomas que já duram mais de 1 semana ou contato com poeira/mofo/aves</span>
                    </label>
                </div>
            </div>

            {/* orientacoes praticas de encaminhamento */}
            <div className="apoio-card-orientacoes">
                <span className="resultado-card-titulo">Recomendações de Cuidado e Encaminhamento</span>
                <p className="apoio-encaminhamento-destaque">{resumoEncaminhamento}</p>

                <ul className="apoio-lista-passos">
                    {orientacoesPraticas.map(function (passo, indice) {
                        return <li key={indice}>{passo}</li>;
                    })}
                </ul>

                <button
                    type="button"
                    className="apoio-botao-relatorio"
                    onClick={copiarOrientacaoParaRelatorio}
                >
                    Adicionar orientação nas Observações do PDF
                </button>
            </div>
        </div>
    );
}