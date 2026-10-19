export default function EstadoSessao({ erro, onTentar }) {
    return <div className="tela-sessao">
        {erro ? <section className="estado-dados">
            <h1>Não foi possível verificar sua conta</h1>
            <p role="alert">{erro}</p>
            <button type="button" className="btn-ver-laudo" onClick={onTentar}>Tentar novamente</button>
        </section> : <p role="status">Verificando sua conta…</p>}
    </div>;
}
