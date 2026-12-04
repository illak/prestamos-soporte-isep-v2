const express = require('express');
const router = express.Router();
const { body, param, query, validationResult } = require('express-validator');
const { getDb, ensureTotemConfig } = require('../database');
const { getDiasTranscurridos, getEstadoVisual, formatearFechaArg } = require('../utils/helpers');

// Clientes SSE conectados (pantallas del tótem)
const sseClients = new Set();

function broadcastScanEvent(payload) {
  const data = `event: scan\ndata: ${JSON.stringify(payload)}\n\n`;
  let delivered = 0;
  for (const client of sseClients) {
    try {
      client.write(data);
      delivered += 1;
    } catch {
      sseClients.delete(client);
    }
  }
  return delivered;
}

function getEstadoId(db, desc) {
  const e = db.prepare('SELECT id FROM estados WHERE desc = ?').get(desc);
  return e ? e.id : null;
}

const ITEM_SELECT = `
  SELECT
    inv.*,
    cat.desc as categoria_desc,
    t.desc as tipo_desc,
    e.desc as estado_desc,
    ub.desc as ubicacion_desc,
    ub.piso as ubicacion_piso,
    u.nombre as asignado_nombre,
    u.apellido as asignado_apellido,
    u.dni as asignado_dni,
    uar.desc as asignado_area
  FROM inventario inv
  LEFT JOIN categorias cat ON inv.id_categoria = cat.id
  LEFT JOIN tipos t ON inv.id_tipo = t.id
  LEFT JOIN estados e ON inv.id_estado = e.id
  LEFT JOIN ubicaciones ub ON inv.id_ubicacion = ub.id
  LEFT JOIN usuarios u ON inv.id_asignado = u.id
  LEFT JOIN areas uar ON u.id_area = uar.id
`;

function normalizeScannedCode(raw) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\r\n\t]+/g, '').trim();
}

/**
 * Normaliza errores comunes de layout ES/EN en lectores USB HID
 * (por ejemplo '-' mapeado como "'" y ':' mapeado como 'Ñ'/'ñ')
 */
