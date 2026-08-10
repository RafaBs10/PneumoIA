function Cadastro() {
  return (
    <div className="d-flex justify-content-center align-items-center vh-100 bg-light">
      
      <div className="bg-primary p-4 rounded text-center caixa-cadastro">
        
        <h1 className="text-white mb-3">Cadastro</h1>

        <form className="d-flex flex-column gap-2">
          <input type="text" name="nomeUsuario" placeholder="Nome" className="form-control" />
          <input type="email" name="emailUsuario" placeholder="Email" className="form-control" />
          <input type="password" name="senha" placeholder="Senha" className="form-control" />
          
          <a href="/novo-exame" className="btn btn-light fw-bold">
            Cadastrar
          </a>
        </form>

      </div>

    </div>
  )
}

export default Cadastro