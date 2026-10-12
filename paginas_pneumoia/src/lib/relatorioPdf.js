const MARGEM = 18;
const LARGURA = 174;
const LIMITE = 264;

function texto(valor, alternativa = 'Não informado') {
    const limpo = Array.from(String(valor ?? '')).filter((caractere) => {
        const codigo = caractere.charCodeAt(0);
        return codigo !== 127 && (codigo >= 32 || [9, 10, 13].includes(codigo));
    }).join('').trim();
    return limpo || alternativa;
}

function percentual(valor) {
    if (valor === null || valor === undefined || valor === '') return 'Não informado';
    const numero = Number(valor);
    return Number.isFinite(numero) && numero >= 0 && numero <= 100
        ? numero.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + '%'
        : 'Não informado';
}

export function nomeArquivoRelatorio(idExame) {
    const identificador = texto(idExame, 'exame').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').slice(0, 60);
    return `PneumoIA-relatorio-${identificador || 'exame'}.pdf`;
}

export async function carregarImagemRelatorio(url) {
    if (!url) throw new Error('A radiografia está indisponível. Abra novamente o exame pelo Histórico.');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    let objectUrl;
    try {
        const resposta = await fetch(url, { signal: controller.signal, credentials: 'omit' });
        if (!resposta.ok) throw new Error('Não foi possível carregar a radiografia. Tente novamente.');
        const arquivo = await resposta.blob();
        if (!arquivo.size || arquivo.size > 25 * 1024 * 1024) {
            throw new Error('A radiografia precisa ter tamanho entre 1 byte e 25 MB para gerar o PDF.');
        }
        objectUrl = URL.createObjectURL(arquivo);
        const imagem = new Image();
        imagem.src = objectUrl;
        await imagem.decode();
        if (!imagem.naturalWidth || !imagem.naturalHeight) throw new Error('Radiografia inválida.');
        const escala = Math.min(1, 2400 / Math.max(imagem.naturalWidth, imagem.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(imagem.naturalWidth * escala));
        canvas.height = Math.max(1, Math.round(imagem.naturalHeight * escala));
        const contexto = canvas.getContext('2d');
        if (!contexto) throw new Error('Seu navegador não conseguiu preparar a radiografia.');
        contexto.fillStyle = '#fff';
        contexto.fillRect(0, 0, canvas.width, canvas.height);
        contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);
        return { dataUrl: canvas.toDataURL('image/png'), largura: canvas.width, altura: canvas.height };
    } catch (erro) {
        if (erro.name === 'AbortError') throw new Error('O carregamento da radiografia demorou demais. Tente novamente.');
        if (erro instanceof TypeError || erro.name === 'EncodingError') {
            throw new Error('Não foi possível ler a radiografia. Confira a conexão e reabra o exame pelo Histórico.');
        }
        throw erro;
    } finally {
        clearTimeout(timeout);
        if (objectUrl) URL.revokeObjectURL(objectUrl);
    }
}

