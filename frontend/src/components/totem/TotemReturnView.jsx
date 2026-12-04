import { useState } from 'react';
import { ArrowDownLeft, ArrowLeft, CheckCircle2, Keyboard, User } from 'lucide-react';
import TotemKeyboard from './TotemKeyboard';
import { playTap } from '../../utils/totemSound';

const RETURN_CHIPS = [
  { label: 'Devuelto en buen estado', value: 'Devuelto en buen estado' },
  { label: 'Falta cargador / accesorio', value: 'Falta cargador o accesorio' },
  { label: 'Presenta daño o falla', value: 'Presenta daño o falla reportada' },
  { label: 'Sin observaciones', value: '' },
];

export default function TotemReturnView({ lookup, onCancel, onConfirmReturn, submitting = false }) {
  const [observacion, setObservacion] = useState('Devuelto en buen estado');
  const [showKeyboard, setShowKeyboard] = useState(false);

  const { item, prestamo_activo } = lookup;
  const equipmentTitle = [item.fabricante, item.modelo].filter(Boolean).join(' ') || `Equipo #${item.id}`;

  return (
    <div className="w-full max-w-3xl mx-auto space-y-3">
      <div className="totem-panel totem-panel-amber totem-hud-corners p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ffb000]/30 pb-3">
          <div>
            <p className="text-[11px] text-[#ffd27d]">REGISTRAR DEVOLUCIÓN</p>
            <h2 className="totem-pixel text-base sm:text-xl text-[#ffb000] totem-glow-amber">
              {item.categoria_desc} — {equipmentTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              playTap();
              onCancel();
            }}
            className="totem-btn totem-btn-ghost min-h-[44px] px-3.5 text-xs sm:text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>VOLVER</span>
          </button>
        </div>

        {prestamo_activo && (
          <div className="p-3 rounded border border-[#ffb000]/50 bg-[#040c07] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <p className="text-[11px] text-[#ffd27d] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" /> DEVUELVE
              </p>
              <p className="text-base font-bold text-[#ffffff]">
                {prestamo_activo.usuario_nombre_completo}
              </p>
              <p className="text-xs text-[#ffd27d]">
                DNI: {prestamo_activo.usuario_dni} · Retirado: {prestamo_activo.fecha_hora_prestamo_arg}
              </p>
            </div>
            <span className="totem-pixel text-xs px-2.5 py-1 rounded border border-[#ffb000] bg-[#ffb000]/15 text-[#ffb000] self-start sm:self-center">
              {prestamo_activo.dias_transcurridos === 0
                ? 'MISMO DÍA'
                : `${prestamo_activo.dias_transcurridos} DÍA(S)`}
            </span>
          </div>
        )}

        <div className="space-y-2.5">
          <p className="text-[11px] text-[#ffd27d]">ESTADO DE RECEPCIÓN (TOQUE RÁPIDO):</p>
          {!showKeyboard && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {RETURN_CHIPS.map((chip) => {
                const active = observacion === chip.value;
                return (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => {
                      playTap();
                      setObservacion(chip.value);
                    }}
                    className={`min-h-[48px] px-3.5 py-2 rounded border-2 text-left text-xs sm:text-sm font-bold transition ${
                      active
                        ? 'border-[#ffb000] bg-[#ffb000] text-[#1c1100]'
                        : 'border-[#ffb000]/40 bg-[#040c07] text-[#ffe6b3]'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              playTap();
              setShowKeyboard((v) => !v);
            }}
            className="totem-btn totem-btn-ghost min-h-[44px] w-full text-xs sm:text-sm"
          >
            <Keyboard className="w-4 h-4" />
            <span>{showKeyboard ? 'VOLVER A OPCIONES RÁPIDAS' : 'ESCRIBIR NOTA PERSONALIZADA'}</span>
          </button>

          {showKeyboard && (
            <div className="space-y-1.5 pt-0.5">
              <input
                type="text"
                value={observacion}
                onChange={(e) => setObservacion(e.target.value)}
                placeholder="Detalle de devolución..."
                className="totem-led-display w-full px-3.5 py-2 rounded text-sm sm:text-base focus:outline-none"
              />
              <TotemKeyboard
                value={observacion}
                onChange={setObservacion}
                onSubmit={() => setShowKeyboard(false)}
                submitLabel="LISTO"
              />
            </div>
          )}
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={() => {
            playTap();
            onConfirmReturn(observacion.trim());
          }}
          className="totem-btn totem-btn-solid-amber w-full min-h-[64px] text-lg sm:text-xl"
        >
          {submitting ? (
            <span>PROCESANDO DEVOLUCIÓN...</span>
          ) : (
            <>
              <ArrowDownLeft className="w-6 h-6" />
              <CheckCircle2 className="w-6 h-6" />
              <span>CONFIRMAR DEVOLUCIÓN</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
