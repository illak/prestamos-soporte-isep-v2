#!/usr/bin/env node
/**
 * Daemon de escucha USB para el Tótem ISEP.
 * Modos soportados:
 *   - serial : Lee líneas desde /dev/ttyACM0 o /dev/ttyUSB0 (escáner en modo USB-COM / CDC)
 *   - evdev  : Lee eventos directos desde /dev/input/by-id/...-event-kbd (sin foco en navegador)
 *   - stdin  : Lee códigos por entrada estándar (útil para pruebas)
 */

const fs = require('fs');
const readline = require('readline');

const API_URL = (process.env.API_URL || 'http://localhost:3000/api').replace(/\/+$/, '');
const SCANNER_MODE = (process.env.SCANNER_MODE || 'serial').toLowerCase();
const SCANNER_DEVICE = process.env.SCANNER_DEVICE || (SCANNER_MODE === 'evdev' ? '/dev/input/event0' : '/dev/ttyACM0');
const SCANNER_KEYMAP = (process.env.SCANNER_KEYMAP || 'us').toLowerCase();
const TOTEM_SCANNER_SECRET = process.env.TOTEM_SCANNER_SECRET || '';
const DEBOUNCE_MS = parseInt(process.env.DEBOUNCE_MS || '1500', 10);
const RECONNECT_MS = parseInt(process.env.RECONNECT_MS || '3000', 10);

let lastCode = '';
let lastScanAt = 0;

async function emitScan(rawCode, source) {
  const code = String(rawCode || '').replace(/[\r\n\t]+/g, '').trim();
  if (!code) return;

  const now = Date.now();
  if (code === lastCode && now - lastScanAt < DEBOUNCE_MS) {
    return;
  }
  lastCode = code;
  lastScanAt = now;

  const headers = { 'Content-Type': 'application/json' };
  if (TOTEM_SCANNER_SECRET) {
    headers['X-Totem-Token'] = TOTEM_SCANNER_SECRET;
  }

  try {
    const response = await fetch(`${API_URL}/totem/scan`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ code, source })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      console.error(`[scanner-daemon] Error HTTP ${response.status}:`, data.error || data);
      return;
    }
    const found = data.lookup ? 'ENCONTRADO' : 'NO ENCONTRADO';
    console.log(`[scanner-daemon] Código "${code}" (${found}) -> pantallas notificadas: ${data.broadcastedTo ?? 0}`);
  } catch (err) {
    console.error(`[scanner-daemon] No se pudo enviar "${code}" a ${API_URL}/totem/scan:`, err.message);
  }
}

function startSerialMode() {
  let buffer = '';
  let stream = null;
  let reconnectTimer = null;

  const scheduleReconnect = () => {
    if (reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, RECONNECT_MS);
  };

  const connect = () => {
    if (!fs.existsSync(SCANNER_DEVICE)) {
      console.warn(`[scanner-daemon] Esperando dispositivo serial ${SCANNER_DEVICE}...`);
      scheduleReconnect();
      return;
    }

    console.log(`[scanner-daemon] Escuchando puerto serial ${SCANNER_DEVICE}`);
    stream = fs.createReadStream(SCANNER_DEVICE, { encoding: 'utf8' });

    stream.on('data', (chunk) => {
      buffer += chunk;
      const lines = buffer.split(/[\r\n]+/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (line.trim()) {
          emitScan(line, 'usb-serial');
        }
      }
    });

    stream.on('error', (err) => {
      console.error(`[scanner-daemon] Error en serial (${SCANNER_DEVICE}):`, err.message);
      stream.destroy();
      scheduleReconnect();
    });

    stream.on('close', () => {
      console.warn(`[scanner-daemon] Dispositivo serial cerrado (${SCANNER_DEVICE}), reintentando...`);
      scheduleReconnect();
    });
  };

  connect();
}

// Mapa de keycodes Linux evdev (US/QWERTY)
const EVDEV_KEYMAP_US = {
  2: ['1', '!'], 3: ['2', '@'], 4: ['3', '#'], 5: ['4', '$'], 6: ['5', '%'],
  7: ['6', '^'], 8: ['7', '&'], 9: ['8', '*'], 10: ['9', '('], 11: ['0', ')'],
  12: ['-', '_'], 13: ['=', '+'],
  16: ['q', 'Q'], 17: ['w', 'W'], 18: ['e', 'E'], 19: ['r', 'R'], 20: ['t', 'T'],
  21: ['y', 'Y'], 22: ['u', 'U'], 23: ['i', 'I'], 24: ['o', 'O'], 25: ['p', 'P'],
  26: ['[', '{'], 27: [']', '}'],
  30: ['a', 'A'], 31: ['s', 'S'], 32: ['d', 'D'], 33: ['f', 'F'], 34: ['g', 'G'],
  35: ['h', 'H'], 36: ['j', 'J'], 37: ['k', 'K'], 38: ['l', 'L'], 39: [';', ':'],
  40: ["'", '"'], 41: ['`', '~'], 43: ['\\', '|'],
  44: ['z', 'Z'], 45: ['x', 'X'], 46: ['c', 'C'], 47: ['v', 'V'], 48: ['b', 'B'],
  49: ['n', 'N'], 50: ['m', 'M'], 51: [',', '<'], 52: ['.', '>'], 53: ['/', '?'],
  57: [' ', ' '],
  // Keypad numérico
  71: ['7', '7'], 72: ['8', '8'], 73: ['9', '9'], 74: ['-', '-'],
  75: ['4', '4'], 76: ['5', '5'], 77: ['6', '6'], 78: ['+', '+'],
  79: ['1', '1'], 80: ['2', '2'], 81: ['3', '3'], 82: ['0', '0'],
  83: ['.', '.'], 98: ['/', '/']
};

