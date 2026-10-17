const MARGEM = 18;
const LARGURA = 174;
const LIMITE = 264;

// limpa caracteres invalidos e devolve um texto padrao caso venha vazio
function texto(valor, alternativa = 'Não informado') {
    let textoBruto = String(valor ?? '');
    // substitui caracteres especiais que quebram a fonte padrão do PDF (WinAnsi/Latin-1)
    textoBruto = textoBruto
        .replace(/₂/g, '2')
        .replace(/[—–]/g, '-')
        .replace(/[“”]/g, '"')
        .replace(/[‘’]/g, "'")
        .replace(/[•·]/g, '-');

    const caracteresValidos = Array.from(textoBruto).filter(function (caractere) {
        const codigo = caractere.charCodeAt(0);
        return codigo !== 127 && (codigo >= 32 || [9, 10, 13].includes(codigo));
    });
    const limpo = caracteresValidos.join('').trim();
    if (limpo) {
        return limpo;
    }
    return alternativa;
}

// formata o numero da confianca da IA como porcentagem (ex: 92,4%)
function percentual(valor) {
    if (valor === null || valor === undefined || valor === '') {
        return 'Não informado';
    }
    const numero = Number(valor);
    if (Number.isFinite(numero) && numero >= 0 && numero <= 100) {
        return numero.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + '%';
    }
    return 'Não informado';
}

// gera o nome do arquivo PDF sem acentos nem espacos
export function nomeArquivoRelatorio(idExame) {
    const identificador = texto(idExame, 'exame')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9_-]/g, '-')
        .replace(/-+/g, '-')
        .slice(0, 60);

    let sufixo = 'exame';
    if (identificador) {
        sufixo = identificador;
    }
    return `PneumoIA-relatorio-${sufixo}.pdf`;
}

// baixa a imagem do raio-x e converte para PNG no canvas antes de por no PDF
export async function carregarImagemRelatorio(url) {
    if (!url) {
        throw new Error('A radiografia está indisponível. Abra novamente o exame pelo Histórico.');
    }

    const controller = new AbortController();
    const timeout = setTimeout(function () {
        controller.abort();
    }, 20000);

    let objectUrl;
    try {
        const resposta = await fetch(url, { signal: controller.signal, credentials: 'omit' });
        if (!resposta.ok) {
            throw new Error('Não foi possível carregar a radiografia. Tente novamente.');
        }

        const arquivo = await resposta.blob();
        if (!arquivo.size || arquivo.size > 25 * 1024 * 1024) {
            throw new Error('A radiografia precisa ter tamanho entre 1 byte e 25 MB para gerar o PDF.');
        }

        objectUrl = URL.createObjectURL(arquivo);
        const imagem = new Image();
        imagem.src = objectUrl;
        await imagem.decode();

        if (!imagem.naturalWidth || !imagem.naturalHeight) {
            throw new Error('Radiografia inválida.');
        }

        const escala = Math.min(1, 2400 / Math.max(imagem.naturalWidth, imagem.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(imagem.naturalWidth * escala));
        canvas.height = Math.max(1, Math.round(imagem.naturalHeight * escala));

        const contexto = canvas.getContext('2d');
        if (!contexto) {
            throw new Error('Seu navegador não conseguiu preparar a radiografia.');
        }

        contexto.fillStyle = '#fff';
        contexto.fillRect(0, 0, canvas.width, canvas.height);
        contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);

        return {
            dataUrl: canvas.toDataURL('image/png'),
            largura: canvas.width,
            altura: canvas.height
        };
    } catch (erro) {
        if (erro.name === 'AbortError') {
            throw new Error('O carregamento da radiografia demorou demais. Tente novamente.');
        }
        if (erro instanceof TypeError || erro.name === 'EncodingError') {
            throw new Error('Não foi possível ler a radiografia. Confira a conexão e reabra o exame pelo Histórico.');
        }
        throw erro;
    } finally {
        clearTimeout(timeout);
        if (objectUrl) {
            URL.revokeObjectURL(objectUrl);
        }
    }
}

