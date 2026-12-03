# Sistema de Gestión de Préstamos de Equipos Informáticos

**ISEP - Instituto Superior de Estudios Pedagógicos, Córdoba, Argentina**

Sistema web para gestionar préstamos de equipos informáticos (notebooks, periféricos, etc.) con control de devoluciones, alertas visuales, estadísticas, **bot de Telegram** para gestión remota y **modo Tótem Táctil** con lector QR/barras USB.

## Características Principales

### Aplicación Web
- **Gestión de Usuarios**: CRUD completo con roles (usuario y soporte_it)
  - Selector de área/equipo con opciones desde la base de datos
  - Posibilidad de agregar nuevas áreas personalizadas
  - Importación/Exportación CSV
- **Gestión de Insumos**: Inventario de equipos con estados (Disponible, En préstamo, En mantenimiento, Dado de baja)
  - Estadísticas por estado con filtros rápidos
  - Historial de préstamos por equipo
  - Importación/Exportación CSV
- **Gestión de Tipologías**: Administración dinámica de tipos de equipamiento
  - Crear, editar, eliminar tipos
  - Activar/desactivar tipologías
  - Contador de insumos por tipo
- **Sistema de Préstamos**:
  - Flujos rápidos de préstamo/devolución desde listado de insumos (2 clics)
  - Alertas visuales por días transcurridos sin devolución
  - Selector de responsable IT
- **Dashboard con Gráficos**:
  - 3 métricas principales: Activos hoy, Pendientes de devolución, Insumos disponibles
  - 6 gráficos: Préstamos por día (tipología), Préstamos por día (área), Distribución por tipología, Insumos más prestados, Usuarios con más préstamos activos, Préstamos más antiguos
- **Tema Oscuro/Claro**: Toggle de tema con preferencia guardada (oscuro por defecto)
- **Branding ISEP**: Logo del instituto en el encabezado

### Tótem Táctil y Escáner QR/Barras USB
- **Vista Kiosko (`/totem`)**: Interfaz fullscreen táctil (portrait/landscape) en modo oscuro neón verde/pixel pensada para pantallas táctiles tipo cajero ATM.
- **Escucha Híbrida de Escáner USB**:
  - Escucha global **USB HID** (emulación de teclado + Enter) en `/totem`.
  - Stream en tiempo real **Server-Sent Events (SSE)** (`GET /api/totem/events`) alimentado por `POST /api/totem/scan`.
  - Servicio opcional `scanner-daemon/` en Node.js puro para lectores USB Serial (`/dev/ttyACM0`) o `evdev` (`/dev/input/...`) sin depender del foco del navegador.
- **Generación e Impresión de Etiquetas QR**: Desde **Inventario**, cada equipo cuenta con su QR descargable en PNG o imprimible en planilla (resolución flexible por `lbl_activo`, `serie`, `ISEP-INV:<id>` o URL directa).
- **Configuración del Tótem (`/totem-config`)**:
  - Activación/desactivación de **asignación automática de Responsable IT** (cuando está activa agiliza el retiro con un usuario IT configurable, ej. `Tótem Autoservicio`; cuando está desactivada exige seleccionar un técnico `soporte_it` en pantalla).
  - Ajuste de tiempo de inactividad, búsqueda por nombre/área y simulador de escaneo USB.

### Bot de Telegram
- Gestión completa de préstamos desde Telegram
- Menú interactivo con botones inline
- Búsqueda de insumos y usuarios
- Registro de préstamos y devoluciones
- Vista de préstamos activos con alertas
- Resumen diario de métricas
- Sistema de autorización por ID de Telegram

## Stack Tecnológico

- **Frontend**: React 18 + Tailwind CSS + Recharts + `qrcode`
- **Backend**: Node.js + Express + Server-Sent Events (SSE)
- **Base de datos**: SQLite (better-sqlite3)
- **Bot**: node-telegram-bot-api
- **Escáner USB (opcional)**: Daemon Node.js (`scanner-daemon/`, modos Serial / `evdev` / `stdin`)
- **Containerización**: Docker + Docker Compose

---

## Instalación y Ejecución

### Opción 1: Docker (Recomendado)

```bash
# Clonar el repositorio
git clone <repo-url>
cd prestamos-soporte-isep-v2

# Configurar variables de entorno
cp .env.example .env
# Editar .env con tu token de Telegram (ver sección Bot de Telegram)

# Construir y ejecutar
docker compose up --build

# Acceder a la aplicación
# Panel admin:       http://localhost:3000
# Vista Tótem:       http://localhost:3000/totem
# Config. del Tótem: http://localhost:3000/totem-config
```

