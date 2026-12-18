# Arquitectura Hexagonal y Guía de Migración – Antana

Este documento describe la arquitectura de **Puertos y Adaptadores** implementada en Antana para operar hoy en **Vercel + Supabase** y permitir migrar en el futuro a **Hostinger** (u otro hosting) y a otro gestor de base de datos (**MySQL / MariaDB / PostgreSQL**) modificando únicamente los adaptadores y variables de entorno.

---

## 1. Arquitectura General

```text
[ Frontend React + Vite (src/) ]
   ├── UI / Pages / Context / Hooks (0 imports de Supabase)
   ├── src/services/db.js + authService.js   (Fachadas + Caché 5 min + Reintentos)
   ├── src/services/ports/backendPorts.js    (Contratos: DataPort, AuthPort, StoragePort)
   ├── src/services/container.js             (Inyección según VITE_BACKEND_PROVIDER)
   └── src/services/adapters/
         ├── supabase/supabaseBackendAdapter.js   <-- Activo hoy (Vercel + Supabase)
         └── http/httpBackendAdapter.js           <-- Listo para Backend Node.js

[ Backend Node.js + Express (server/) – Arquitectura Hexagonal Pura ]
   ├── src/domain/         (Reglas puras: salsas gratis QC-03, celular 10 dígitos, roles)
   ├── src/ports/          (Interfaces: DataRepositoryPort, AuthPort, StoragePort)
   ├── src/application/    (Casos de uso + MemoryCacheService 5 min compartida en RAM)
   └── src/infrastructure/
         ├── container.js  (Inyección según DB_PROVIDER=supabase | sql)
         ├── http/         (API REST Express /api/v1/* + Rate Limiting + Guards JWT)
         └── adapters/
               ├── supabase/supabaseServerAdapter.js  <-- Funcional con Supabase hoy
               └── sql/sqlServerAdapter.js            <-- Plantilla para MySQL / Postgres
```

---

## 2. Escenario A: Operación Actual (Vercel + Supabase)
No necesitas cambiar nada en producción:
- En Vercel, `VITE_BACKEND_PROVIDER` toma por defecto `supabase`.
- `vercel.json` sigue intacto con sus cabeceras CSP/HSTS, cron `/api/keepalive` y rewrites SPA.

---

## 3. Escenario B: Activar el Backend Node.js (`server/`) con Supabase (Aliviar la BD)
1. En `server/`:
   ```bash
   cd server
   cp .env.example .env
   npm install
   npm start
   ```
2. En el Frontend (`.env` o variables de Vercel/Hostinger):
   ```env
   VITE_BACKEND_PROVIDER=http
   VITE_API_BASE_URL=https://api.tudominio.com/api/v1
   ```
3. **Resultado:** Todo el tráfico de menú, barrios y configuración se sirve desde la **caché compartida en RAM de Node.js** (1 consulta a Supabase cada 5 minutos en lugar de cientos simultáneas).

---

## 4. Escenario C: Migrar el Frontend a Hostinger
1. Ejecuta `npm run build` en la raíz del proyecto.
2. Sube el contenido de `dist/` a `public_html/` en Hostinger.
3. El archivo `public/.htaccess` ya se copia automáticamente a `dist/.htaccess`, habilitando el enrutamiento SPA (`/menu`, `/admin`, `/login`) y las cabeceras de seguridad en Apache sin afectar a Vercel.

---

## 5. Escenario D: Cambiar de Base de Datos (Supabase → MySQL / PostgreSQL en Hostinger)
1. Instala en `server/` el driver o ORM que elijas (`mysql2`, `pg`, `knex` o `prisma`).
2. Implementa los 3 puertos (`dataRepo`, `authPort`, `storagePort`) en `server/src/infrastructure/adapters/sql/sqlServerAdapter.js`.
3. Cambia en `server/.env`:
   ```env
   DB_PROVIDER=sql
   SQL_DIALECT=mysql
   DATABASE_URL=mysql://usuario:clave@host:3306/antana
   ```
4. **Ningún componente de React ni ningún caso de uso en `server/src/application/` requiere cambios.**
