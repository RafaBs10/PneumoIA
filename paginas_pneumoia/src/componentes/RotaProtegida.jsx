import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';

export function RotaProtegida({ children }) {
    const [carregando, setCarregando] = useState(true);
    const [autenticado, setAutenticado] = useState(false);

    useEffect(() => {
        // Verifica a sessão atual
        supabase.auth.getSession().then(({ data: { session } }) => {
            setAutenticado(!!session);
            setCarregando(false);
        });

        // Escuta mudanças de login/logout
        const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
            setAutenticado(!!session);
            setCarregando(false);
        });

        return () => {
            authListener.subscription.unsubscribe();
        };
    }, []);

    if (carregando) {
        return <div style={{display: 'flex', height: '100vh', justifyContent: 'center', alignItems: 'center', backgroundColor: '#0a0a0a', color: 'white'}}>Autenticando...</div>;
    }

    // Se não estiver logado, joga pro Login
    if (!autenticado) {
        return <Navigate to="/login" replace />;
    }

    return children;
}