### Opción 2: Desarrollo Local

```bash
# Backend
cd backend
npm install
node seed.js  # Opcional: cargar datos de ejemplo
npm run dev

# Frontend (en otra terminal)
cd frontend
npm install
npm run dev

# Bot de Telegram (en otra terminal, opcional)
cd backend
npm run bot:dev

# Daemon de escáner USB (en otra terminal, opcional para puerto serie / evdev)
cd scanner-daemon
SCANNER_MODE=serial SCANNER_DEVICE=/dev/ttyACM0 node index.js
```

---

## Bot de Telegram

### Configuración

1. **Crear el bot en Telegram:**
   - Abrí Telegram y buscá **@BotFather**
   - Enviá `/newbot` y seguí las instrucciones
   - Copiá el **token** que te proporciona

2. **Obtener tu ID de Telegram:**
   - Buscá **@userinfobot** o **@getmyid_bot** en Telegram
   - Enviá cualquier mensaje
   - Copiá tu **ID numérico**

3. **Configurar variables de entorno:**

```bash
cp .env.example .env
```

Editá el archivo `.env`:

```env
# Token del bot (de @BotFather)
TELEGRAM_BOT_TOKEN=123456789:ABCdefGHIjklMNOpqrsTUVwxyz

# IDs autorizados (separados por coma, sin espacios)
TELEGRAM_ALLOWED_IDS=123456789,987654321

# Opcional: Canal para notificaciones
TELEGRAM_ALERT_CHANNEL_ID=-1001234567890
```

### Comandos Disponibles

| Comando | Descripción |
|---------|-------------|
| `/start` | Iniciar bot y mostrar menú |
| `/menu` | Mostrar menú principal |
| `/prestar` | Registrar nuevo préstamo |
| `/devolver` | Registrar devolución |
| `/activos` | Ver préstamos activos |
| `/resumen` | Resumen del día |
| `/buscar` | Buscar insumo o usuario |
| `/ayuda` | Mostrar ayuda |

### Flujo de Préstamo

```
1. /prestar o botón "Nuevo Préstamo"
2. Escribir nombre del insumo → Seleccionar de la lista
3. Escribir nombre del usuario → Seleccionar de la lista
4. Seleccionar responsable IT
5. Confirmar préstamo
```

### Flujo de Devolución

```
1. /devolver o botón "Devolución"
2. Seleccionar préstamo de la lista de activos
3. Agregar observaciones (opcional)
4. Confirmar devolución
```

### Ejecución del Bot

**Con Docker (junto con la app):**
```bash
docker compose up -d
```

**Solo el bot (desarrollo):**
```bash
cd backend
npm run bot:dev
```

---

## Tótem Táctil y Escáner QR/Barras USB

Interfaz fullscreen estilo cyberpunk/neón verde/pixel (`/totem`) optimizada para pantallas táctiles tipo cajero ATM (orientación vertical u horizontal), con escucha permanente del lector USB.

### Flujos de Uso en el Tótem

1. **Escaneo automático → Ficha técnica**: Al escanear un código QR o de barras (por lector USB HID, daemon USB o ingreso manual en pantalla), el tótem muestra automáticamente la ficha del equipo y su estado actual.
2. **Préstamo (si el equipo está `Disponible` y es `Entregable`)**:
   - Identificación mediante **teclado numérico táctil de DNI** o **búsqueda por nombre, apellido y área** (con teclado QWERTY táctil en pantalla).
   - Selección de responsable IT automática o manual según la configuración del tótem.
   - Observaciones rápidas táctiles (`Sin observaciones`, `Con mouse` o `Nota manual`) y confirmación.
3. **Devolución (si el equipo está `En préstamo`)**:
   - La ficha muestra persona asignada, DNI, área, fecha y hora de retiro, días transcurridos, responsable IT y observaciones.
   - Confirmación en 1-2 toques con chips rápidos de estado de recepción (`Devuelto en buen estado`, `Falta cargador / accesorio`, `Presenta daño o falla`, `Sin observaciones` o nota manual).

### Generación e Impresión de Etiquetas QR