function normalizeHidLayoutArtifacts(code) {
  return code
    .replace(/['´]/g, '-')
    .replace(/[>Ññ]/g, ':')
    .replace(/¡/g, '=')
    .replace(/\?/g, '_');
}

/**
 * Normaliza URLs HTTP/HTTPS deformadas por lectores HID con distinto layout de teclado
 * (ej. "http>&&host>3000&autoservicio&item&14" o "httpÑ--hostÑ3000-autoservicio-item-14")
 */
function normalizeHidUrlArtifacts(code) {
  if (/^https?[>:Ññ]&&/i.test(code)) {
    return code
      .replace(/[>Ññ]/g, ':')
      .replace(/&/g, '/')
      .replace(/['´]/g, '-');
  }
  if (/^https?[>:Ññ]--/i.test(code)) {
    return code
      .replace(/[>Ññ]/g, ':')
      .replace(/-/g, '/')
      .replace(/['´]/g, '-');
  }
  return code;
}

function extractLookupCandidates(rawCode) {
  const cleaned = normalizeScannedCode(rawCode);
  if (!cleaned) return { cleaned: '', exactCandidates: [], numericId: null };

  const variants = new Set([
    cleaned,
    normalizeHidLayoutArtifacts(cleaned),
    normalizeHidUrlArtifacts(cleaned)
  ]);
  let numericId = null;

  for (const variant of variants) {
    // 1. URL directa (ej. https://.../totem/item/42, .../autoservicio/item/14 o ?code=LNV-T14-001)
    if (
      /^https?:\/\//i.test(variant) ||
      variant.startsWith('/totem') ||
      variant.startsWith('/autoservicio') ||
      variant.startsWith('/item/')
    ) {
      try {
        const parsed = new URL(variant.startsWith('/') ? `http://localhost${variant}` : variant);
        for (const paramName of ['code', 'id', 'item']) {
          const qVal = parsed.searchParams.get(paramName);
          if (qVal) {
            const trimmedVal = qVal.trim();
            variants.add(trimmedVal);
            if (/^\d+$/.test(trimmedVal) && numericId === null) {
              numericId = parseInt(trimmedVal, 10);
            }
          }
        }
        const pathMatch = parsed.pathname.match(
          /\/(?:(?:totem|autoservicio|inventario|insumos|equipo|recurso)\/)?item\/([^/?#]+)/i
        );
        if (pathMatch && pathMatch[1]) {
          const decoded = decodeURIComponent(pathMatch[1]).trim();
          variants.add(decoded);
          if (/^\d+$/.test(decoded)) {
            numericId = parseInt(decoded, 10);
          }
        }
      } catch {
        // Ignorar si no es URL válida
      }
    }

    // 2. Código prefijado ISEP-INV:<id> o ISEP:<id>
    const prefixMatch = variant.match(/^ISEP(?:-INV)?[:\-](\d+)$/i);
    if (prefixMatch) {
      numericId = parseInt(prefixMatch[1], 10);
    }

    // 3. Entero positivo directo
    if (/^\d+$/.test(variant) && numericId === null) {
      const parsedId = parseInt(variant, 10);
      if (parsedId > 0) numericId = parsedId;
    }
  }

  return {
    cleaned,
    exactCandidates: Array.from(variants).filter(Boolean),
    numericId
  };
}

function lookupItemByCode(db, rawCode) {
  const { cleaned, exactCandidates, numericId } = extractLookupCandidates(rawCode);
  if (!cleaned) return null;

  let item = null;

  // Buscar por lbl_activo exacto (case-insensitive)
  for (const candidate of exactCandidates) {
    item = db.prepare(`${ITEM_SELECT} WHERE LOWER(TRIM(inv.lbl_activo)) = LOWER(?) LIMIT 1`).get(candidate);
    if (item) break;
  }

  // Buscar por serie exacta (case-insensitive)
  if (!item) {
    for (const candidate of exactCandidates) {
      item = db.prepare(`${ITEM_SELECT} WHERE LOWER(TRIM(inv.serie)) = LOWER(?) LIMIT 1`).get(candidate);
      if (item) break;
    }
  }

  // Buscar por ID numérico (directo, prefijo ISEP-INV:<id> o URL)
  if (!item && numericId) {
    item = db.prepare(`${ITEM_SELECT} WHERE inv.id = ? LIMIT 1`).get(numericId);
  }

  if (!item) return null;

  const qrValue = (item.lbl_activo && item.lbl_activo.trim())
    || (item.serie && item.serie.trim())
    || `ISEP-INV:${item.id}`;

  const prestamoRow = db.prepare(`
    SELECT
      p.*,
      u.nombre as usuario_nombre,
      u.apellido as usuario_apellido,
      u.dni as usuario_dni,
      u.mail as usuario_mail,
      ar.desc as usuario_area,
      it.nombre as it_nombre,
      it.apellido as it_apellido
    FROM prestamos p
    JOIN usuarios u ON p.usuario_id = u.id
    LEFT JOIN areas ar ON u.id_area = ar.id
    JOIN usuarios it ON p.usuario_it_id = it.id
    WHERE p.inventario_id = ? AND p.estado = 'Activo'
    ORDER BY p.fecha_hora_prestamo DESC
    LIMIT 1
  `).get(item.id);

  let prestamo_activo = null;
  if (prestamoRow) {
    const dias = getDiasTranscurridos(prestamoRow.fecha_hora_prestamo);
    prestamo_activo = {
      ...prestamoRow,
      usuario_nombre_completo: `${prestamoRow.usuario_nombre} ${prestamoRow.usuario_apellido}`,
      it_nombre_completo: `${prestamoRow.it_nombre} ${prestamoRow.it_apellido}`,
      fecha_hora_prestamo_arg: formatearFechaArg(prestamoRow.fecha_hora_prestamo),
      dias_transcurridos: dias,
      estado_visual: getEstadoVisual(dias)
    };
  }

  let accion_disponible = 'no_disponible';
  if (prestamo_activo) {
    accion_disponible = 'devolver';
  } else if (item.condicion === 'Entregable' && item.estado_desc === 'Disponible') {
    accion_disponible = 'prestar';
  } else if (item.condicion === 'Asignable' && item.estado_desc === 'Asignado') {
    accion_disponible = 'asignado_permanente';
  }

  return {
    item: {
      ...item,
      qr_value: qrValue
    },
    prestamo_activo,
    accion_disponible
  };
}

function getTotemConfigData(db) {
  ensureTotemConfig(db);
  const config = db.prepare(`
    SELECT
      tc.*,
      u.nombre as default_it_nombre,
      u.apellido as default_it_apellido,
      u.mail as default_it_mail
    FROM totem_config tc
    LEFT JOIN usuarios u ON tc.default_responsable_it_id = u.id
    WHERE tc.id = 1
  `).get();

  const soporteIt = db.prepare(`
    SELECT id, nombre, apellido, mail, dni
    FROM usuarios
    WHERE rol = 'soporte_it' AND activo = 1
    ORDER BY CASE WHEN mail = 'totem@isep.edu.ar' THEN 0 ELSE 1 END, apellido, nombre
  `).all();

  return {
    config: {
      auto_responsable_it: Boolean(config.auto_responsable_it),
      default_responsable_it_id: config.default_responsable_it_id,
      default_responsable_it_nombre: config.default_it_nombre
        ? `${config.default_it_nombre} ${config.default_it_apellido}`
        : null,
      inactividad_segundos: config.inactividad_segundos,
      permitir_busqueda_nombre: Boolean(config.permitir_busqueda_nombre),
      fecha_modificacion: config.fecha_modificacion
    },
    soporte_it: soporteIt,
    sse_clients: sseClients.size
  };
}

// GET /api/totem/events - Stream SSE en tiempo real para escaneos USB daemon
router.get('/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  sseClients.add(res);
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, clients: sseClients.size, ts: new Date().toISOString() })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
      sseClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(res);
  });
});

// POST /api/totem/scan - Recibe código desde daemon USB o simulador y lo retransmite por SSE
router.post('/scan', [
  body('code').isString().trim().notEmpty().withMessage('Código requerido'),
  body('source').optional().isString().trim()
], (req, res) => {
  const secret = process.env.TOTEM_SCANNER_SECRET;
  if (secret) {
    const provided = req.get('X-Totem-Token');
    if (provided !== secret) {
      return res.status(401).json({ success: false, error: 'Token de escáner inválido' });
    }
  }

  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const code = normalizeScannedCode(req.body.code);
  const source = req.body.source || 'usb-daemon';
  const db = getDb();
  const lookup = lookupItemByCode(db, code);

  const broadcastedTo = broadcastScanEvent({
    code,
    source,
    ts: new Date().toISOString()
  });

  res.json({
    success: true,
    broadcastedTo,
    code,
    lookup
  });
});

// GET /api/totem/lookup?code=...
router.get('/lookup', [
  query('code').isString().trim().notEmpty().withMessage('Debe indicar un código')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: 'Debe ingresar o escanear un código válido' });
  }

  const db = getDb();
  const code = normalizeScannedCode(req.query.code);
  const result = lookupItemByCode(db, code);

  if (!result) {
    return res.status(404).json({
      success: false,
      error: `No se encontró ningún equipo con el código "${code}"`
    });
  }

  res.json({ success: true, data: result });
});