// Recebe apenas dados do exame: a exportação não realiza nova inferência nem cria achados clínicos.
export async function montarRelatorioPdf({ nomePaciente, idExame, dataExame, medicoNome, crm,
    instituicao, observacoes, resultado, imagem, emitidoEm = new Date() }) {
    if (!resultado || !['NORMAL', 'PNEUMONIA'].includes(resultado.resultado)) {
        throw new Error('O exame precisa ter uma análise concluída antes de gerar o PDF.');
    }
    if (!String(medicoNome ?? '').trim()) throw new Error('Informe o nome do médico para gerar o relatório.');
    if (!imagem?.dataUrl || !(imagem.largura > 0) || !(imagem.altura > 0)) {
        throw new Error('A radiografia está indisponível. Não foi gerado um relatório incompleto.');
    }

    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    pdf.setProperties({ title: 'PneumoIA - Relatório de apoio à triagem', author: texto(medicoNome),
        subject: 'Registro do exame e resultado da análise automatizada', creator: 'PneumoIA' });
    let y = 42;

    function cabecalho() {
        pdf.setFillColor(24, 52, 85);
        pdf.rect(0, 0, 210, 30, 'F');
        pdf.setTextColor(255, 255, 255);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(20);
        pdf.text('PneumoIA', MARGEM, 13);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(10);
        pdf.text('Relatório de apoio à triagem', MARGEM, 22);
        pdf.setTextColor(31, 41, 55);
    }

    function espaco(altura) {
        if (y + altura > LIMITE) {
            pdf.addPage();
            cabecalho();
            y = 42;
        }
    }

    function secao(titulo, reserva = 16) {
        espaco(reserva);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(11);
        pdf.setTextColor(24, 52, 85);
        pdf.text(titulo, MARGEM, y);
        pdf.setDrawColor(211, 221, 230);
        pdf.line(MARGEM, y + 3, 192, y + 3);
        y += 10;
        pdf.setTextColor(31, 41, 55);
    }

    function paragrafo(conteudo, tamanho = 10, entrelinha = 5) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(tamanho);
        const linhas = pdf.splitTextToSize(texto(conteudo), LARGURA);
        for (const linha of linhas) {
            espaco(entrelinha);
            pdf.text(linha, MARGEM, y);
            y += entrelinha;
        }
        y += 2;
    }

    function campo(rotulo, valor) {
        paragrafo(`${rotulo}: ${texto(valor)}`, 10, 4.5);
    }

    cabecalho();
    secao('Identificação do exame');
    if (String(instituicao ?? '').trim()) campo('Instituição', instituicao);
    campo('Paciente', nomePaciente);
    campo('Identificação do exame', idExame);
    campo('Data do exame', dataExame);
    campo('Médico responsável', medicoNome);
    if (String(crm ?? '').trim()) campo('CRM / UF', crm);
    y += 4;

    const escala = Math.min(LARGURA / imagem.largura, 68 / imagem.altura);
    const larguraImagem = imagem.largura * escala;
    const alturaImagem = imagem.altura * escala;
    secao('Radiografia analisada', alturaImagem + 17);
    pdf.addImage(imagem.dataUrl, 'PNG', MARGEM + (LARGURA - larguraImagem) / 2,
        y, larguraImagem, alturaImagem, undefined, 'FAST');
    y += alturaImagem + 10;

    secao('Resultado da análise automatizada', 37);
    campo('Classificação', resultado.resultado === 'NORMAL'
        ? 'NORMAL - sem indicação de pneumonia pelo modelo'
        : 'PNEUMONIA - indicação de suspeita pelo modelo');
    campo('Pontuação do modelo', percentual(resultado.confianca));
    if (resultado.resultado === 'PNEUMONIA' && resultado.subtipo) {
        const subtipo = String(resultado.subtipo).toUpperCase();
        const subtipoLegivel = {
            BACTERIAL_PNEUMONIA: 'Bacteriana', BACTERIAL: 'Bacteriana',
            VIRAL_PNEUMONIA: 'Viral', VIRAL: 'Viral',
        }[subtipo] || subtipo.replaceAll('_', ' ');
        campo('Subtipo estimado', subtipoLegivel);
        campo('Pontuação do subtipo', percentual(resultado.confianca_subtipo));
    }
    y += 3;

    secao('Observações médicas');
    if (String(observacoes ?? '').trim()) {
        paragrafo(observacoes);
    } else {
        paragrafo('Sem observações registradas.');
    }
    espaco(22);
    y += 8;
    pdf.setDrawColor(120, 135, 150);
    pdf.line(MARGEM, y, 110, y);
    y += 6;
    paragrafo('Assinatura do médico responsável', 9, 4);

    const paginas = pdf.getNumberOfPages();
    const emissao = emitidoEm.toLocaleString('pt-BR');
    for (let pagina = 1; pagina <= paginas; pagina++) {
        pdf.setPage(pagina);
        pdf.setDrawColor(211, 221, 230);
        pdf.line(MARGEM, 273, 192, 273);
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(75, 85, 99);
        pdf.text('Resultado automatizado de apoio ao diagnostico', MARGEM, 279);
        pdf.text(`Emitido em ${emissao}`, MARGEM, 286);
        pdf.text(`Página ${pagina} de ${paginas}`, 192, 286, { align: 'right' });
    }
    return pdf;
}

export async function baixarRelatorioPdf(dados) {
    const imagem = await carregarImagemRelatorio(dados.imagemUrl);
    const pdf = await montarRelatorioPdf({ ...dados, imagem });
    await pdf.save(nomeArquivoRelatorio(dados.idExame), { returnPromise: true });
}

export async function baixarRelatoriosEmLote(relatorios, onProgress = () => {}) {
    if (!relatorios.length) throw new Error('Selecione pelo menos um exame.');
    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    const falhas = [];
    let gerados = 0;
    for (let indice = 0; indice < relatorios.length; indice++) {
        const dados = relatorios[indice];
        onProgress(indice + 1, relatorios.length);
        try {
            const imagem = await carregarImagemRelatorio(dados.imagemUrl);
            const pdf = await montarRelatorioPdf({ ...dados, imagem });
            const nome = `${String(indice + 1).padStart(3, '0')}-${nomeArquivoRelatorio(dados.idExame)}`;
            zip.file(nome, pdf.output('arraybuffer'));
            gerados++;
        } catch (erro) {
            falhas.push(`${texto(dados.idExame, 'Exame sem identificação')}: ${erro.message}`);
        }
    }
    if (!gerados) throw new Error(`Não foi possível gerar os PDFs. ${falhas.join(' ')}`);
    if (falhas.length) zip.file('exames-nao-gerados.txt', falhas.join('\n'));
    const arquivo = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
    const url = URL.createObjectURL(arquivo);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'PneumoIA-relatorios.zip';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return { gerados, falhas };
}
