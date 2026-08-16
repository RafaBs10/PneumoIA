import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export function RotaPublica({ children }) {
    const [carregando, setCarregando] = useState(true);
    const [autenticado, setAutenticado] = useState(false);

    useEffect(() => {
        supabase.auth.getSession().then(({ data: { session } }) => {
            setAutenticado(!!session);
            setCarregando(false);
        });
    }, []);

    if (carregando) {
        return <div style={{display: 'flex', height: '100vh', justifyContent: 'center', alignItems: 'center', backgroundColor: '#0a0a0a', color: 'white'}}>Carregando...</div>;
    }

    // Se já estiver logado, não tem porque ver a tela de Login ou Cadastro
    if (autenticado) {
        return <Navigate to="/dashboard" replace />;
    }

    return children;
}
