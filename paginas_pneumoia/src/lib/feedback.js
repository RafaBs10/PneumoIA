export function mensagemAutenticacao(erro, acao = 'entrar') {
    const codigo = erro?.code || '';
    const texto = String(erro?.message || '').toLowerCase();
    if (codigo === 'email_not_confirmed' || texto.includes('email not confirmed')) return 'Confirme seu email pelo link recebido antes de entrar.';
    if (codigo === 'invalid_credentials' || texto.includes('invalid login credentials')) return 'Email ou senha incorretos. Confira os dados e tente novamente.';
    if (codigo === 'user_already_exists' || texto.includes('already registered')) return 'Este email já possui uma conta. Acesse a página de login.';
    if (codigo === 'weak_password' || texto.includes('password should')) return 'A senha não atende aos requisitos. Use uma senha mais longa e tente novamente.';
    if (codigo === 'email_address_invalid' || texto.includes('invalid email')) return 'Informe um endereço de email válido.';
    if (codigo.includes('rate_limit') || erro?.status === 429) return 'Houve muitas tentativas. Aguarde alguns minutos e tente novamente.';
    return acao === 'cadastrar' ? 'Não foi possível criar a conta. Confira sua conexão e tente novamente.' : 'Não foi possível entrar. Confira sua conexão e tente novamente.';
}

export async function comPrazo(operacao, mensagem, tempo = 15000) {
    let timer;
    try {
        return await Promise.race([operacao, new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error(mensagem)), tempo);
        })]);
    } finally { clearTimeout(timer); }
}
