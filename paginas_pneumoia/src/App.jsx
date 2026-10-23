import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import CadastroPneumoIA from './paginas/cadastro/index.jsx';
import LoginPneumoIA from './paginas/login/login.jsx';
import Dashboard from './paginas/dashboard/dashboard.jsx';
import NovoExame from './paginas/novo-exame/novo_exame.jsx';
import Resultado from './paginas/resultado/resultado.jsx';
import Historico from './paginas/historico/historico.jsx';
import Configuracoes from './paginas/perfil/perfil.jsx';
import CentralDeAjuda from './paginas/ajuda/ajuda.jsx';

// Importando nossos componentes de segurança
import { RotaProtegida } from './componentes/RotaProtegida.jsx';
import { RotaPublica } from './componentes/RotaPublica.jsx';

export default function App() {
  return (
    <Routes>
      {/* Rotas Públicas (Só entra quem NÃO estiver logado) */}
      <Route path="/" element={<RotaPublica><CadastroPneumoIA /></RotaPublica>} />
      <Route path="/cadastro" element={<RotaPublica><CadastroPneumoIA /></RotaPublica>} />
      <Route path="/login" element={<RotaPublica><LoginPneumoIA /></RotaPublica>} />

      {/* Rotas Privadas (Só entra quem ESTIVER logado) */}
      <Route path="/dashboard" element={<RotaProtegida><Dashboard /></RotaProtegida>} />
      <Route path="/novo-exame" element={<RotaProtegida><NovoExame /></RotaProtegida>} />
      <Route path="/resultado" element={<RotaProtegida><Resultado /></RotaProtegida>} />
      <Route path="/historico" element={<RotaProtegida><Historico /></RotaProtegida>} />
      <Route path="/configuracoes" element={<RotaProtegida><Configuracoes /></RotaProtegida>} />
      <Route path="/ajuda" element={<RotaProtegida><CentralDeAjuda /></RotaProtegida>} />
      <Route path="/perfil" element={<Navigate to="/configuracoes" replace />} />

      {/* Rota Coringa (404 - Not Found) - Previne a Tela Branca */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
