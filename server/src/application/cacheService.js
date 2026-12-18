/**
 * Caché compartida en memoria en el servidor Node.js.
 * Aliviana la carga sobre la base de datos (Supabase / MySQL / PostgreSQL):
 * cientos de clientes concurrentes leen menú, barrios y configuración desde RAM
 * y la BD solo se consulta una vez cada `ttlMs` (por defecto 5 minutos).
 */
export class MemoryCacheService {
  constructor(ttlMs = 1000 * 60 * 5) {
    this.ttlMs = ttlMs;
    this.store = new Map();
    this.inflight = new Map();
  }

  get(key) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp >= this.ttlMs) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key, value) {
    this.store.set(key, { value, timestamp: Date.now() });
    return value;
  }

  invalidate(key) {
    this.store.delete(key);
  }

  clear() {
    this.store.clear();
    this.inflight.clear();
  }

  async getOrLoad(key, loader, forceRefresh = false) {
    if (!forceRefresh) {
      const cached = this.get(key);
      if (cached !== null) return cached;
      if (this.inflight.has(key)) return this.inflight.get(key);
    }

    const promise = Promise.resolve()
      .then(() => loader())
      .then((value) => {
        this.set(key, value);
        return value;
      })
      .finally(() => {
        this.inflight.delete(key);
      });

    this.inflight.set(key, promise);
    return promise;
  }
}
