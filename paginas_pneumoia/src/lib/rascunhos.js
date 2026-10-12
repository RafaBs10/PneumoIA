// IndexedDB permite preservar o arquivo selecionado ao atualizar a página.
// As chaves incluem a conta: rascunhos de usuários diferentes não são misturados.
let bancoPromise;
function banco() {
    if (!bancoPromise) {
        bancoPromise = new Promise((resolve, reject) => {
            const pedido = indexedDB.open('pneumoia-rascunhos', 1);
            pedido.onupgradeneeded = () => pedido.result.createObjectStore('dados');
            pedido.onsuccess = () => resolve(pedido.result);
            pedido.onerror = () => { bancoPromise = null; reject(new Error('Não foi possível salvar dados neste navegador.')); };
        });
    }
    return bancoPromise;
}

async function operacao(modo, executar) {
    const db = await banco();
    return new Promise((resolve, reject) => {
        const transacao = db.transaction('dados', modo);
        const pedido = executar(transacao.objectStore('dados'));
        transacao.oncomplete = () => resolve(pedido.result);
        transacao.onerror = () => reject(new Error('Não foi possível salvar dados neste navegador.'));
        transacao.onabort = () => reject(new Error('Não foi possível salvar dados neste navegador.'));
    });
}

export function lerLocal(chave) { return operacao('readonly', (store) => store.get(chave)); }
export function salvarLocal(chave, valor) { return operacao('readwrite', (store) => store.put(valor, chave)); }
export function removerLocal(chave) { return operacao('readwrite', (store) => store.delete(chave)); }
export function chaveRelatorio(usuarioId, exameId) { return `relatorio:${usuarioId}:${exameId}`; }
export function lerRelatorioLocal(usuarioId, exameId) {
    try { return JSON.parse(localStorage.getItem(chaveRelatorio(usuarioId, exameId)) || 'null'); }
    catch { return null; }
}
export function salvarRelatorioLocal(usuarioId, exameId, dados) {
    try { localStorage.setItem(chaveRelatorio(usuarioId, exameId), JSON.stringify(dados)); }
    catch { throw new Error('Não foi possível preservar as observações neste navegador. Confira o espaço disponível.'); }
}

export function lerPreferenciasLocais(usuarioId, tipo) {
    try { return JSON.parse(localStorage.getItem(`${tipo}:${usuarioId}`) || 'null'); }
    catch { return null; }
}
export function salvarPreferenciasLocais(usuarioId, tipo, dados) {
    try { localStorage.setItem(`${tipo}:${usuarioId}`, JSON.stringify(dados)); }
    catch { throw new Error('Não foi possível lembrar suas preferências neste navegador.'); }
}
export function chaveNovoExame(usuarioId) { return `novo:${usuarioId}`; }
export function chaveResultado(usuarioId, exameId) { return `resultado:${usuarioId}:${exameId}`; }

export async function guardarResultado(usuarioId, dados) {
    const chaveExame = dados.chaveExame || String(dados.registroId || crypto.randomUUID());
    const resultado = { ...dados, chaveExame, chaveRelatorio: dados.chaveRelatorio || dados.previewUrl || chaveExame };
    await salvarLocal(chaveResultado(usuarioId, chaveExame), resultado);
    await salvarLocal(`ultimo-resultado:${usuarioId}`, chaveExame);
    return resultado;
}

export async function restaurarResultado(usuarioId, exameId) {
    const chave = exameId || await lerLocal(`ultimo-resultado:${usuarioId}`);
    return chave ? lerLocal(chaveResultado(usuarioId, chave)) : null;
}

export async function limparRascunhoNovo(usuarioId) {
    if (usuarioId) {
        localStorage.removeItem(chaveNovoExame(usuarioId));
        await removerLocal(chaveNovoExame(usuarioId));
    }
}

export async function lerNovoExame(usuarioId) {
    const chave = chaveNovoExame(usuarioId);
    let dados;
    try { dados = JSON.parse(localStorage.getItem(chave) || 'null'); } catch { return null; }
    if (!dados) return null;
    if (Date.now() - dados.atualizadoEm > 24 * 60 * 60 * 1000) {
        await limparRascunhoNovo(usuarioId);
        return null;
    }
    return { ...dados, arquivo: await lerLocal(chave) };
}

export async function salvarNovoExame(usuarioId, dados, arquivo) {
    const chave = chaveNovoExame(usuarioId);
    try { localStorage.setItem(chave, JSON.stringify({ ...dados, atualizadoEm: Date.now() })); }
    catch { throw new Error('Não foi possível preservar o formulário neste navegador.'); }
    if (arquivo !== undefined) await salvarLocal(chave, arquivo);
}