// GET /api/totem/usuarios/dni/:dni
router.get('/usuarios/dni/:dni', [
  param('dni').trim().matches(/^\d+$/).withMessage('DNI inválido')
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, error: 'El DNI debe contener solo números' });
  }

  const db = getDb();
  const usuario = db.prepare(`
    SELECT
      u.id, u.nombre, u.apellido, u.dni, u.mail, u.rol, u.id_area,
      a.desc as area_desc,
      (SELECT COUNT(*) FROM prestamos p WHERE p.usuario_id = u.id AND p.estado = 'Activo') as prestamos_activos_count
    FROM usuarios u
    LEFT JOIN areas a ON u.id_area = a.id
    WHERE u.dni = ? AND u.activo = 1
    LIMIT 1
  `).get(req.params.dni.trim());

  if (!usuario) {
    return res.status(404).json({
      success: false,
      error: `No se encontró un usuario activo con DNI ${req.params.dni}`
    });
  }

  res.json({
    success: true,
    data: {
      ...usuario,
      nombre_completo: `${usuario.nombre} ${usuario.apellido}`
    }
  });
});

function normalizeSearchText(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

// GET /api/totem/usuarios/buscar?q=...&id_area=...
router.get('/usuarios/buscar', [
  query('q').optional().trim(),
  query('id_area').optional().isInt({ min: 1 })
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const db = getDb();
  const qNorm = normalizeSearchText(req.query.q || '');
  const idArea = req.query.id_area ? parseInt(req.query.id_area, 10) : null;

  let whereClause = 'u.activo = 1';
  const params = [];

  if (idArea) {
    whereClause += ' AND u.id_area = ?';
    params.push(idArea);
  }

  const rows = db.prepare(`
    SELECT
      u.id, u.nombre, u.apellido, u.dni, u.mail, u.rol, u.id_area,
      a.desc as area_desc,
      (SELECT COUNT(*) FROM prestamos p WHERE p.usuario_id = u.id AND p.estado = 'Activo') as prestamos_activos_count
    FROM usuarios u
    LEFT JOIN areas a ON u.id_area = a.id
    WHERE ${whereClause}
    ORDER BY u.apellido ASC, u.nombre ASC
  `).all(...params);

  const filtered = qNorm
    ? rows.filter((u) => {
        const haystack = normalizeSearchText(
          `${u.nombre} ${u.apellido} ${u.apellido} ${u.nombre} ${u.dni} ${u.area_desc || ''}`
        );
        return haystack.includes(qNorm);
      })
    : rows;

  const usuarios = filtered.slice(0, 30).map(u => ({
    ...u,
    nombre_completo: `${u.nombre} ${u.apellido}`
  }));

  res.json({ success: true, data: usuarios });
});

// GET /api/totem/areas
router.get('/areas', (req, res) => {
  const db = getDb();
  const areas = db.prepare('SELECT id, desc FROM areas WHERE activo = 1 ORDER BY desc ASC').all();
  res.json({ success: true, data: areas });
});

// GET /api/totem/soporte-it
router.get('/soporte-it', (req, res) => {
  const db = getDb();
  const usuarios = db.prepare(`
    SELECT id, nombre, apellido, mail, dni
    FROM usuarios
    WHERE rol = 'soporte_it' AND activo = 1
    ORDER BY CASE WHEN mail = 'totem@isep.edu.ar' THEN 1 ELSE 0 END, apellido ASC, nombre ASC
  `).all();
  res.json({ success: true, data: usuarios });
});

// POST /api/totem/prestar
router.post('/prestar', [
  body('inventario_id').isInt({ min: 1 }).withMessage('Equipo requerido'),
  body('usuario_id').isInt({ min: 1 }).withMessage('Usuario solicitante requerido'),
  body('usuario_it_id').optional({ nullable: true }).isInt({ min: 1 }),
  body('observaciones_prestamo').optional({ nullable: true }).isString().trim()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const db = getDb();
  ensureTotemConfig(db);

  const { inventario_id, usuario_id, usuario_it_id, observaciones_prestamo } = req.body;
  const config = db.prepare('SELECT * FROM totem_config WHERE id = 1').get();

  let resolvedItId = usuario_it_id ? parseInt(usuario_it_id, 10) : null;
  if (config && config.auto_responsable_it === 1) {
    if (!resolvedItId) {
      resolvedItId = config.default_responsable_it_id;
    }
    if (!resolvedItId) {
      const fallbackIt = db.prepare("SELECT id FROM usuarios WHERE mail = 'totem@isep.edu.ar' AND activo = 1").get()
        || db.prepare("SELECT id FROM usuarios WHERE rol = 'soporte_it' AND activo = 1 ORDER BY id ASC LIMIT 1").get();
      resolvedItId = fallbackIt ? fallbackIt.id : null;
    }
  } else if (!resolvedItId) {
    return res.status(400).json({
      success: false,
      error: 'Debe seleccionar un responsable de Soporte IT para registrar el préstamo'
    });
  }

  if (!resolvedItId) {
    return res.status(400).json({
      success: false,
      error: 'No hay un responsable de Soporte IT válido configurado'
    });
  }

  const usuario = db.prepare('SELECT * FROM usuarios WHERE id = ? AND activo = 1').get(usuario_id);
  if (!usuario) {
    return res.status(400).json({ success: false, error: 'Usuario solicitante no encontrado o inactivo' });
  }

  const usuarioIt = db.prepare("SELECT * FROM usuarios WHERE id = ? AND activo = 1 AND rol = 'soporte_it'").get(resolvedItId);
  if (!usuarioIt) {
    return res.status(400).json({ success: false, error: 'Responsable IT no encontrado, inactivo o sin permisos' });
  }

  const item = db.prepare(`
    SELECT inv.*, e.desc as estado_desc
    FROM inventario inv
    JOIN estados e ON inv.id_estado = e.id
    WHERE inv.id = ?
  `).get(inventario_id);

  if (!item) {
    return res.status(400).json({ success: false, error: 'Equipo no encontrado' });
  }
  if (item.condicion !== 'Entregable') {
    return res.status(400).json({ success: false, error: 'Solo se pueden prestar equipos con condición "Entregable"' });
  }
  if (item.estado_desc !== 'Disponible') {
    return res.status(400).json({ success: false, error: `El equipo no está disponible (estado actual: ${item.estado_desc})` });
  }

  const prestamoActivoExistente = db.prepare("SELECT id FROM prestamos WHERE inventario_id = ? AND estado = 'Activo'").get(inventario_id);
  if (prestamoActivoExistente) {
    return res.status(400).json({ success: false, error: 'El equipo ya posee un préstamo activo' });
  }

  const estadoAsigId = getEstadoId(db, 'Asignado');
  const fechaPrestamo = new Date().toISOString();

  const insertPrestamo = db.prepare(`
    INSERT INTO prestamos (usuario_id, inventario_id, usuario_it_id, fecha_hora_prestamo, estado, observaciones_prestamo)
    VALUES (?, ?, ?, ?, 'Activo', ?)
  `);
  const updateInventario = db.prepare('UPDATE inventario SET id_estado = ?, fecha_modificacion = CURRENT_TIMESTAMP WHERE id = ?');

  const tx = db.transaction(() => {
    const result = insertPrestamo.run(usuario_id, inventario_id, resolvedItId, fechaPrestamo, observaciones_prestamo || null);
    updateInventario.run(estadoAsigId, inventario_id);
    return result.lastInsertRowid;
  });

  try {
    const prestamoId = tx();
    const created = db.prepare(`
      SELECT
        p.*,
        u.nombre as usuario_nombre, u.apellido as usuario_apellido, u.dni as usuario_dni,
        ar.desc as usuario_area,
        cat.desc as inventario_categoria,
        inv.fabricante as inventario_fabricante, inv.modelo as inventario_modelo, inv.serie as inventario_serie,
        it.nombre as it_nombre, it.apellido as it_apellido
      FROM prestamos p
      JOIN usuarios u ON p.usuario_id = u.id
      LEFT JOIN areas ar ON u.id_area = ar.id
      JOIN inventario inv ON p.inventario_id = inv.id
      LEFT JOIN categorias cat ON inv.id_categoria = cat.id
      JOIN usuarios it ON p.usuario_it_id = it.id
      WHERE p.id = ?
    `).get(prestamoId);

    res.status(201).json({
      success: true,
      data: {
        ...created,
        usuario_nombre_completo: `${created.usuario_nombre} ${created.usuario_apellido}`,
        it_nombre_completo: `${created.it_nombre} ${created.it_apellido}`,
        fecha_hora_prestamo_arg: formatearFechaArg(created.fecha_hora_prestamo),
        dias_transcurridos: 0,
        estado_visual: getEstadoVisual(0)
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Error al registrar préstamo: ' + err.message });
  }
});

// PUT /api/totem/devolver/:prestamoId
router.put('/devolver/:prestamoId', [
  param('prestamoId').isInt({ min: 1 }),
  body('observaciones_devolucion').optional({ nullable: true }).isString().trim()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const db = getDb();
  const prestamoId = parseInt(req.params.prestamoId, 10);
  const { observaciones_devolucion } = req.body;

  const prestamo = db.prepare('SELECT * FROM prestamos WHERE id = ?').get(prestamoId);
  if (!prestamo) {
    return res.status(404).json({ success: false, error: 'Préstamo no encontrado' });
  }
  if (prestamo.estado !== 'Activo') {
    return res.status(400).json({ success: false, error: 'El préstamo ya fue devuelto' });
  }

  const estadoDispId = getEstadoId(db, 'Disponible');
  const fechaDevolucion = new Date().toISOString();

  const updatePrestamo = db.prepare(`
    UPDATE prestamos
    SET estado = 'Devuelto',
        fecha_hora_devolucion_real = ?,
        observaciones_devolucion = ?,
        fecha_modificacion = CURRENT_TIMESTAMP
    WHERE id = ?
  `);
  const updateInventario = db.prepare('UPDATE inventario SET id_estado = ?, fecha_modificacion = CURRENT_TIMESTAMP WHERE id = ?');

  const tx = db.transaction(() => {
    updatePrestamo.run(fechaDevolucion, observaciones_devolucion || null, prestamoId);
    updateInventario.run(estadoDispId, prestamo.inventario_id);
  });

  try {
    tx();
    const devuelto = db.prepare(`
      SELECT
        p.*,
        u.nombre as usuario_nombre, u.apellido as usuario_apellido, u.dni as usuario_dni,
        ar.desc as usuario_area,
        cat.desc as inventario_categoria,
        inv.fabricante as inventario_fabricante, inv.modelo as inventario_modelo, inv.serie as inventario_serie,
        it.nombre as it_nombre, it.apellido as it_apellido
      FROM prestamos p
      JOIN usuarios u ON p.usuario_id = u.id
      LEFT JOIN areas ar ON u.id_area = ar.id
      JOIN inventario inv ON p.inventario_id = inv.id
      LEFT JOIN categorias cat ON inv.id_categoria = cat.id
      JOIN usuarios it ON p.usuario_it_id = it.id
      WHERE p.id = ?
    `).get(prestamoId);

    const inicio = new Date(devuelto.fecha_hora_prestamo);
    const fin = new Date(devuelto.fecha_hora_devolucion_real);
    const duracionDias = Math.max(1, Math.ceil((fin - inicio) / (1000 * 60 * 60 * 24)));

    res.json({
      success: true,
      data: {
        ...devuelto,
        usuario_nombre_completo: `${devuelto.usuario_nombre} ${devuelto.usuario_apellido}`,
        it_nombre_completo: `${devuelto.it_nombre} ${devuelto.it_apellido}`,
        fecha_hora_prestamo_arg: formatearFechaArg(devuelto.fecha_hora_prestamo),
        fecha_hora_devolucion_arg: formatearFechaArg(devuelto.fecha_hora_devolucion_real),
        duracion_dias: duracionDias
      },
      message: `Devolución registrada correctamente (${duracionDias} día/s)`
    });
  } catch (err) {
    res.status(500).json({ success: false, error: 'Error al registrar devolución: ' + err.message });
  }
});

// GET /api/totem/config
router.get('/config', (req, res) => {
  const db = getDb();
  const payload = getTotemConfigData(db);
  res.json({ success: true, data: payload });
});

// PUT /api/totem/config
router.put('/config', [
  body('auto_responsable_it').isBoolean().withMessage('auto_responsable_it debe ser booleano'),
  body('default_responsable_it_id').optional({ nullable: true }).isInt({ min: 1 }),
  body('inactividad_segundos').optional().isInt({ min: 15, max: 600 }).withMessage('Inactividad entre 15 y 600 segundos'),
  body('permitir_busqueda_nombre').optional().isBoolean()
], (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  const db = getDb();
  ensureTotemConfig(db);

  const current = db.prepare('SELECT * FROM totem_config WHERE id = 1').get();
  const autoIt = req.body.auto_responsable_it ? 1 : 0;
  let defaultItId = req.body.default_responsable_it_id !== undefined
    ? req.body.default_responsable_it_id
    : current.default_responsable_it_id;

  if (defaultItId) {
    const itUser = db.prepare("SELECT id FROM usuarios WHERE id = ? AND rol = 'soporte_it' AND activo = 1").get(defaultItId);
    if (!itUser) {
      return res.status(400).json({ success: false, error: 'El responsable IT por defecto no es válido o está inactivo' });
    }
  } else if (autoIt === 1) {
    return res.status(400).json({ success: false, error: 'Debe seleccionar un responsable IT por defecto si el modo automático está activo' });
  }

  const inactividad = req.body.inactividad_segundos !== undefined
    ? parseInt(req.body.inactividad_segundos, 10)
    : current.inactividad_segundos;
  const permitirNombre = req.body.permitir_busqueda_nombre !== undefined
    ? (req.body.permitir_busqueda_nombre ? 1 : 0)
    : current.permitir_busqueda_nombre;

  db.prepare(`
    UPDATE totem_config
    SET auto_responsable_it = ?,
        default_responsable_it_id = ?,
        inactividad_segundos = ?,
        permitir_busqueda_nombre = ?,
        fecha_modificacion = CURRENT_TIMESTAMP
    WHERE id = 1
  `).run(autoIt, defaultItId || null, inactividad, permitirNombre);

  res.json({ success: true, data: getTotemConfigData(db) });
});

module.exports = router;