// Mapa de keycodes Linux evdev (Español / LatAm)
const EVDEV_KEYMAP_ES = {
  ...EVDEV_KEYMAP_US,
  3: ['2', '"'], 4: ['3', '·'], 5: ['4', '$'], 6: ['5', '%'],
  7: ['6', '&'], 8: ['7', '/'], 9: ['8', '('], 10: ['9', ')'], 11: ['0', '='],
  12: ["'", '?'], 13: ['¡', '¿'],
  26: ['`', '^'], 27: ['+', '*'],
  39: ['ñ', 'Ñ'], 40: ['´', '¨'], 41: ['º', 'ª'], 43: ['ç', 'Ç'],
  51: [',', ';'], 52: ['.', ':'], 53: ['-', '_'],
  86: ['<', '>']
};

const ACTIVE_KEYMAP = (SCANNER_KEYMAP === 'es' || SCANNER_KEYMAP === 'latam')
  ? EVDEV_KEYMAP_ES
  : EVDEV_KEYMAP_US;

const KEY_LEFTSHIFT = 42;
const KEY_RIGHTSHIFT = 54;
const KEY_ENTER = 28;
const KEY_KPENTER = 96;
const EV_KEY = 1;

function detectEventSize() {
  if (process.env.EVDEV_STRUCT_SIZE) {
    return parseInt(process.env.EVDEV_STRUCT_SIZE, 10);
  }
  // En Linux x86_64/arm64 struct input_event = 24 bytes; en 32-bit = 16 bytes
  return ['x64', 'arm64', 'ppc64', 's390x'].includes(process.arch) ? 24 : 16;
}

function startEvdevMode() {
  const eventSize = detectEventSize();
  const typeOffset = eventSize === 24 ? 16 : 8;
  const codeOffset = eventSize === 24 ? 18 : 10;
  const valueOffset = eventSize === 24 ? 20 : 12;

  let shiftPressed = false;
  let buffer = '';
  let leftover = Buffer.alloc(0);
  let reconnectTimer = null;

  const scheduleReconnect = () => {
    if (reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, RECONNECT_MS);
  };

  const connect = () => {
    if (!fs.existsSync(SCANNER_DEVICE)) {
      console.warn(`[scanner-daemon] Esperando dispositivo evdev ${SCANNER_DEVICE}...`);
      scheduleReconnect();
      return;
    }

    console.log(`[scanner-daemon] Escuchando evdev ${SCANNER_DEVICE} (${eventSize} bytes/evento, keymap=${SCANNER_KEYMAP})`);
    const stream = fs.createReadStream(SCANNER_DEVICE);

    stream.on('data', (chunk) => {
      const data = Buffer.concat([leftover, chunk]);
      let offset = 0;

      while (offset + eventSize <= data.length) {
        const type = data.readUInt16LE(offset + typeOffset);
        const keyCode = data.readUInt16LE(offset + codeOffset);
        const value = data.readInt32LE(offset + valueOffset);

        if (type === EV_KEY) {
          if (keyCode === KEY_LEFTSHIFT || keyCode === KEY_RIGHTSHIFT) {
            shiftPressed = value !== 0;
          } else if (value === 1 || value === 2) {
            if (keyCode === KEY_ENTER || keyCode === KEY_KPENTER) {
              if (buffer.trim()) {
                emitScan(buffer, 'usb-evdev');
              }
              buffer = '';
            } else if (ACTIVE_KEYMAP[keyCode]) {
              buffer += ACTIVE_KEYMAP[keyCode][shiftPressed ? 1 : 0];
            }
          }
        }
        offset += eventSize;
      }

      leftover = data.subarray(offset);
    });

    stream.on('error', (err) => {
      console.error(`[scanner-daemon] Error en evdev (${SCANNER_DEVICE}):`, err.message);
      stream.destroy();
      scheduleReconnect();
    });

    stream.on('close', () => {
      console.warn(`[scanner-daemon] Dispositivo evdev cerrado (${SCANNER_DEVICE}), reintentando...`);
      scheduleReconnect();
    });
  };

  connect();
}

function startStdinMode() {
  console.log(`[scanner-daemon] Modo stdin activo. Escribí un código y presioná Enter (API: ${API_URL})`);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: false });
  rl.on('line', (line) => {
    if (line.trim()) {
      emitScan(line, 'stdin');
    }
  });
}

console.log(`[scanner-daemon] Iniciando en modo "${SCANNER_MODE}" -> ${API_URL}`);
if (SCANNER_MODE === 'evdev') {
  startEvdevMode();
} else if (SCANNER_MODE === 'stdin') {
  startStdinMode();
} else {
  startSerialMode();
}