- Desde **Inventario** (`/insumos`), cada equipo tiene un botón de **QR** para visualizar, descargar en PNG o imprimir su etiqueta.
- El botón **Imprimir QRs** permite generar e imprimir una planilla en lote con fondo blanco listo para etiquetado.
- El valor codificado y la resolución en `/api/totem/lookup` soportan de forma flexible:
  1. URL directa (`/totem/item/:code` o `?code=...`)
  2. Prefijo `ISEP-INV:<id>` o `ISEP:<id>`
  3. Etiqueta de activo (`lbl_activo`)
  4. Número de serie (`serie`)
  5. ID numérico de inventario (`id`)

### Configuración del Tótem (`/totem-config`)

- **Asignación automática de Responsable IT**: permite activar o desactivar la asignación automática (`Tótem Autoservicio` u otro usuario `soporte_it` configurable) para agilizar retiros o exigir selección manual del técnico en pantalla.
- **Tiempo de inactividad**: configurable entre 15 y 600 segundos para retornar automáticamente a la pantalla de espera.
- **Búsqueda por nombre/área**: habilita o deshabilita la pestaña de búsqueda alfabética junto al teclado numérico de DNI.
- **Simulador de Escaneo USB**: envía un evento `POST /api/totem/scan` para probar la apertura automática en `/totem` sin lector físico.

### Modos de Lectura USB y Modo Kiosko

- **Escucha Híbrida**: `/totem` escucha globalmente lecturas **USB HID** (emulación de teclado + Enter sin requerir foco en un input) y permanece conectado por **Server-Sent Events** (`GET /api/totem/events`) para recibir escaneos de `scanner-daemon/` o del simulador.
- **Daemon USB opcional**: revisá [scanner-daemon/README.md](scanner-daemon/README.md) para configurar lectores por puerto serie (`/dev/ttyACM0`), `evdev` (`/dev/input/by-id/...`), reglas `udev` y servicio `systemd`.
- **Arranque de Chromium en modo Kiosko**:
  ```bash
  chromium --kiosk --noerrdialogs --disable-infobars --overscroll-history-navigation=0 http://localhost:3000/totem
  ```

---

## Estructura del Proyecto

```
prestamos-soporte-isep-v2/
├── backend/
│   ├── app.js              # Punto de entrada API
│   ├── database.js         # Configuración SQLite
│   ├── seed.js             # Datos de ejemplo
│   ├── routes/
│   │   ├── usuarios.js     # API de usuarios
│   │   ├── insumos.js      # API de insumos
│   │   ├── prestamos.js    # API de préstamos
│   │   ├── tipologias.js   # API de tipologías
│   │   ├── totem.js        # API del tótem y hub SSE
│   │   └── dashboard.js    # API de métricas
│   ├── bot/
│   │   ├── index.js        # Punto de entrada bot
│   │   ├── config.js       # Configuración
│   │   ├── handlers/       # Manejadores de comandos
│   │   ├── keyboards/      # Teclados inline
│   │   ├── services/       # Cliente API
│   │   └── utils/          # Utilidades
│   └── utils/
│       └── helpers.js      # Funciones auxiliares
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── insumos/    # Formularios, QR individual y planilla QR
│   │   │   └── totem/      # Vistas táctiles y teclados del tótem
│   │   ├── hooks/          # useScannerListener (HID + SSE)
│   │   ├── pages/          # Páginas principales (incluye TotemPage y TotemConfigPage)
│   │   ├── services/       # Llamadas a API
│   │   ├── styles/         # totem.css (tema cyberpunk/neón/pixel)
│   │   └── utils/          # Funciones auxiliares, qrHelper y totemSound
│   └── ...
├── scanner-daemon/         # Daemon Node.js opcional (Serial / evdev / stdin)
│   ├── index.js
│   ├── totem-scanner.service
│   └── README.md
├── Dockerfile              # Imagen app principal
├── Dockerfile.bot          # Imagen bot Telegram
├── docker-compose.yml
├── .env.example            # Template de variables
└── README.md
```

---

## Base de Datos

### Tabla: usuarios

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | INTEGER | PK autoincremental |
| mail | TEXT | Email único |
| nombre | TEXT | Nombre |
| apellido | TEXT | Apellido |
| dni | TEXT | DNI único |
| area_equipo | TEXT | Área/departamento |
| rol | TEXT | 'usuario' o 'soporte_it' |
| activo | BOOLEAN | Soft delete |

