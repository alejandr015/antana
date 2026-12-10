import React, { createContext, useContext, useState, useEffect } from 'react';
import { supabase } from '../services/supabaseClient';
import LoadingScreen from '../components/LoadingScreen';

const AuthContext = createContext({});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  const [isAdmin, setIsAdmin] = useState(false);
  const [isRecoveringPassword, setIsRecoveringPassword] = useState(false);

  const verifyAdminStatus = async (currentUser) => {
    if (!currentUser) {
      setIsAdmin(false);
      return false;
    }
    const normalizedEmail = currentUser.email?.toLowerCase().trim();
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const { data, error } = await supabase
          .from('admin_users')
          .select('id')
          .eq('email', normalizedEmail)
          .single();

        if (!error && data) {
          setIsAdmin(true);
          return true;
        }
        // PGRST116 = 0 filas encontradas (el usuario autenticado no es admin)
        if (error?.code === 'PGRST116') {
          setIsAdmin(false);
          return false;
        }
      } catch {
        // Error de red transitorio: reintentar una vez
      }
      if (attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 800));
      }
    }
    setIsAdmin(false);
    return false;
  };

  useEffect(() => {
    // Check active sessions and sets the user without blocking public routes
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        await verifyAdminStatus(session.user);
      }
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    }).catch(() => {
      setLoading(false);
    });

    // Listen for changes on auth state (sign in, sign out, etc.)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveringPassword(true);
      }

      if (session?.user) {
        await verifyAdminStatus(session.user);
      } else {
        setIsAdmin(false);
      }
      setSession(session);
      setUser(session?.user ?? null);
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Iniciar sesión con correo y contraseña
  const signInWithPassword = async (email, password) => {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.toLowerCase().trim(),
      password,
    });
    const adminVerified = !error && data?.user ? await verifyAdminStatus(data.user) : false;
    return { data, error, isAdmin: adminVerified };
  };
  
  // Registrarse con correo y contraseña
  const signUp = async (email, password) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.toLowerCase().trim(),
      password,
    });
    return { data, error };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setIsAdmin(false);
  };

  const value = {
    user,
    session,
    isAdmin,
    loading,
    isRecoveringPassword,
    setIsRecoveringPassword,
    signInWithPassword,
    signUp,
    signOut
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};
