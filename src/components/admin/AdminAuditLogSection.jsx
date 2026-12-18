import React, { useState, useEffect, useMemo } from 'react';
import {
  History,
  Download,
  RefreshCw,
  Search,
  ChevronDown,
  ChevronUp,
  Crown,
  Wrench,
  ShieldAlert,
  ArrowRight
} from 'lucide-react';
import { toast } from 'sonner';
import { getAdminAuditLogs, getMenuItems, getSettings } from '../../services/db';
import {
  formatAuditFieldDiffs,
  buildMenuBackupPayload,
  normalizeAdminRole
} from '../../utils/orderUtils';

const MODULE_FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'menu', label: '🍔 Menú y Precios' },
  { id: 'settings', label: '📢 Alertas y Ajustes' },
  { id: 'orders', label: '🛵 Pedidos' },
  { id: 'security', label: '🔐 Accesos VIP' }
];

const ACTION_META = {
  INSERT: {
    label: 'Creó',
    color: '#22C55E',
    bg: 'rgba(34, 197, 94, 0.14)',
    border: 'rgba(34, 197, 94, 0.35)'
  },
  UPDATE: {
    label: 'Editó',
    color: '#E5A900',
    bg: 'rgba(229, 169, 0, 0.14)',
    border: 'rgba(229, 169, 0, 0.38)'
  },
  DELETE: {
    label: 'Eliminó',
    color: '#FF2D55',
    bg: 'rgba(255, 45, 85, 0.14)',
    border: 'rgba(255, 45, 85, 0.38)'
  }
};

