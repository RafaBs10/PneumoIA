import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { comPrazo } from '../lib/feedback';
import EstadoSessao from './EstadoSessao';

export function RotaPublica({ children }) {
    const [carregando, setCarregando] = useState(true);
    const [autenticado, setAutenticado] = useState(false);
    const [erro, setErro] = useState('');
    const [tentativa, setTentativa] = useState(0);
    useEffect(() => {
        let ativo = true;
        setCarregando(true); setErro('');
        comPrazo(supabase.auth.getSession(), 'A verificação demorou mais que o esperado. Confira sua conexão e tente novamente.')
            .then(({ data: { session }, error }) => {
                if (!ativo) return;
                if (error) throw error;
                setAutenticado(Boolean(session));
            })
            .catch(() => { if (ativo) setErro('Confira sua conexão e tente novamente.'); })
            .finally(() => { if (ativo) setCarregando(false); });
        return () => { ativo = false; };
    }, [tentativa]);
    if (carregando || erro) return <EstadoSessao erro={erro} onTentar={() => setTentativa(valor => valor + 1)} />;
    if (autenticado) return <Navigate to="/dashboard" replace />;
    return children;
}
