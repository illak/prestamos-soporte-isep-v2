# CLAUDE.md — prestamos-soporte-isep-v2

## Proyecto

Sistema de préstamos e inventario para el ISEP (Instituto Superior de Estudios Pedagógicos de Córdoba). Gestiona equipamiento IT (notebooks, proyectores, cables, etc.) con circuito de préstamos a personas y asignaciones fijas a ubicaciones físicas.

**Ruta:** `/home/illak/proyectos/isep/prestamos-soporte-isep-v2`

---

## Stack

- **Backend:** Node.js + Express + better-sqlite3 + express-validator v7
- **Frontend:** React + Vite + Tailwind CSS + react-hook-form + react-toastify + lucide-react
- **Bot:** node-telegram-bot-api (long-polling)
- **DB:** SQLite (`./data/prestamos.db`, persistido en volumen Docker)
- **Infra:** Docker + Docker Compose

---

## Archivos clave

| Archivo | Rol |
|---|---|
| `backend/database.js` | Schema + migración automática al arrancar |
| `backend/routes/inventario.js` | CRUD + `/asignar` + `/liberar` |
| `backend/bot/index.js` | Entry point del bot + router de callbacks |
| `backend/bot/handlers/asignaciones.js` | Flujo asignar/liberar/listar desde Telegram |
| `frontend/src/services/api.js` | Cliente REST con `buildQuery()` |
| `frontend/src/pages/` | Dashboard, Usuarios, Insumos, Categorías, Áreas, Ubicaciones, Préstamos |

---

## Comandos frecuentes

```bash
# Deploy
docker compose down && docker compose up -d --build
docker compose logs -f backend

# Desarrollo local
cd backend && npm run dev
cd frontend && npm run dev

# Inspeccionar DB directamente
sqlite3 ./data/prestamos.db ".tables"
sqlite3 ./data/prestamos.db "SELECT * FROM inventario LIMIT 5;"
```

---

## Reglas context-mode (OBLIGATORIO)

- **NO usar Bash** para comandos que produzcan >20 líneas — usar `ctx_batch_execute` o `ctx_execute`
- **NO usar Read para análisis** — usar `ctx_execute_file`
- **NO usar WebFetch** — usar `ctx_fetch_and_index`
- **Bash solo para:** git, mkdir, rm, mv, docker, navegación corta

---

## Esquema de datos (v2)

Tablas principales: `inventario`, `categorias`, `tipos`, `estados`, `ubicaciones`, `areas`, `usuarios`, `prestamos`.

- Items `condicion='Asignable'` → flujo de asignación (ubicación obligatoria, persona opcional), no genera registro en `prestamos`
- Items `condicion='Entregable'` → flujo de préstamo a persona, genera registro en `prestamos`

---

## Migración automática

`database.js` detecta el esquema viejo (`insumos`/`tipologias`) al arrancar y migra automáticamente. La migración es idempotente (incluye `DROP TABLE IF EXISTS usuarios_fixed` y normalización de roles vía CASE en INSERT).
