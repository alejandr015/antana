import React, { useEffect, useRef } from 'react';

const TURNSTILE_SCRIPT_ID = 'cf-turnstile-script';
const TURNSTILE_SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

/**
 * Widget Anti-Bots de Cloudflare Turnstile (modo oscuro / invisible cuando sea posible).
 * Se activa automáticamente cuando VITE_TURNSTILE_SITE_KEY está configurada en variables de entorno.
 */
function TurnstileWidget({ onVerify, resetSignal = 0 }) {
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const onVerifyRef = useRef(onVerify);

  useEffect(() => {
    onVerifyRef.current = onVerify;
  }, [onVerify]);

  useEffect(() => {
    if (!siteKey) return undefined;

    let cancelled = false;

    const mountWidget = () => {
      if (cancelled || !containerRef.current || !window.turnstile) return;
      if (widgetIdRef.current !== null) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignorar limpieza previa
        }
        widgetIdRef.current = null;
      }

      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: 'dark',
        callback: (token) => onVerifyRef.current?.(token || ''),
        'expired-callback': () => onVerifyRef.current?.(''),
        'error-callback': () => onVerifyRef.current?.('')
      });
    };

    if (window.turnstile) {
      mountWidget();
    } else {
      let script = document.getElementById(TURNSTILE_SCRIPT_ID);
      if (!script) {
        script = document.createElement('script');
        script.id = TURNSTILE_SCRIPT_ID;
        script.src = TURNSTILE_SCRIPT_SRC;
        script.async = true;
        script.defer = true;
        document.head.appendChild(script);
      }
      script.addEventListener('load', mountWidget);
      return () => {
        cancelled = true;
        script.removeEventListener('load', mountWidget);
      };
    }

    return () => {
      cancelled = true;
      if (widgetIdRef.current !== null && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {
          // Ignorar desmontaje
        }
        widgetIdRef.current = null;
      }
    };
  }, [siteKey]);

  useEffect(() => {
    if (!siteKey || resetSignal === 0) return;
    if (widgetIdRef.current !== null && window.turnstile) {
      try {
        window.turnstile.reset(widgetIdRef.current);
        onVerifyRef.current?.('');
      } catch {
        // Ignorar si aún no cargó
      }
    }
  }, [resetSignal, siteKey]);

  if (!siteKey) return null;

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        marginBottom: '1.2rem',
        minHeight: '65px'
      }}
    >
      <div ref={containerRef} />
    </div>
  );
}

export default TurnstileWidget;