### Tabla: insumos

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | INTEGER | PK autoincremental |
| tipologia | TEXT | Tipo (Notebook, Mouse, etc.) |
| nombre | TEXT | Nombre descriptivo |
| descripcion | TEXT | Características |
| numero_serie | TEXT | Número de serie único |
| estado | TEXT | Disponible/En préstamo/En mantenimiento/Dado de baja |
| observaciones | TEXT | Notas |

### Tabla: tipologias

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | INTEGER | PK autoincremental |
| nombre | TEXT | Nombre único |
| descripcion | TEXT | Descripción |
| activo | BOOLEAN | Si está disponible para usar |

### Tabla: prestamos

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | INTEGER | PK autoincremental |
| usuario_id | INTEGER | FK a usuarios |
| insumo_id | INTEGER | FK a insumos |
| usuario_it_id | INTEGER | FK a usuarios (soporte_it) |
| fecha_hora_prestamo | DATETIME | Fecha del préstamo |
| fecha_hora_devolucion_real | DATETIME | Fecha de devolución |
| estado | TEXT | Activo/Devuelto |
| observaciones_prestamo | TEXT | Notas del préstamo |
| observaciones_devolucion | TEXT | Notas de devolución |

### Tabla: totem_config

| Campo | Tipo | Descripción |
|-------|------|-------------|
| id | INTEGER | PK fija (`id = 1`) |
| auto_responsable_it | INTEGER | `1` asigna responsable IT automático; `0` exige selección manual |
| default_responsable_it_id | INTEGER | FK a `usuarios` (rol `soporte_it`) usado en modo automático |
| inactividad_segundos | INTEGER | Segundos antes de reiniciar el tótem a espera (default `60`) |
| permitir_busqueda_nombre | INTEGER | `1` habilita pestaña de búsqueda por nombre/área además del DNI |
| fecha_modificacion | DATETIME | Última modificación |

---

## Variables de Entorno

| Variable | Descripción | Ejemplo |
|----------|-------------|---------|
| `NODE_ENV` | Entorno de ejecución | `production` |
| `DB_PATH` | Ruta a la base de datos | `/app/data/prestamos.db` |
| `TELEGRAM_BOT_TOKEN` | Token del bot de Telegram | `123456:ABC...` |
| `TELEGRAM_ALLOWED_IDS` | IDs autorizados (coma) | `123,456,789` |
| `TELEGRAM_ALERT_CHANNEL_ID` | Canal para alertas | `-1001234567890` |
| `API_BASE_URL` | URL de la API (para bot) | `http://app:3000/api` |
| `DIAS_CRITICOS` | Días para alerta crítica | `3` |
| `TOTEM_SCANNER_SECRET` | Token opcional (`X-Totem-Token`) para autenticar `POST /api/totem/scan` | `mi-secreto-totem` |
| `API_URL` | URL base de la API para `scanner-daemon` | `http://localhost:3000/api` |
| `SCANNER_MODE` | Modo del daemon USB (`serial`, `evdev` o `stdin`) | `serial` |
| `SCANNER_DEVICE` | Ruta del dispositivo USB en Linux | `/dev/ttyACM0` |
| `DEBOUNCE_MS` | Ventana anti-duplicado de escaneos en milisegundos | `1500` |

---

## Formato CSV para Importación

### Usuarios
```csv
mail,nombre,apellido,dni,area,rol
juan.perez@isep.edu.ar,Juan,Pérez,12345678,Administración,usuario
carlos.it@isep.edu.ar,Carlos,García,23456789,Soporte IT,soporte_it
```
*(También se acepta `area_equipo` como alias de `area`; si el área no existe se crea automáticamente).*

### Recursos / Inventario
```csv
categoria,tipo,condicion,fabricante,modelo,serie,lbl_activo,ubicacion,notas
Notebook,Activo,Entregable,Lenovo,ThinkPad T14,LNV-001,ACT-NB-001,Depósito Central,Intel i5 8GB RAM
Mouse,Accesorio,Entregable,Logitech,M185,,ACT-MS-001,Depósito Central,Inalámbrico
```
*(Solo `categoria` es obligatoria; `condicion` por defecto es `Entregable`. También se aceptan los alias heredados `tipologia`, `nombre`, `numero_serie`, `descripcion` y `observaciones`).*

---

## Sistema de Roles

- **usuario**: Puede recibir préstamos de equipos
- **soporte_it**: Puede gestionar préstamos (aparece como responsable IT en el selector)

