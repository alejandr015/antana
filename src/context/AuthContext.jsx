import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '../services/supabaseClient';
import { getSettings } from '../services/db';
import {
  DEFAULT_ADMIN_SESSION_TIMEOUT_MINUTES,
  normalizeSessionTimeoutMinutes,
  isAdminSessionExpired
} from '../utils/orderUtils';

const AuthContext = createContext({});

export const LAST_ACTIVITY_STORAGE_KEY = 'antana_admin_last_activity';
export const TIMEOUT_MINUTES_STORAGE_KEY = 'antana_admin_timeout_minutes';
export const SESSION_EXPIRED_NOTICE_KEY = 'antana_session_expired_minutes';

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  const [isAdmin, setIsAdmin] = useState(false);
  const [isRecoveringPassword, setIsRecoveringPassword] = useState(false);
  const [sessionTimeoutMinutes, setSessionTimeoutMinutes] = useState(() =>
    normalizeSessionTimeoutMinutes(
      localStorage.getItem(TIMEOUT_MINUTES_STORAGE_KEY) ?? DEFAULT_ADMIN_SESSION_TIMEOUT_MINUTES
    )
  );
  const [sessionExpiredMinutes, setSessionExpiredMinutes] = useState(() => {
    const saved = sessionStorage.getItem(SESSION_EXPIRED_NOTICE_KEY);
    if (!saved) return null;
    return Number(saved) === 0.25 ? 0.25 : normalizeSessionTimeoutMinutes(saved);
  });
  const [isDevTestTimerActive, setIsDevTestTimerActive] = useState(false);

  const timeoutMinutesRef = useRef(sessionTimeoutMinutes);
  const devTestActiveRef = useRef(false);
  const lastActivityWriteRef = useRef(0);
  const isExpiringRef = useRef(false);
  const manualSignOutRef = useRef(false);

  useEffect(() => {
    timeoutMinutesRef.current = sessionTimeoutMinutes;
  }, [sessionTimeoutMinutes]);

  useEffect(() => {
    devTestActiveRef.current = isDevTestTimerActive;
  }, [isDevTestTimerActive]);

  const getEffectiveTimeoutMinutes = useCallback(() => {
    return devTestActiveRef.current ? 0.25 : timeoutMinutesRef.current;
  }, []);

  const clearSessionExpiredNotice = useCallback(() => {
    sessionStorage.removeItem(SESSION_EXPIRED_NOTICE_KEY);
    setSessionExpiredMinutes(null);
  }, []);

  const triggerSessionExpiration = useCallback(async (expiredMinutesValue) => {
    if (isExpiringRef.current || manualSignOutRef.current) return;
    isExpiringRef.current = true;

    const rawValue = expiredMinutesValue ?? (devTestActiveRef.current ? 0.25 : timeoutMinutesRef.current);
    const normalizedMinutes = Number(rawValue) === 0.25 ? 0.25 : normalizeSessionTimeoutMinutes(rawValue);

    devTestActiveRef.current = false;
    setIsDevTestTimerActive(false);
    localStorage.removeItem(LAST_ACTIVITY_STORAGE_KEY);
    sessionStorage.setItem(SESSION_EXPIRED_NOTICE_KEY, String(normalizedMinutes));
    setSessionExpiredMinutes(normalizedMinutes);
    setIsAdmin(false);
    setUser(null);
    setSession(null);

    try {
      await supabase.auth.signOut();
    } catch {
      // Ignorar fallo de red al cerrar sesión local
    } finally {
      isExpiringRef.current = false;
    }
  }, []);

  const startDevTestTimer = useCallback(() => {
    const now = Date.now();
    lastActivityWriteRef.current = now;
    localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
    devTestActiveRef.current = true;
    setIsDevTestTimerActive(true);
  }, []);

  const stopDevTestTimer = useCallback(() => {
    devTestActiveRef.current = false;
    setIsDevTestTimerActive(false);
    const now = Date.now();
    lastActivityWriteRef.current = now;
    localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
  }, []);

  const simulateSessionExpiration = useCallback((customMinutes) => {
    triggerSessionExpiration(customMinutes ?? timeoutMinutesRef.current);
  }, [triggerSessionExpiration]);

  const recordPresence = useCallback((forceImmediate = false) => {
    const now = Date.now();
    const storedLast = localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY);
    const activeLimit = getEffectiveTimeoutMinutes();

    if (storedLast && isAdminSessionExpired(storedLast, activeLimit, now)) {
      triggerSessionExpiration(activeLimit);
      return false;
    }

    const throttleMs = devTestActiveRef.current ? 800 : 5000;
    if (forceImmediate || now - lastActivityWriteRef.current >= throttleMs || !storedLast) {
      lastActivityWriteRef.current = now;
      localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
    }
    return true;
  }, [getEffectiveTimeoutMinutes, triggerSessionExpiration]);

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

  // Sincronizar tiempo configurado desde settings de Supabase y escuchar cambios en vivo
  useEffect(() => {
    const applyTimeoutFromSettings = (cfg) => {
      if (!cfg) return;
      const normalized = normalizeSessionTimeoutMinutes(cfg.sessionTimeoutMinutes);
      setSessionTimeoutMinutes(normalized);
      timeoutMinutesRef.current = normalized;
      localStorage.setItem(TIMEOUT_MINUTES_STORAGE_KEY, String(normalized));
    };

    const handleSettingsEvent = (event) => {
      if (event?.detail) {
        applyTimeoutFromSettings(event.detail);
      }
    };

    const handleStorageSync = (event) => {
      if (event.key === TIMEOUT_MINUTES_STORAGE_KEY && event.newValue) {
        const normalized = normalizeSessionTimeoutMinutes(event.newValue);
        setSessionTimeoutMinutes(normalized);
        timeoutMinutesRef.current = normalized;
      }
    };

    window.addEventListener('settingsUpdated', handleSettingsEvent);
    window.addEventListener('storage', handleStorageSync);

    return () => {
      window.removeEventListener('settingsUpdated', handleSettingsEvent);
      window.removeEventListener('storage', handleStorageSync);
    };
  }, []);

  useEffect(() => {
    let mounted = true;

    const initializeSession = async () => {
      try {
        const { data: { session: activeSession } } = await supabase.auth.getSession();

        if (activeSession?.user) {
          let effectiveTimeout = timeoutMinutesRef.current;
          try {
            const cfg = await getSettings();
            if (cfg?.sessionTimeoutMinutes) {
              effectiveTimeout = normalizeSessionTimeoutMinutes(cfg.sessionTimeoutMinutes);
              if (mounted) {
                setSessionTimeoutMinutes(effectiveTimeout);
              }
              timeoutMinutesRef.current = effectiveTimeout;
              localStorage.setItem(TIMEOUT_MINUTES_STORAGE_KEY, String(effectiveTimeout));
            }
          } catch {
            // Usar valor en caché local si falla la red
          }

          const storedLastActivity = localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY);
          if (storedLastActivity && isAdminSessionExpired(storedLastActivity, effectiveTimeout, Date.now())) {
            await triggerSessionExpiration(effectiveTimeout);
            if (mounted) setLoading(false);
            return;
          }

          const adminOk = await verifyAdminStatus(activeSession.user);
          if (adminOk) {
            const nowStr = String(Date.now());
            lastActivityWriteRef.current = Date.now();
            localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, nowStr);
          }
        }

        if (mounted) {
          setSession(activeSession);
          setUser(activeSession?.user ?? null);
          setLoading(false);
        }
      } catch {
        if (mounted) {
          setLoading(false);
        }
      }
    };

    initializeSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecoveringPassword(true);
      }

      if (isExpiringRef.current) {
        return;
      }

      if (nextSession?.user) {
        const storedLastActivity = localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY);
        if (
          event !== 'SIGNED_IN' &&
          storedLastActivity &&
          isAdminSessionExpired(storedLastActivity, timeoutMinutesRef.current, Date.now())
        ) {
          await triggerSessionExpiration(timeoutMinutesRef.current);
          setLoading(false);
          return;
        }

        const adminOk = await verifyAdminStatus(nextSession.user);
        if (adminOk && (!storedLastActivity || event === 'SIGNED_IN')) {
          const now = Date.now();
          lastActivityWriteRef.current = now;
          localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
        }
      } else {
        setIsAdmin(false);
      }

      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [triggerSessionExpiration]);

  // Vigilancia activa de presencia e inactividad mientras el administrador tenga sesión abierta
  useEffect(() => {
    if (!user || !isAdmin || isRecoveringPassword) return;

    // Asegurar configuración actualizada desde Supabase al activar vigilancia
    getSettings()
      .then((cfg) => {
        if (cfg?.sessionTimeoutMinutes) {
          const normalized = normalizeSessionTimeoutMinutes(cfg.sessionTimeoutMinutes);
          setSessionTimeoutMinutes(normalized);
          timeoutMinutesRef.current = normalized;
          localStorage.setItem(TIMEOUT_MINUTES_STORAGE_KEY, String(normalized));
        }
      })
      .catch(() => {});

    if (!localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY)) {
      const now = Date.now();
      lastActivityWriteRef.current = now;
      localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
    }

    const onImmediateActivity = () => {
      recordPresence(true);
    };

    const onThrottledMovement = () => {
      recordPresence(false);
    };

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'hidden') return;
      recordPresence(true);
    };

    window.addEventListener('pointerdown', onImmediateActivity, { passive: true });
    window.addEventListener('keydown', onImmediateActivity, { passive: true });
    window.addEventListener('touchstart', onImmediateActivity, { passive: true });
    window.addEventListener('click', onImmediateActivity, { passive: true });
    window.addEventListener('pointermove', onThrottledMovement, { passive: true });
    window.addEventListener('scroll', onThrottledMovement, { passive: true, capture: true });
    window.addEventListener('wheel', onThrottledMovement, { passive: true });
    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);

    const checkIntervalMs = isDevTestTimerActive ? 500 : 10000;
    const intervalId = setInterval(() => {
      const storedLast = localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY);
      const activeLimit = getEffectiveTimeoutMinutes();
      if (storedLast && isAdminSessionExpired(storedLast, activeLimit, Date.now())) {
        triggerSessionExpiration(activeLimit);
      }
    }, checkIntervalMs);

    return () => {
      window.removeEventListener('pointerdown', onImmediateActivity);
      window.removeEventListener('keydown', onImmediateActivity);
      window.removeEventListener('touchstart', onImmediateActivity);
      window.removeEventListener('click', onImmediateActivity);
      window.removeEventListener('pointermove', onThrottledMovement);
      window.removeEventListener('scroll', onThrottledMovement, { capture: true });
      window.removeEventListener('wheel', onThrottledMovement);
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      clearInterval(intervalId);
    };
  }, [user, isAdmin, isRecoveringPassword, isDevTestTimerActive, getEffectiveTimeoutMinutes, recordPresence, triggerSessionExpiration]);

  // Iniciar sesión con correo y contraseña
  const signInWithPassword = async (email, password) => {
    manualSignOutRef.current = false;
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.toLowerCase().trim(),
      password,
    });
    const adminVerified = !error && data?.user ? await verifyAdminStatus(data.user) : false;
    if (adminVerified) {
      const now = Date.now();
      lastActivityWriteRef.current = now;
      localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(now));
      clearSessionExpiredNotice();
    }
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
    manualSignOutRef.current = true;
    localStorage.removeItem(LAST_ACTIVITY_STORAGE_KEY);
    clearSessionExpiredNotice();
    setIsAdmin(false);
    setUser(null);
    setSession(null);
    try {
      await supabase.auth.signOut();
    } finally {
      setTimeout(() => {
        manualSignOutRef.current = false;
      }, 500);
    }
  };

  const value = {
    user,
    session,
    isAdmin,
    loading,
    isRecoveringPassword,
    setIsRecoveringPassword,
    sessionTimeoutMinutes,
    sessionExpiredMinutes,
    clearSessionExpiredNotice,
    isDevTestTimerActive,
    startDevTestTimer,
    stopDevTestTimer,
    simulateSessionExpiration,
    recordPresence,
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