// monta o documento PDF com os dados do exame e os dados do perfil do profissional
export async function montarRelatorioPdf({
    nomePaciente,
    idExame,
    dataExame,
    medicoNome,
    cargo,
    crm,
    instituicao,
    setor,
    observacoes,
    resultado,
    imagem,
    emitidoEm = new Date()
}) {
    const resultadoNormalizado = String(resultado?.resultado || '').toUpperCase();
    if (!resultado || !['NORMAL', 'PNEUMONIA'].includes(resultadoNormalizado)) {
        throw new Error('O exame precisa ter uma análise concluída antes de gerar o PDF.');
    }

    if (!String(medicoNome ?? '').trim()) {
        throw new Error('Informe o nome do profissional responsável para gerar o relatório.');
    }

    if (!imagem || !imagem.dataUrl || !(imagem.largura > 0) || !(imagem.altura > 0)) {
        throw new Error('A radiografia está indisponível. Não foi gerado um relatório incompleto.');
    }

    const { jsPDF } = await import('jspdf');
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });

    pdf.setProperties({
        title: 'PneumoIA - Relatório de apoio à triagem',
        author: texto(medicoNome),
        subject: 'Registro do exame e resultado da análise automatizada',
        creator: 'PneumoIA'
    });

    let y = 42;

    // desenha a faixa azul do topo da folha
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

    // cria uma nova pagina caso o conteudo nao caiba no final da folha
    function espaco(altura) {
        if (y + altura > LIMITE) {
            pdf.addPage();
            cabecalho();
            y = 42;
        }
    }

    // desenha o titulo de cada bloco com uma linha divisoria embaixo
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

    // escreve um paragrafo quebrando linha automaticamente na largura da folha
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

    // escreve uma linha no formato Rotulo: Valor
    function campo(rotulo, valor) {
        paragrafo(`${rotulo}: ${texto(valor)}`, 10, 4.5);
    }

    cabecalho();
    secao('Identificação do exame');

    if (String(instituicao ?? '').trim()) {
        campo('Unidade de Saúde / Instituição', instituicao);
    }
    if (String(setor ?? '').trim()) {
        campo('Setor / Cidade', setor);
    }

    campo('Paciente', nomePaciente);
    campo('Identificação do exame', idExame);
    campo('Data do exame', dataExame);
    campo('Profissional responsável', medicoNome);

    if (String(cargo ?? '').trim()) {
        campo('Cargo / Atuação', cargo);
    }
    if (String(crm ?? '').trim()) {
        campo('Registro profissional (CRM / COREN / Matrícula)', crm);
    }
    y += 4;

    const escala = Math.min(LARGURA / imagem.largura, 68 / imagem.altura);
    const larguraImagem = imagem.largura * escala;
    const alturaImagem = imagem.altura * escala;

    secao('Radiografia analisada', alturaImagem + 17);
    pdf.addImage(
        imagem.dataUrl,
        'PNG',
        MARGEM + (LARGURA - larguraImagem) / 2,
        y,
        larguraImagem,
        alturaImagem,
        undefined,
        'FAST'
    );
    y += alturaImagem + 10;

    secao('Resultado da análise automatizada', 37);

    let textoClassificacao = 'PNEUMONIA - indicação de suspeita pelo modelo';
    if (resultado.resultado === 'NORMAL') {
        textoClassificacao = 'NORMAL - sem indicação de pneumonia pelo modelo';
    }
    campo('Classificação', textoClassificacao);
    campo('Pontuação do modelo', percentual(resultado.confianca));

    const subtipoEhNormal = String(resultado.subtipo || '').toUpperCase() === 'NORMAL';
    if (resultado.resultado === 'PNEUMONIA' && resultado.subtipo && !subtipoEhNormal) {
        const subtipo = String(resultado.subtipo).toUpperCase();
        let subtipoLegivel = subtipo.replaceAll('_', ' ');
        if (subtipo.includes('BACTERIAL')) {
            subtipoLegivel = 'Bacteriana';
        } else if (subtipo.includes('VIRAL')) {
            subtipoLegivel = 'Viral';
        }
        campo('Subtipo estimado', subtipoLegivel);
        campo('Pontuação do subtipo', percentual(resultado.confianca_subtipo));
    }
    y += 3;

    secao('Observações clínicas');
    if (String(observacoes ?? '').trim()) {
        paragrafo(observacoes);
    } else {
        paragrafo('Sem observações registradas.');
    }

    espaco(24);
    y += 8;
    pdf.setDrawColor(120, 135, 150);
    pdf.line(MARGEM, y, 110, y);
    y += 5;

    // monta a identificacao embaixo da linha de assinatura com nome, cargo e registro se tiver
    let linhaAssinatura = texto(medicoNome, 'Profissional responsável');
    if (String(cargo ?? '').trim()) {
        linhaAssinatura = linhaAssinatura + ' - ' + String(cargo).trim();
    }
    if (String(crm ?? '').trim()) {
        linhaAssinatura = linhaAssinatura + ' (' + String(crm).trim() + ')';
    }
    paragrafo(linhaAssinatura, 9, 4);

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

// baixa um unico relatorio PDF
export async function baixarRelatorioPdf(dados) {
    const imagem = await carregarImagemRelatorio(dados.imagemUrl);
    const pdf = await montarRelatorioPdf({ ...dados, imagem: imagem });
    await pdf.save(nomeArquivoRelatorio(dados.idExame), { returnPromise: true });
}

// gera varios PDFs de uma vez e compacta num arquivo ZIP
export async function baixarRelatoriosEmLote(relatorios, onProgress = function () {}) {
    if (!relatorios.length) {
        throw new Error('Selecione pelo menos um exame.');
    }

    const { default: JSZip } = await import('jszip');
    const zip = new JSZip();
    const falhas = [];
    let gerados = 0;

    for (let indice = 0; indice < relatorios.length; indice++) {
        const dados = relatorios[indice];
        onProgress(indice + 1, relatorios.length);
        try {
            const imagem = await carregarImagemRelatorio(dados.imagemUrl);
            const pdf = await montarRelatorioPdf({ ...dados, imagem: imagem });
            const nome = `${String(indice + 1).padStart(3, '0')}-${nomeArquivoRelatorio(dados.idExame)}`;
            zip.file(nome, pdf.output('arraybuffer'));
            gerados++;
        } catch (erro) {
            falhas.push(`${texto(dados.idExame, 'Exame sem identificação')}: ${erro.message}`);
        }
    }

    if (!gerados) {
        throw new Error(`Não foi possível gerar os PDFs. ${falhas.join(' ')}`);
    }

    if (falhas.length > 0) {
        zip.file('exames-nao-gerados.txt', falhas.join('\n'));
    }

    const arquivo = await zip.generateAsync({ type: 'blob', compression: 'STORE' });
    const url = URL.createObjectURL(arquivo);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'PneumoIA-relatorios.zip';
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(function () {
        URL.revokeObjectURL(url);
    }, 10000);

    return { gerados: gerados, falhas: falhas };
}