Un usuario con rol `soporte_it` también puede recibir préstamos.

---

## Sistema de Alertas

Los préstamos activos muestran alertas visuales según los días transcurridos:

| Días | Color | Alerta |
|------|-------|--------|
| 0 | Verde | Activo hoy |
| 1 | Amarillo | Advertencia |
| 2-3 | Naranja | Alerta |
| 4+ | Rojo | Crítico |

---

## API Endpoints

### Usuarios
- `GET /api/usuarios` - Listar (con filtros y paginación)
- `POST /api/usuarios` - Crear
- `PUT /api/usuarios/:id` - Actualizar
- `DELETE /api/usuarios/:id` - Desactivar (soft delete)
- `PUT /api/usuarios/:id/restaurar` - Restaurar usuario
- `GET /api/usuarios/soporte-it` - Listar solo soporte IT
- `GET /api/usuarios/areas` - Listar áreas únicas
- `POST /api/usuarios/import` - Importar CSV
- `GET /api/usuarios/export` - Exportar CSV

### Insumos
- `GET /api/insumos` - Listar (con filtros y paginación)
- `POST /api/insumos` - Crear
- `PUT /api/insumos/:id` - Actualizar
- `DELETE /api/insumos/:id` - Eliminar
- `GET /api/insumos/disponibles` - Listar disponibles
- `GET /api/insumos/:id/historial` - Historial de préstamos
- `GET /api/insumos/:id/prestamo-activo` - Préstamo activo actual
- `GET /api/insumos/tipologias` - Listar tipologías
- `GET /api/insumos/estados` - Listar estados
- `POST /api/insumos/import` - Importar CSV
- `GET /api/insumos/export` - Exportar CSV

### Tipologías
- `GET /api/tipologias` - Listar (con conteo de insumos)
- `GET /api/tipologias/nombres` - Solo nombres (para selects)
- `GET /api/tipologias/:id` - Obtener una
- `POST /api/tipologias` - Crear
- `PUT /api/tipologias/:id` - Actualizar
- `PUT /api/tipologias/:id/toggle` - Activar/Desactivar
- `DELETE /api/tipologias/:id` - Eliminar (si no tiene insumos)

### Préstamos
- `GET /api/prestamos` - Listar (con filtros y paginación)
- `POST /api/prestamos` - Crear préstamo
- `PUT /api/prestamos/:id` - Actualizar (solo activos)
- `PUT /api/prestamos/:id/devolver` - Registrar devolución
- `GET /api/prestamos/export` - Exportar CSV

### Dashboard
- `GET /api/dashboard/metricas` - Métricas principales
- `GET /api/dashboard/graficos` - Datos para gráficos
- `GET /api/dashboard/prestamos-criticos` - Préstamos críticos (4+ días)
- `GET /api/dashboard/prestamos-antiguos` - Top préstamos más antiguos

### Tótem Táctil y Escáner
- `GET /api/totem/events` - Stream SSE para lecturas en tiempo real
- `POST /api/totem/scan` - Emitir lectura de escáner USB/simulador
- `GET /api/totem/lookup?code=...` - Buscar equipo por código/serie/etiqueta/ID
- `GET /api/totem/usuarios/dni/:dni` - Buscar usuario activo por DNI
- `GET /api/totem/usuarios/buscar` - Buscar usuarios por nombre, apellido, DNI o área
- `GET /api/totem/areas` - Listar áreas activas
- `GET /api/totem/soporte-it` - Listar responsables IT activos
- `POST /api/totem/prestar` - Registrar préstamo desde tótem
- `PUT /api/totem/devolver/:prestamoId` - Registrar devolución desde tótem
- `GET /api/totem/config` - Obtener configuración del tótem
- `PUT /api/totem/config` - Actualizar configuración del tótem

---

## Docker

### Servicios

| Servicio | Puerto | Descripción |
|----------|--------|-------------|
| `app` | 3000 | Aplicación web (frontend + API) |
| `telegram-bot` | - | Bot de Telegram |

### Comandos Útiles

```bash
# Iniciar todo
docker compose up -d

# Ver logs
docker compose logs -f

# Ver logs del bot
docker compose logs -f telegram-bot

# Reconstruir
docker compose up --build -d

# Detener
docker compose down

# Limpiar todo (incluye volúmenes)
docker compose down -v
```

---

## Licencia

MIT License - ISEP Córdoba, Argentina 2026
