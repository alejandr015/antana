import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Trash2, UserPlus, ShieldAlert, KeyRound, ShieldCheck, Clock, CheckCircle2, Play, Eye, Zap, Square, Link2, Copy } from 'lucide-react';
import { getAdminUsers, addAdminUser, deleteAdminUser, getSettings, saveSettings } from '../../services/db';
import {
  ADMIN_SESSION_TIMEOUT_OPTIONS,
  DEFAULT_ADMIN_SESSION_TIMEOUT_MINUTES,
  normalizeSessionTimeoutMinutes,
  formatSessionTimeoutLabel,
  buildSessionExpiredMessage,
  canRevokeAdminAccess,
  buildStaffInviteUrl
} from '../../utils/orderUtils';
import { useAuth, LAST_ACTIVITY_STORAGE_KEY } from '../../context/AuthContext';
import { supabase } from '../../services/supabaseClient';
import AlertModal from '../AlertModal';

function AdminSecurityTab({ settings, setSettings }) {
  const [adminUsers, setAdminUsers] = useState([]);
  const [newEmail, setNewEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingTimeout, setSavingTimeout] = useState(false);
  const [previewExpiredModalOpen, setPreviewExpiredModalOpen] = useState(false);
  const [devRemainingSeconds, setDevRemainingSeconds] = useState(15);

  const {
    user: currentAuthUser,
    isDevTestTimerActive,
    startDevTestTimer,
    stopDevTestTimer,
    simulateSessionExpiration
  } = useAuth();

  const activeTimeoutMinutes = normalizeSessionTimeoutMinutes(
    settings?.sessionTimeoutMinutes ??
      localStorage.getItem('antana_admin_timeout_minutes') ??
      DEFAULT_ADMIN_SESSION_TIMEOUT_MINUTES
  );

  useEffect(() => {
    if (!isDevTestTimerActive) {
      setDevRemainingSeconds(15);
      return;
    }
    const updateCountdown = () => {
      const last = Number(localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY) || Date.now());
      const elapsedMs = Date.now() - last;
      const remaining = Math.max(0, Math.ceil((15000 - elapsedMs) / 1000));
      setDevRemainingSeconds(remaining);
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 250);
    return () => clearInterval(timer);
  }, [isDevTestTimerActive]);

  const handleSelectTimeout = async (minutes) => {
    const normalized = normalizeSessionTimeoutMinutes(minutes);
    if (normalized === activeTimeoutMinutes || savingTimeout) return;

    setSavingTimeout(true);
    try {
      const baseSettings = settings && Object.keys(settings).length > 2 ? settings : await getSettings();
      const updatedSettings = {
        ...baseSettings,
        sessionTimeoutMinutes: normalized
      };

      await saveSettings(updatedSettings);
      if (typeof setSettings === 'function') {
        setSettings(updatedSettings);
      }

      const nowStr = String(Date.now());
      localStorage.setItem('antana_admin_timeout_minutes', String(normalized));
      localStorage.setItem('antana_admin_last_activity', nowStr);

      toast.success(`Cierre automático configurado en ${formatSessionTimeoutLabel(normalized)}`);
    } catch {
      toast.error('No se pudo guardar el tiempo de sesión. Intenta nuevamente.');
    } finally {
      setSavingTimeout(false);
    }
  };
  
  // Estado para el modal de confirmación premium
  const [modalConfig, setModalConfig] = useState({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: null,
    confirmText: '',
    cancelText: 'Cancelar'
  });

  const closeModal = () => setModalConfig(prev => ({ ...prev, isOpen: false }));

  useEffect(() => {
    loadAdmins();
  }, []);

  const loadAdmins = async () => {
    try {
      setLoading(true);
      const data = await getAdminUsers();
      setAdminUsers(data);
    } catch (error) {
      toast.error('Error al cargar la lista de administradores');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyStaffInviteLink = async () => {
    const inviteUrl = buildStaffInviteUrl(window.location.origin);
    try {
      await navigator.clipboard.writeText(inviteUrl);
      toast.success('Enlace de registro copiado. Envíalo por WhatsApp al correo que acabas de autorizar.');
    } catch {
      toast.info(`Comparte este enlace con el nuevo integrante: ${inviteUrl}`);
    }
  };

  const handleAddAdmin = async (e) => {
    e.preventDefault();
    if (!newEmail.trim()) return;

    try {
      await addAdminUser(newEmail);
      toast.success('Correo autorizado. Ahora cópiale el enlace de registro para que cree su contraseña.');
      setNewEmail('');
      loadAdmins();
    } catch (error) {
      toast.error('No se pudo autorizar el correo. Verifica que no esté ya en la lista.');
    }
  };

  const handleDeleteAdmin = (id, email) => {
    const revokeCheck = canRevokeAdminAccess({
      targetEmail: email,
      currentAdminEmail: currentAuthUser?.email,
      totalAdmins: adminUsers.length
    });

    if (!revokeCheck.allowed) {
      toast.error(revokeCheck.reason);
      return;
    }

    setModalConfig({
      isOpen: true,
      title: 'Revocar Acceso',
      message: `¿Estás seguro de revocar el acceso a ${email}? No podrá volver a entrar al panel.`,
      confirmText: 'Sí, Revocar Acceso',
      onConfirm: async () => {
        closeModal();
        try {
          await deleteAdminUser(id);
          toast.success(`Acceso revocado para ${email}`);
          loadAdmins();
        } catch (error) {
          toast.error(error?.message || 'Error al revocar el acceso');
        }
      }
    });
  };

  const handleSendPasswordReset = (email) => {
    setModalConfig({
      isOpen: true,
      title: 'Recuperar Clave',
      message: `¿Deseas enviar un enlace de recuperación de contraseña a ${email}?`,
      confirmText: 'Enviar Enlace',
      onConfirm: async () => {
        closeModal();
        const { error } = await supabase.auth.resetPasswordForEmail(email);
        if (error) {
          toast.error('Hubo un error al enviar el correo. Dile al usuario que lo haga desde el Login.');
        } else {
          toast.success(`Enlace enviado a ${email}`);
        }
      }
    });
  };

  return (
    <div className="admin-content-card">
      <div className="admin-tab-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem', background: 'linear-gradient(90deg, rgba(229, 169, 0, 0.05) 0%, transparent 100%)', padding: '1.5rem', borderRadius: '12px', borderLeft: '4px solid var(--accent-yellow)' }}>
        <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
          <div style={{ background: 'rgba(229, 169, 0, 0.1)', width: '56px', height: '56px', borderRadius: '14px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-yellow)', boxShadow: '0 0 20px rgba(229, 169, 0, 0.15)' }}>
            <ShieldCheck size={32} />
          </div>
          <div className="admin-tab-title-group">
            <h2 className="admin-card-title" style={{ fontSize: '1.8rem', marginBottom: '0.2rem', textShadow: '0 2px 10px rgba(229, 169, 0, 0.2)' }}>Seguridad y Accesos VIP</h2>
            <p className="admin-card-subtitle" style={{ fontSize: '0.95rem', opacity: 0.8 }}>Centro de control absoluto. Decide quién entra y quién se queda fuera del panel.</p>
          </div>
        </div>
      </div>

      <div className="admin-settings-form-layout">

        <div className="admin-settings-card glass" style={{ marginBottom: '1.5rem' }}>
          <div className="admin-card-section-header" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
              <Clock className="admin-section-icon" size={24} style={{ color: 'var(--accent-yellow)', flexShrink: 0, marginTop: '2px' }} />
              <div>
                <h4>Tiempo de Cierre Automático de Sesión</h4>
                <p>
                  Define cuánto tiempo puede permanecer abierta tu sesión sin actividad. Si entras antes de cumplirse el tiempo y cambias de pantalla, tocas un botón o te desplazas, el contador se reinicia automáticamente.
                </p>
              </div>
            </div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.45rem 0.9rem',
                borderRadius: '999px',
                background: 'rgba(229, 169, 0, 0.14)',
                border: '1px solid rgba(229, 169, 0, 0.45)',
                color: 'var(--accent-yellow)',
                fontWeight: '700',
                fontSize: '0.85rem',
                whiteSpace: 'nowrap'
              }}
            >
              <CheckCircle2 size={16} />
              <span>Activo: {formatSessionTimeoutLabel(activeTimeoutMinutes)}</span>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))',
              gap: '0.85rem',
              marginTop: '1.25rem'
            }}
          >
            {ADMIN_SESSION_TIMEOUT_OPTIONS.map((option) => {
              const isSelected = activeTimeoutMinutes === option.minutes;
              return (
                <button
                  key={option.minutes}
                  type="button"
                  disabled={savingTimeout}
                  onClick={() => handleSelectTimeout(option.minutes)}
                  style={{
                    padding: '0.95rem 0.75rem',
                    borderRadius: '12px',
                    border: isSelected
                      ? '2px solid var(--accent-yellow)'
                      : '1px solid var(--glass-border)',
                    background: isSelected
                      ? 'linear-gradient(180deg, rgba(229, 169, 0, 0.22) 0%, rgba(229, 169, 0, 0.08) 100%)'
                      : 'rgba(0, 0, 0, 0.35)',
                    color: isSelected ? 'var(--accent-yellow)' : 'var(--text-primary)',
                    fontWeight: isSelected ? '800' : '600',
                    fontSize: '0.95rem',
                    cursor: savingTimeout ? 'wait' : 'pointer',
                    transition: 'all 0.2s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.25rem',
                    boxShadow: isSelected ? '0 0 18px rgba(229, 169, 0, 0.18)' : 'none'
                  }}
                >
                  <span>{option.shortLabel}</span>
                  {option.minutes === DEFAULT_ADMIN_SESSION_TIMEOUT_MINUTES && (
                    <span style={{ fontSize: '0.7rem', opacity: 0.75, fontWeight: '500' }}>
                      Predeterminado
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {import.meta.env.DEV && (
            <div
              style={{
                marginTop: '1.5rem',
                padding: '1.15rem 1.25rem',
                borderRadius: '12px',
                background: 'rgba(229, 169, 0, 0.06)',
                border: '1px dashed rgba(229, 169, 0, 0.45)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.9rem'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--accent-yellow)', fontWeight: '700', fontSize: '0.9rem' }}>
                  <Zap size={18} />
                  <span>Simulador Local de Sesión (Solo visible en entorno local)</span>
                </div>
                {isDevTestTimerActive && (
                  <span
                    style={{
                      padding: '0.3rem 0.75rem',
                      borderRadius: '999px',
                      background: devRemainingSeconds <= 5 ? 'rgba(255, 45, 85, 0.2)' : 'rgba(229, 169, 0, 0.2)',
                      border: `1px solid ${devRemainingSeconds <= 5 ? 'var(--accent-pink)' : 'var(--accent-yellow)'}`,
                      color: devRemainingSeconds <= 5 ? 'var(--accent-pink)' : 'var(--accent-yellow)',
                      fontWeight: '800',
                      fontSize: '0.85rem'
                    }}
                  >
                    Cerrando en {devRemainingSeconds}s (mueve el mouse para reiniciar)
                  </span>
                )}
              </div>

              {isDevTestTimerActive && (
                <div style={{ height: '6px', width: '100%', background: 'rgba(255,255,255,0.08)', borderRadius: '999px', overflow: 'hidden' }}>
                  <div
                    style={{
                      height: '100%',
                      width: `${Math.min(100, Math.max(0, (devRemainingSeconds / 15) * 100))}%`,
                      background: devRemainingSeconds <= 5 ? 'var(--accent-pink)' : 'var(--accent-yellow)',
                      transition: 'width 0.25s linear, background 0.2s ease'
                    }}
                  />
                </div>
              )}

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem' }}>
                <button
                  type="button"
                  onClick={() => setPreviewExpiredModalOpen(true)}
                  style={{
                    flex: '1 1 200px',
                    padding: '0.75rem 1rem',
                    borderRadius: '10px',
                    border: '1px solid rgba(255,255,255,0.18)',
                    background: 'rgba(255,255,255,0.06)',
                    color: 'var(--text-primary)',
                    fontWeight: '600',
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <Eye size={16} />
                  <span>Vista previa del modal ({formatSessionTimeoutLabel(activeTimeoutMinutes)})</span>
                </button>

                {!isDevTestTimerActive ? (
                  <button
                    type="button"
                    onClick={() => {
                      startDevTestTimer();
                      toast.info('Prueba de 15s iniciada: suelta el mouse para ver cómo expira, o muévelo para reiniciar a 15s.');
                    }}
                    style={{
                      flex: '1 1 200px',
                      padding: '0.75rem 1rem',
                      borderRadius: '10px',
                      border: '1px solid rgba(229, 169, 0, 0.5)',
                      background: 'rgba(229, 169, 0, 0.14)',
                      color: 'var(--accent-yellow)',
                      fontWeight: '700',
                      fontSize: '0.88rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem'
                    }}
                  >
                    <Play size={16} />
                    <span>Activar contador real (15 seg)</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      stopDevTestTimer();
                      toast.success('Prueba de 15s detenida. Volviste al tiempo normal.');
                    }}
                    style={{
                      flex: '1 1 200px',
                      padding: '0.75rem 1rem',
                      borderRadius: '10px',
                      border: '1px solid rgba(255, 45, 85, 0.5)',
                      background: 'rgba(255, 45, 85, 0.16)',
                      color: 'var(--accent-pink)',
                      fontWeight: '700',
                      fontSize: '0.88rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem'
                    }}
                  >
                    <Square size={16} />
                    <span>Detener contador de 15 seg</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => simulateSessionExpiration(activeTimeoutMinutes)}
                  style={{
                    flex: '1 1 200px',
                    padding: '0.75rem 1rem',
                    borderRadius: '10px',
                    border: '1px solid rgba(255, 45, 85, 0.45)',
                    background: 'rgba(255, 45, 85, 0.12)',
                    color: 'var(--accent-pink)',
                    fontWeight: '700',
                    fontSize: '0.88rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.5rem'
                  }}
                >
                  <Zap size={16} />
                  <span>Simular cierre real ahora</span>
                </button>
              </div>
            </div>
          )}
        </div>
        
        <div className="admin-settings-card glass">
          <div className="admin-card-section-header">
            <ShieldAlert className="admin-section-icon pink" size={24} />
            <div>
              <h4>Lista de Correos Autorizados (VIP)</h4>
              <p>Si un usuario no está en esta lista, será rechazado aunque sepa la contraseña.</p>
            </div>
          </div>

          <form onSubmit={handleAddAdmin} className="admin-inline-form">
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="ejemplo@antana.com"
              className="admin-input"
              style={{ flex: 1, padding: '1rem', background: 'rgba(0,0,0,0.4)', border: '1px solid var(--glass-border)', borderRadius: '8px', color: 'white', fontSize: '1rem' }}
              required
            />
            <button type="submit" className="cta-button" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', padding: '1rem 2rem', justifyContent: 'center' }}>
              <UserPlus size={20} />
              <span>Autorizar Correo</span>
            </button>
          </form>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.85rem',
              padding: '0.9rem 1.1rem',
              marginBottom: '1.25rem',
              borderRadius: '10px',
              background: 'rgba(229, 169, 0, 0.06)',
              border: '1px solid rgba(229, 169, 0, 0.22)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
              <Link2 size={18} style={{ color: 'var(--accent-yellow)', flexShrink: 0 }} />
              <span>
                <strong style={{ color: 'var(--text-primary)' }}>¿Nuevo integrante?</strong> Primero autoriza su correo arriba y luego envíale este enlace privado por WhatsApp para que cree su clave.
              </span>
            </div>
            <button
              type="button"
              onClick={handleCopyStaffInviteLink}
              style={{
                padding: '0.6rem 1rem',
                borderRadius: '8px',
                border: '1px solid rgba(229, 169, 0, 0.45)',
                background: 'rgba(229, 169, 0, 0.14)',
                color: 'var(--accent-yellow)',
                fontWeight: '700',
                fontSize: '0.84rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                whiteSpace: 'nowrap'
              }}
            >
              <Copy size={15} />
              <span>Copiar Enlace de Registro</span>
            </button>
          </div>

          <div className="admin-table-container">
            <table className="admin-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.03)', borderBottom: '1px solid var(--glass-border)', textAlign: 'left' }}>
                  <th style={{ padding: '1.2rem 1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Correo Electrónico</th>
                  <th style={{ padding: '1.2rem 1rem', color: 'var(--text-secondary)', fontWeight: '600' }}>Fecha de Autorización</th>
                  <th style={{ padding: '1.2rem 1rem', color: 'var(--text-secondary)', fontWeight: '600', textAlign: 'right' }}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan="3" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-secondary)' }}>Cargando lista VIP...</td>
                  </tr>
                ) : adminUsers.length === 0 ? (
                  <tr>
                    <td colSpan="3" style={{ textAlign: 'center', padding: '3rem', color: 'var(--text-muted)' }}>
                      No hay administradores registrados
                    </td>
                  </tr>
                ) : (
                  adminUsers.map((user) => {
                    const isCurrentAdmin =
                      Boolean(currentAuthUser?.email) &&
                      user.email?.toLowerCase().trim() === currentAuthUser.email.toLowerCase().trim();
                    const revokeCheck = canRevokeAdminAccess({
                      targetEmail: user.email,
                      currentAdminEmail: currentAuthUser?.email,
                      totalAdmins: adminUsers.length
                    });

                    return (
                      <tr key={user.id} style={{ borderBottom: '1px solid rgba(255,255,255,0.02)' }}>
                        <td style={{ padding: '1.2rem 1rem', fontWeight: '500', color: 'var(--text-primary)' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                            <span>{user.email}</span>
                            {isCurrentAdmin && (
                              <span
                                style={{
                                  fontSize: '0.7rem',
                                  fontWeight: '700',
                                  padding: '0.15rem 0.55rem',
                                  borderRadius: '999px',
                                  background: 'rgba(229, 169, 0, 0.16)',
                                  border: '1px solid rgba(229, 169, 0, 0.4)',
                                  color: 'var(--accent-yellow)'
                                }}
                              >
                                Sesión actual
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ padding: '1.2rem 1rem', color: 'var(--text-muted)' }}>
                          {new Date(user.created_at).toLocaleDateString()}
                        </td>
                        <td style={{ padding: '1.2rem 1rem' }}>
                          <div style={{ display: 'flex', gap: '0.8rem', justifyContent: 'flex-end' }}>
                            <button
                              onClick={() => handleSendPasswordReset(user.email)}
                              className="admin-btn-icon"
                              style={{ padding: '0.6rem 1rem', borderRadius: '6px', background: 'rgba(229, 169, 0, 0.1)', color: 'var(--accent-yellow)', border: '1px solid rgba(229, 169, 0, 0.2)', display: 'flex', gap: '0.5rem', alignItems: 'center', cursor: 'pointer', transition: 'all 0.2s' }}
                              title="Enviar enlace para cambiar contraseña"
                              onMouseOver={(e) => { e.currentTarget.style.background = 'rgba(229, 169, 0, 0.2)' }}
                              onMouseOut={(e) => { e.currentTarget.style.background = 'rgba(229, 169, 0, 0.1)' }}
                            >
                              <KeyRound size={16} /> <span className="mobile-hidden" style={{ fontSize: '0.85rem', fontWeight: '600' }}>Recuperar</span>
                            </button>
                            <button
                              onClick={() => handleDeleteAdmin(user.id, user.email)}
                              className="admin-btn-icon"
                              aria-disabled={!revokeCheck.allowed}
                              style={{
                                padding: '0.6rem 1rem',
                                borderRadius: '6px',
                                background: revokeCheck.allowed ? 'rgba(255, 45, 85, 0.1)' : 'rgba(255, 255, 255, 0.04)',
                                color: revokeCheck.allowed ? 'var(--accent-pink)' : 'var(--text-muted)',
                                border: revokeCheck.allowed ? '1px solid rgba(255, 45, 85, 0.2)' : '1px solid rgba(255, 255, 255, 0.08)',
                                display: 'flex',
                                alignItems: 'center',
                                cursor: revokeCheck.allowed ? 'pointer' : 'not-allowed',
                                opacity: revokeCheck.allowed ? 1 : 0.45,
                                transition: 'all 0.2s'
                              }}
                              title={revokeCheck.allowed ? 'Revocar acceso' : revokeCheck.reason}
                              onMouseOver={(e) => {
                                if (revokeCheck.allowed) e.currentTarget.style.background = 'rgba(255, 45, 85, 0.2)';
                              }}
                              onMouseOut={(e) => {
                                if (revokeCheck.allowed) e.currentTarget.style.background = 'rgba(255, 45, 85, 0.1)';
                              }}
                            >
                              <Trash2 size={18} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>
      <AlertModal 
        isOpen={modalConfig.isOpen}
        title={modalConfig.title}
        message={modalConfig.message}
        onClose={closeModal}
        onConfirm={modalConfig.onConfirm}
        confirmText={modalConfig.confirmText}
        cancelText={modalConfig.cancelText}
      />
      <AlertModal
        isOpen={previewExpiredModalOpen}
        title="Sesión cerrada por inactividad"
        message={buildSessionExpiredMessage(activeTimeoutMinutes)}
        confirmText="Ir al Login"
        cancelText="Cerrar vista previa"
        onConfirm={() => {
          setPreviewExpiredModalOpen(false);
          toast.info('En un vencimiento real, este botón te lleva directo a /login con la sesión ya cerrada.');
        }}
        onClose={() => setPreviewExpiredModalOpen(false)}
      />
    </div>
  );
}

export default AdminSecurityTab;
