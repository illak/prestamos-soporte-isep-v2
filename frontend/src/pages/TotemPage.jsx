import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { totemApi } from '../services/api';
import { useScannerListener } from '../hooks/useScannerListener';
import {
  playError,
  playScan,
  playSuccess,
  setTotemSoundMuted,
} from '../utils/totemSound';
import TotemHeader from '../components/totem/TotemHeader';
import TotemIdleView from '../components/totem/TotemIdleView';
import TotemItemCard from '../components/totem/TotemItemCard';
import TotemUserSelect from '../components/totem/TotemUserSelect';
import TotemReturnView from '../components/totem/TotemReturnView';
import TotemResultView from '../components/totem/TotemResultView';
import '../styles/totem.css';

export default function TotemPage() {
  const { code: routeCode } = useParams();
  const [searchParams] = useSearchParams();
  const queryCode = searchParams.get('code');

  const [view, setView] = useState('IDLE'); // IDLE | LOADING | ITEM_DETAIL | BORROW_USER | RETURN_CONFIRM | RESULT
  const [config, setConfig] = useState({
    auto_responsable_it: true,
    default_responsable_it_id: null,
    default_responsable_it_nombre: 'Tótem Autoservicio',
    inactividad_segundos: 60,
    permitir_busqueda_nombre: true,
  });
  const [soporteItList, setSoporteItList] = useState([]);
  const [lookup, setLookup] = useState(null);
  const [result, setResult] = useState(null);
  const [idleError, setIdleError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [muted, setMuted] = useState(() => localStorage.getItem('totemMuted') === '1');
  const [idleCountdown, setIdleCountdown] = useState(null);
  const lastActivityRef = useRef(Date.now());

  useEffect(() => {
    setTotemSoundMuted(muted);
    localStorage.setItem('totemMuted', muted ? '1' : '0');
  }, [muted]);

  const loadConfig = useCallback(async () => {
    try {
      const res = await totemApi.getConfig();
      if (res.success && res.data) {
        setConfig(res.data.config);
        setSoporteItList(res.data.soporte_it || []);
      }
    } catch {
      // Mantener defaults si falla temporalmente
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const handleResetToIdle = useCallback(() => {
    setView('IDLE');
    setLookup(null);
    setResult(null);
    setIdleError('');
    setIdleCountdown(null);
  }, []);

  const handleLookupCode = useCallback(
    async (rawCode) => {
      const code = String(rawCode || '').trim();
      if (!code) return;

      lastActivityRef.current = Date.now();
      setIdleError('');
      setView('LOADING');
      playScan();

      try {
        await loadConfig();
        const res = await totemApi.lookup(code);
        if (res.success && res.data) {
          setLookup(res.data);
          setView('ITEM_DETAIL');
        }
      } catch (err) {
        playError();
        setLookup(null);
        setIdleError(err.message || `No se encontró ningún equipo para "${code}"`);
        setView('IDLE');
      }
    },
    [loadConfig]
  );

  // Escucha híbrida (HID teclado + SSE daemon USB)
  const { sseStatus } = useScannerListener({
    onScan: handleLookupCode,
    enabled: true,
  });

  // Si llegó un código por URL (/totem?code=... o /totem/item/:code)
  useEffect(() => {
    const initialCode = routeCode || queryCode;
    if (initialCode) {
      handleLookupCode(initialCode);
    }
  }, [routeCode, queryCode, handleLookupCode]);

  // Reset automático por inactividad fuera de IDLE / RESULT
  useEffect(() => {
    const timeoutSec = Math.max(15, Number(config.inactividad_segundos) || 60);
    if (view === 'IDLE' || view === 'RESULT' || view === 'LOADING') {
      setIdleCountdown(null);
      return undefined;
    }

    const touch = () => {
      lastActivityRef.current = Date.now();
    };

    window.addEventListener('pointerdown', touch, true);
    window.addEventListener('keydown', touch, true);

    lastActivityRef.current = Date.now();
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - lastActivityRef.current) / 1000);
      const remaining = Math.max(0, timeoutSec - elapsed);
      setIdleCountdown(remaining);
      if (remaining <= 0) {
        handleResetToIdle();
      }
    }, 1000);

    return () => {
      clearInterval(timer);
      window.removeEventListener('pointerdown', touch, true);
      window.removeEventListener('keydown', touch, true);
    };
  }, [view, config.inactividad_segundos, handleResetToIdle]);

  const handleConfirmLoan = async (payload) => {
    setSubmitting(true);
    try {
      const res = await totemApi.prestar(payload);
      if (res.success) {
        playSuccess();
        const p = res.data;
        const eqName = [p.inventario_fabricante, p.inventario_modelo].filter(Boolean).join(' ') || `Equipo #${p.inventario_id}`;
        setResult({
          type: 'success',
          title: 'PRÉSTAMO REGISTRADO',
          message: 'El equipo quedó asignado correctamente.',
          details: [
            { label: 'Equipo', value: `${p.inventario_categoria} · ${eqName}` },
            { label: 'Solicitante', value: `${p.usuario_nombre_completo} (DNI ${p.usuario_dni})` },
            { label: 'Fecha y Hora', value: p.fecha_hora_prestamo_arg },
            { label: 'Responsable IT', value: p.it_nombre_completo },
          ],
        });
        setView('RESULT');
      }
    } catch (err) {
      playError();
      setResult({
        type: 'error',
        title: 'NO SE PUDO PRESTAR',
        message: err.message || 'Ocurrió un error al registrar el préstamo.',
      });
      setView('RESULT');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmReturn = async (observaciones) => {
    if (!lookup?.prestamo_activo?.id) return;
    setSubmitting(true);
    try {
      const res = await totemApi.devolver(lookup.prestamo_activo.id, {
        observaciones_devolucion: observaciones || undefined,
      });
      if (res.success) {
        playSuccess();
        const p = res.data;
        const eqName = [p.inventario_fabricante, p.inventario_modelo].filter(Boolean).join(' ') || `Equipo #${p.inventario_id}`;
        setResult({
          type: 'success',
          title: 'DEVOLUCIÓN REGISTRADA',
          message: 'El equipo volvió al estado Disponible.',
          details: [
            { label: 'Equipo', value: `${p.inventario_categoria} · ${eqName}` },
            { label: 'Devuelto por', value: p.usuario_nombre_completo },
            { label: 'Fecha devolución', value: p.fecha_hora_devolucion_arg },
            { label: 'Duración', value: `${p.duracion_dias} día(s)` },
          ],
        });
        setView('RESULT');
      }
    } catch (err) {
      playError();
      setResult({
        type: 'error',
        title: 'NO SE PUDO DEVOLVER',
        message: err.message || 'Ocurrió un error al registrar la devolución.',
      });
      setView('RESULT');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="totem-root flex flex-col p-2.5 sm:p-3 gap-2.5">
      <TotemHeader
        sseStatus={sseStatus}
        muted={muted}
        onToggleMute={() => setMuted((m) => !m)}
        idleCountdown={idleCountdown}
        showCountdown={view !== 'IDLE' && view !== 'RESULT' && view !== 'LOADING'}
      />

      <main className="flex-1 min-h-0 flex flex-col justify-center overflow-y-auto totem-scroll">
        {view === 'IDLE' && (
          <TotemIdleView
            onManualLookup={handleLookupCode}
            sseStatus={sseStatus}
            lastError={idleError}
          />
        )}

        {view === 'LOADING' && (
          <div className="flex-1 flex items-center justify-center">
            <div className="totem-panel totem-hud-corners px-8 py-10 text-center space-y-4">
              <div className="w-16 h-16 mx-auto border-4 border-[#00ff66] border-t-transparent rounded-full animate-spin" />
              <p className="totem-pixel text-lg text-[#00ff66] totem-glow-green">
                LEYENDO FICHA DEL EQUIPO...
              </p>
            </div>
          </div>
        )}

        {view === 'ITEM_DETAIL' && lookup && (
          <TotemItemCard
            lookup={lookup}
            onStartBorrow={() => setView('BORROW_USER')}
            onStartReturn={() => setView('RETURN_CONFIRM')}
            onReset={handleResetToIdle}
          />
        )}

        {view === 'BORROW_USER' && lookup && (
          <TotemUserSelect
            lookup={lookup}
            config={config}
            soporteItList={soporteItList}
            onCancel={() => setView('ITEM_DETAIL')}
            onConfirmLoan={handleConfirmLoan}
            submitting={submitting}
          />
        )}

        {view === 'RETURN_CONFIRM' && lookup && (
          <TotemReturnView
            lookup={lookup}
            onCancel={() => setView('ITEM_DETAIL')}
            onConfirmReturn={handleConfirmReturn}
            submitting={submitting}
          />
        )}

        {view === 'RESULT' && result && (
          <TotemResultView result={result} onDone={handleResetToIdle} />
        )}
      </main>
    </div>
  );
}
