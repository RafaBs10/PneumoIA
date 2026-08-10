import './style.css'

function NovoExame() {
  return (
    <div className="d-flex">


      <div className="menu-lateral">
        <h5>PneumoIA</h5>
        <p>Novo Exame</p>
        <p>Dashboard</p>
        <p>Histórico</p>
      </div>

      <div className="conteudo">

        <h3>Novo Exame</h3>

        <label>ID do paciente</label>
        <input type="text" placeholder="Digite o ID do paciente" className="form-control" />

        <h6 className="mt-4">Imagem raio-X</h6>
        <div className="area-upload">
          <p>Clique ou arraste a imagem aqui</p>
        </div>

        <button className="btn btn-primary mt-3">Upload</button>

      </div>

    </div>
  )
}

export default NovoExame