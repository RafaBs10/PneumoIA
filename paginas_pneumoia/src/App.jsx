import React from 'react';
//importa a parada que troca as pagina
import { Routes, Route } from 'react-router-dom';
import CadastroPneumoIA from './paginas/cadastro/index.jsx';
import LoginPneumoIA from './paginas/login/login.jsx';
import Dashboard from './paginas/dashboard/dashboard.jsx';
import NovoExame from './paginas/novo-exame/novo_exame.jsx';

export default function App() {
  return (
    <Routes>
      {/* vai abrir o site ja no cadastro*/}
      <Route path="/" element={<CadastroPneumoIA />} />
      
      {/* rotas que o site vai passar */}
      <Route path="/cadastro" element={<CadastroPneumoIA />} />
      <Route path="/login" element={<LoginPneumoIA />} />
      <Route path="/dashboard" element={<Dashboard/>} />
      <Route path="/novo-exame" element={<NovoExame/>} />
    </Routes>
  );
}