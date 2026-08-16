import React from 'react';
import { Routes, Route } from 'react-router-dom';
import CadastroPneumoIA from './paginas/cadastro/index.jsx';
import LoginPneumoIA from './paginas/login/login.jsx';
import Dashboard from './paginas/dashboard/dashboard.jsx';
import NovoExame from './paginas/novo-exame/novo_exame.jsx';
import Resultado from './paginas/resultado/resultado.jsx';
import Historico from './paginas/historico/historico.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<CadastroPneumoIA />} />
      <Route path="/cadastro" element={<CadastroPneumoIA />} />
      <Route path="/login" element={<LoginPneumoIA />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/novo-exame" element={<NovoExame />} />
      <Route path="/resultado" element={<Resultado />} />
      <Route path="/historico" element={<Historico />} />
    </Routes>
  );
}