import { useState } from 'react';
import { QrCode, ScanLine, Keyboard, Search, X } from 'lucide-react';
import TotemKeyboard from './TotemKeyboard';
import { playTap } from '../../utils/totemSound';

export default function TotemIdleView({ onManualLookup, sseStatus, lastError }) {
  const [showManual, setShowManual] = useState(false);
  const [manualCode, setManualCode] = useState('');

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    const cleaned = manualCode.trim();
    if (!cleaned) return;
    onManualLookup(cleaned);
  };

  return (
    <div className="flex-1 flex flex-col items-center justify-center py-4 sm:py-6">
      {!showManual ? (
        <div className="w-full max-w-2xl totem-panel totem-hud-corners p-6 sm:p-10 text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded border border-[#00ff66]/50 bg-[#00ff66]/10 text-[#00ff66] text-xs totem-pixel">
            <ScanLine className="w-4 h-4" />
            <span>SISTEMA LISTO · ESCANEO AUTOMÁTICO ACTIVO</span>
          </div>

          {/* Mira QR animada */}
          <div className="relative mx-auto w-56 h-56 sm:w-64 sm:h-64 rounded border-2 border-[#00ff66]/35 bg-[#020805] flex items-center justify-center shadow-[0_0_32px_rgba(0,255,102,0.14)] overflow-hidden">
            {/* Esquinas pixeladas */}
            <div className="absolute top-3 left-3 w-8 h-8 border-t-4 border-l-4 border-[#00ff66]" />
            <div className="absolute top-3 right-3 w-8 h-8 border-t-4 border-r-4 border-[#00ff66]" />
            <div className="absolute bottom-3 left-3 w-8 h-8 border-b-4 border-l-4 border-[#00ff66]" />
            <div className="absolute bottom-3 right-3 w-8 h-8 border-b-4 border-r-4 border-[#00ff66]" />

            <QrCode className="w-32 h-32 sm:w-36 sm:h-36 text-[#00ff66]/80" strokeWidth={1.5} />
            <div className="totem-laser-line" />
          </div>

          <div className="space-y-2">
            <h2 className="totem-pixel-title text-lg sm:text-2xl text-[#00ff66] totem-glow-green leading-relaxed">
              ACERCÁ EL CÓDIGO QR O DE BARRAS AL LECTOR
            </h2>
            <p className="text-sm sm:text-base text-[#7cb897] max-w-xl mx-auto">
              Al escanear una notebook, mouse, proyector o cable, el sistema mostrará automáticamente su ficha técnica para{' '}
              <span className="text-[#00ff66] font-bold">PRESTAR</span> o{' '}
              <span className="text-[#ffb000] font-bold">DEVOLVER</span>.
            </p>
          </div>

          {lastError && (
            <div className="p-3 rounded border border-[#ff3366] bg-[#ff3366]/15 text-[#ff8aa8] text-sm">
              {lastError}
            </div>
          )}

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                playTap();
                setShowManual(true);
              }}
              className="totem-btn totem-btn-green w-full sm:w-auto text-base sm:text-lg px-7"
            >
              <Keyboard className="w-6 h-6" />
              <span>INGRESAR CÓDIGO MANUALMENTE</span>
            </button>
          </div>

          <p className="text-xs text-[#7cb897]/80">
            Estado del puerto USB: <strong className="text-[#00ff66]">{sseStatus === 'connected' ? 'DAEMON + HID CONECTADOS' : 'ESCUCHA HID ACTIVA'}</strong>
          </p>
        </div>
      ) : (
        <div className="w-full max-w-3xl totem-panel totem-hud-corners p-5 sm:p-7 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="totem-pixel text-lg sm:text-xl text-[#00ff66]">
                BÚSQUEDA MANUAL DE EQUIPO
              </h2>
              <p className="text-xs sm:text-sm text-[#7cb897]">
                Ingresá etiqueta de activo, número de serie o ID (ej: LNV-T14-001 o ISEP-INV:1)
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                playTap();
                setShowManual(false);
                setManualCode('');
              }}
              className="totem-btn totem-btn-ghost min-h-[52px] px-4 text-sm"
            >
              <X className="w-5 h-5" />
              <span>CANCELAR</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="CÓDIGO DEL EQUIPO..."
              className="totem-led-display flex-1 px-4 py-4 rounded text-xl sm:text-2xl font-bold tracking-wider uppercase focus:outline-none"
              autoComplete="off"
            />
            <button
              type="submit"
              disabled={!manualCode.trim()}
              className="totem-btn totem-btn-solid-green min-h-[64px] px-6 text-base"
            >
              <Search className="w-5 h-5" />
              <span>BUSCAR</span>
            </button>
          </form>

          <TotemKeyboard
            value={manualCode}
            onChange={setManualCode}
            onSubmit={handleSubmit}
            submitLabel="BUSCAR EQUIPO"
          />
        </div>
      )}
    </div>
  );
}
