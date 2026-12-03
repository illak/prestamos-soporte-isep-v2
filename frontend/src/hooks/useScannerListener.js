import { useEffect, useRef, useState } from 'react';

const HID_MAX_INTERVAL_MS = 65;
const HID_BUFFER_TIMEOUT_MS = 300;
const DEDUPE_MS = 1500;

/**
 * Escucha híbrida de escáner USB:
 *  1) Modo HID (emulación de teclado + Enter, sin requerir foco en un input)
 *  2) Stream SSE desde el backend (/api/totem/events) para daemon USB / simulador
 */
export function useScannerListener({ onScan, enabled = true }) {
  const onScanRef = useRef(onScan);
  onScanRef.current = onScan;

  const [sseStatus, setSseStatus] = useState('connecting'); // 'connected' | 'reconnecting' | 'offline'
  const [lastEventSource, setLastEventSource] = useState(null);
  const lastScanRef = useRef({ code: '', at: 0 });

  const emitIfFresh = (rawCode, source) => {
    const code = String(rawCode || '').replace(/[\r\n\t]+/g, '').trim();
    if (!code) return;

    const now = Date.now();
    if (
      lastScanRef.current.code === code &&
      now - lastScanRef.current.at < DEDUPE_MS
    ) {
      return;
    }

    lastScanRef.current = { code, at: now };
    setLastEventSource(source);
    if (onScanRef.current) {
      onScanRef.current(code, source);
    }
  };

  // 1. Escucha global USB HID (teclado)
  useEffect(() => {
    if (!enabled) return;

    let buffer = '';
    let lastKeyTime = 0;
    let fastStreak = 0;
    let clearTimer = null;

    const resetBuffer = () => {
      buffer = '';
      fastStreak = 0;
      if (clearTimer) {
        clearTimeout(clearTimer);
        clearTimer = null;
      }
    };

    const handleKeyDown = (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;

      const activeTag = document.activeElement?.tagName?.toLowerCase();
      const isTypingInField =
        activeTag === 'input' ||
        activeTag === 'textarea' ||
        document.activeElement?.isContentEditable;

      const now = Date.now();
      const delta = lastKeyTime ? now - lastKeyTime : 0;
      lastKeyTime = now;

      if (e.key === 'Enter') {
        const looksLikeScannerBurst = buffer.length >= 3 && (!isTypingInField || fastStreak >= 2);
        if (looksLikeScannerBurst) {
          e.preventDefault();
          e.stopPropagation();
          const scanned = buffer;
          resetBuffer();
          emitIfFresh(scanned, 'usb-hid');
          return;
        }
        resetBuffer();
        return;
      }

      if (e.key.length === 1) {
        if (delta > 0 && delta <= HID_MAX_INTERVAL_MS) {
          fastStreak += 1;
        } else if (delta > 250) {
          // Nueva secuencia de lectura
          buffer = '';
          fastStreak = 0;
        }

        // Si no está en un input, acumulamos siempre; si está en un input, acumulamos para detectar ráfagas rápidas
        if (!isTypingInField || delta <= HID_MAX_INTERVAL_MS || buffer.length === 0) {
          buffer += e.key;
        } else {
          buffer = '';
          fastStreak = 0;
        }

        if (clearTimer) clearTimeout(clearTimer);
        clearTimer = setTimeout(resetBuffer, HID_BUFFER_TIMEOUT_MS);
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      resetBuffer();
    };
  }, [enabled]);

  // 2. Escucha SSE del daemon USB (/api/totem/events)
  useEffect(() => {
    if (!enabled) return;

    let es = null;
    let closedByCleanup = false;
    let retryTimer = null;

    const connect = () => {
      if (closedByCleanup) return;
      try {
        es = new EventSource('/api/totem/events');

        es.addEventListener('connected', () => {
          setSseStatus('connected');
        });

        es.onopen = () => {
          setSseStatus('connected');
        };

        es.addEventListener('scan', (event) => {
          try {
            const payload = JSON.parse(event.data);
            if (payload && payload.code) {
              emitIfFresh(payload.code, payload.source || 'usb-sse');
            }
          } catch {
            // Ignorar payload inválido
          }
        });

        es.onerror = () => {
          setSseStatus('reconnecting');
          if (es && es.readyState === EventSource.CLOSED) {
            es.close();
            if (!closedByCleanup) {
              retryTimer = setTimeout(connect, 3000);
            }
          }
        };
      } catch {
        setSseStatus('offline');
      }
    };

    connect();

    return () => {
      closedByCleanup = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (es) es.close();
    };
  }, [enabled]);

  return { sseStatus, lastEventSource };
}