function AdminAuditLogSection({ items = [], settings = {}, currentUserEmail = '' }) {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [migrationPending, setMigrationPending] = useState(false);
  const [moduleFilter, setModuleFilter] = useState('all');
  const [actorFilter, setActorFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedLogId, setExpandedLogId] = useState(null);
  const [downloadingBackup, setDownloadingBackup] = useState(false);

  const fetchAuditLogs = async (showToastOnRefresh = false) => {
    setLoading(true);
    try {
      const res = await getAdminAuditLogs(150);
      setLogs(res.logs || []);
      setMigrationPending(Boolean(res.migrationPending));
      if (showToastOnRefresh && !res.migrationPending) {
        toast.success('Bitácora actualizada');
      }
    } catch {
      toast.error('No se pudo cargar la bitácora de auditoría');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAuditLogs(false);
  }, []);

  const uniqueActors = useMemo(() => {
    const set = new Set();
    logs.forEach((l) => {
      if (l.actor_email) set.add(l.actor_email);
    });
    return Array.from(set);
  }, [logs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return logs.filter((log) => {
      if (moduleFilter !== 'all' && log.module !== moduleFilter) return false;
      if (actorFilter !== 'all' && log.actor_email !== actorFilter) return false;
      if (q) {
        const haystack = `${log.summary || ''} ${log.target_name || ''} ${log.actor_email || ''}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [logs, moduleFilter, actorFilter, searchQuery]);

  const handleDownloadBackup = async () => {
    if (downloadingBackup) return;
    setDownloadingBackup(true);
    try {
      const [freshItems, freshSettings] = await Promise.all([
        items.length > 0 ? Promise.resolve(items) : getMenuItems(true),
        settings && Object.keys(settings).length > 2 ? Promise.resolve(settings) : getSettings(true)
      ]);

      const payload = buildMenuBackupPayload({
        items: freshItems,
        settings: freshSettings,
        exportedBy: currentUserEmail
      });

      const datePart = new Date().toISOString().slice(0, 10);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `antana-respaldo-menu-${datePart}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);

      toast.success(`Respaldo descargado (${payload.summary.totalItems} productos y ajustes incluidos)`);
    } catch {
      toast.error('No se pudo generar el archivo de respaldo');
    } finally {
      setDownloadingBackup(false);
    }
  };

  return (
    <div className="admin-settings-card glass">
      {/* Encabezado + Botón de Respaldo y Recarga */}
      <div
        className="admin-card-section-header"
        style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
          <History
            className="admin-section-icon"
            size={24}
            style={{ color: 'var(--accent-yellow)', flexShrink: 0, marginTop: '2px' }}
          />
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <h4 style={{ margin: 0 }}>Bitácora Inborrable de Cambios</h4>
              <span
                style={{
                  fontSize: '0.72rem',
                  fontWeight: '800',
                  padding: '0.18rem 0.6rem',
                  borderRadius: '999px',
                  background: 'rgba(229, 169, 0, 0.16)',
                  border: '1px solid rgba(229, 169, 0, 0.45)',
                  color: 'var(--accent-yellow)'
                }}
              >
                Exclusivo Jefe / Owner
              </span>
            </div>
            <p style={{ marginTop: '0.35rem' }}>
              Cada creación, cambio de precio, producto agotado o ajuste queda grabado automáticamente en Supabase. Ningún integrante del staff puede ver ni borrar este historial.
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => fetchAuditLogs(true)}
            disabled={loading}
            style={{
              padding: '0.65rem 1rem',
              borderRadius: '10px',
              border: '1px solid rgba(255,255,255,0.16)',
              background: 'rgba(255,255,255,0.05)',
              color: 'var(--text-primary)',
              fontWeight: '600',
              fontSize: '0.85rem',
              cursor: loading ? 'wait' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem'
            }}
          >
            <RefreshCw size={15} className={loading ? 'spin' : ''} />
            <span>Actualizar</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadBackup}
            disabled={downloadingBackup}
            style={{
              padding: '0.65rem 1.1rem',
              borderRadius: '10px',
              border: '1px solid rgba(229, 169, 0, 0.5)',
              background: 'rgba(229, 169, 0, 0.15)',
              color: 'var(--accent-yellow)',
              fontWeight: '700',
              fontSize: '0.85rem',
              cursor: downloadingBackup ? 'wait' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.45rem'
            }}
            title="Descargar copia de seguridad completa del menú y configuración"
          >
            <Download size={16} />
            <span>{downloadingBackup ? 'Generando...' : 'Descargar Respaldo del Menú'}</span>
          </button>
        </div>
      </div>

      {/* Aviso si falta correr la migración SQL de auditoría */}
      {migrationPending && (
        <div
          role="alert"
          style={{
            marginTop: '1rem',
            padding: '1rem 1.15rem',
            borderRadius: '12px',
            background: 'rgba(229, 169, 0, 0.08)',
            border: '1px solid rgba(229, 169, 0, 0.35)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.75rem',
            color: 'var(--text-primary)',
            fontSize: '0.88rem'
          }}
        >
          <ShieldAlert size={20} style={{ color: 'var(--accent-yellow)', flexShrink: 0, marginTop: '2px' }} />
          <div>
            <strong style={{ color: 'var(--accent-yellow)' }}>Falta activar la tabla en Supabase:</strong> Ejecuta el script{' '}
            <code>20261215_roles_and_audit_logs.sql</code> en el SQL Editor de Supabase para empezar a grabar todos los movimientos automáticamente.
          </div>
        </div>
      )}

      {/* Filtros rápidos por Módulo, Usuario y Buscador */}
      <div style={{ marginTop: '1.2rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          {MODULE_FILTERS.map((mod) => {
            const active = moduleFilter === mod.id;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => setModuleFilter(mod.id)}
                style={{
                  padding: '0.48rem 0.9rem',
                  borderRadius: '999px',
                  border: active ? '1px solid var(--accent-yellow)' : '1px solid rgba(255,255,255,0.1)',
                  background: active ? 'var(--accent-yellow)' : 'rgba(0,0,0,0.35)',
                  color: active ? 'black' : 'var(--text-secondary)',
                  fontWeight: active ? '800' : '600',
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease'
                }}
              >
                {mod.label}
              </button>
            );
          })}
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
            gap: '0.75rem'
          }}
        >
          <div style={{ position: 'relative' }}>
            <Search
              size={16}
              style={{
                position: 'absolute',
                left: '0.85rem',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-muted)'
              }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por plato, precio o acción..."
              className="search-input"
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '0.7rem 0.9rem 0.7rem 2.35rem',
                fontSize: '0.88rem'
              }}
            />
          </div>

          <select
            value={actorFilter}
            onChange={(e) => setActorFilter(e.target.value)}
            aria-label="Filtrar por usuario responsable"
            style={{
              padding: '0.7rem 0.9rem',
              borderRadius: '10px',
              border: '1px solid var(--glass-border)',
              background: 'rgba(0, 0, 0, 0.45)',
              color: 'white',
              fontSize: '0.88rem',
              cursor: 'pointer'
            }}
          >
            <option value="all" style={{ background: '#141414' }}>
              Todos los usuarios ({uniqueActors.length})
            </option>
            {uniqueActors.map((actor) => (
              <option key={actor} value={actor} style={{ background: '#141414' }}>
                {actor}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Listado Cronológico */}
      <div style={{ marginTop: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-secondary)' }}>
            Cargando historial de movimientos...
          </div>
        ) : filteredLogs.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '2.5rem 1rem',
              borderRadius: '12px',
              background: 'rgba(255,255,255,0.02)',
              border: '1px dashed rgba(255,255,255,0.1)',
              color: 'var(--text-muted)'
            }}
          >
            {logs.length === 0
              ? 'Aún no hay movimientos registrados. Haz cualquier edición en el menú o alertas y aparecerá aquí al instante.'
              : 'No encontramos movimientos con esos filtros.'}
          </div>
        ) : (
          filteredLogs.map((log) => {
            const meta = ACTION_META[log.action] || ACTION_META.UPDATE;
            const isOwnerActor = normalizeAdminRole(log.actor_role, 'staff') === 'owner';
            const diffs = formatAuditFieldDiffs(log.before_data, log.after_data);
            const isExpanded = expandedLogId === log.id;

            return (
              <div
                key={log.id}
                style={{
                  padding: '0.95rem 1.1rem',
                  borderRadius: '12px',
                  background: 'rgba(0, 0, 0, 0.35)',
                  border: '1px solid rgba(255, 255, 255, 0.07)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.55rem'
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '0.75rem',
                    flexWrap: 'wrap'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                    <span
                      style={{
                        fontSize: '0.73rem',
                        fontWeight: '800',
                        padding: '0.18rem 0.58rem',
                        borderRadius: '999px',
                        color: meta.color,
                        background: meta.bg,
                        border: `1px solid ${meta.border}`,
                        textTransform: 'uppercase',
                        letterSpacing: '0.4px'
                      }}
                    >
                      {meta.label}
                    </span>

                    <strong style={{ fontSize: '0.93rem', color: 'var(--text-primary)' }}>
                      {log.summary}
                    </strong>
                  </div>

                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                    {new Date(log.created_at).toLocaleString('es-CO', {
                      dateStyle: 'medium',
                      timeStyle: 'short'
                    })}
                  </span>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                    fontSize: '0.8rem',
                    color: 'var(--text-secondary)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <span>Responsable:</span>
                    <strong style={{ color: 'var(--text-primary)' }}>{log.actor_email}</strong>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        fontSize: '0.7rem',
                        fontWeight: '700',
                        padding: '0.12rem 0.5rem',
                        borderRadius: '999px',
                        background: isOwnerActor ? 'rgba(229, 169, 0, 0.14)' : 'rgba(0, 210, 255, 0.12)',
                        border: isOwnerActor
                          ? '1px solid rgba(229, 169, 0, 0.35)'
                          : '1px solid rgba(0, 210, 255, 0.3)',
                        color: isOwnerActor ? 'var(--accent-yellow)' : 'var(--accent-cyan)'
                      }}
                    >
                      {isOwnerActor ? <Crown size={11} /> : <Wrench size={11} />}
                      <span>{isOwnerActor ? 'Jefe / Owner' : log.actor_role === 'sistema' ? 'SQL' : 'Staff'}</span>
                    </span>
                  </div>

                  {diffs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        color: 'var(--accent-yellow)',
                        fontSize: '0.8rem',
                        fontWeight: '700',
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.25rem',
                        padding: 0
                      }}
                    >
                      <span>{isExpanded ? 'Ocultar detalle' : 'Ver antes y después'}</span>
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                  )}
                </div>

                {isExpanded && diffs.length > 0 && (
                  <div
                    style={{
                      marginTop: '0.35rem',
                      padding: '0.75rem 0.9rem',
                      borderRadius: '8px',
                      background: 'rgba(255, 255, 255, 0.03)',
                      border: '1px solid rgba(255, 255, 255, 0.06)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '0.4rem',
                      fontSize: '0.82rem'
                    }}
                  >
                    {diffs.map((d) => (
                      <div
                        key={d.field}
                        style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}
                      >
                        <span style={{ color: 'var(--text-muted)', minWidth: '115px' }}>{d.label}:</span>
                        <span style={{ color: '#ff8a8a', textDecoration: d.before !== '—' ? 'line-through' : 'none' }}>
                          {d.before}
                        </span>
                        <ArrowRight size={13} style={{ color: 'var(--text-muted)' }} />
                        <strong style={{ color: '#4ade80' }}>{d.after}</strong>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

export default AdminAuditLogSection;
