import { useEffect, useState } from 'react';
import { CheckCircle2, XCircle, RotateCcw } from 'lucide-react';
import { playTap } from '../../utils/totemSound';

const AUTO_RETURN_SECONDS = 6;

export default function TotemResultView({ result, onDone }) {
  const [secondsLeft, setSecondsLeft] = useState(AUTO_RETURN_SECONDS);

  useEffect(() => {
    setSecondsLeft(AUTO_RETURN_SECONDS);
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          onDone();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [result, onDone]);

  const isSuccess = result?.type === 'success';
  const progressPct = Math.round((secondsLeft / AUTO_RETURN_SECONDS) * 100);

  return (
    <div className="flex-1 flex items-center justify-center py-2">
      <div
        className={`w-full max-w-2xl totem-panel totem-hud-corners p-5 sm:p-6 text-center space-y-4 ${
          isSuccess ? '' : 'totem-panel-red'
        }`}
      >
        <div className="flex justify-center">
          {isSuccess ? (
            <div className="w-16 h-16 rounded-full border-4 border-[#00ff66] bg-[#00ff66]/15 flex items-center justify-center shadow-[0_0_24px_rgba(0,255,102,0.4)]">
              <CheckCircle2 className="w-10 h-10 text-[#00ff66]" />
            </div>
          ) : (
            <div className="w-16 h-16 rounded-full border-4 border-[#ff3366] bg-[#ff3366]/15 flex items-center justify-center shadow-[0_0_24px_rgba(255,51,102,0.35)]">
              <XCircle className="w-10 h-10 text-[#ff6b91]" />
            </div>
          )}
        </div>

        <div className="space-y-1">
          <h2
            className={`totem-pixel-title text-lg sm:text-xl ${
              isSuccess ? 'text-[#00ff66] totem-glow-green' : 'text-[#ff6b91]'
            }`}
          >
            {result?.title || (isSuccess ? 'OPERACIÓN EXITOSA' : 'ERROR EN OPERACIÓN')}
          </h2>
          <p className="text-sm sm:text-base text-[#e6fff0]">{result?.message}</p>
        </div>

        {Array.isArray(result?.details) && result.details.length > 0 && (
          <div className="p-3.5 rounded border border-[#00ff66]/35 bg-[#040c07] text-left space-y-1 text-xs sm:text-sm">
            {result.details.map((row, idx) => (
              <div key={idx} className="flex justify-between gap-4 border-b border-[#00ff66]/10 last:border-b-0 pb-1 last:pb-0">
                <span className="text-[#7cb897]">{row.label}:</span>
                <span className="font-bold text-[#e6fff0] text-right">{row.value}</span>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-1.5">
          <div className="w-full h-2 bg-[#040c07] rounded overflow-hidden border border-[#00ff66]/30">
            <div
              className={`h-full transition-all duration-1000 ${
                isSuccess ? 'bg-[#00ff66]' : 'bg-[#ff3366]'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <p className="text-xs text-[#7cb897]">
            Volviendo automáticamente al escáner en {secondsLeft}s...
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            playTap();
            onDone();
          }}
          className={`totem-btn w-full min-h-[62px] text-lg ${
            isSuccess ? 'totem-btn-solid-green' : 'totem-btn-red'
          }`}
        >
          <RotateCcw className="w-5 h-5" />
          <span>LISTO / ESCANEAR OTRO</span>
        </button>
      </div>
    </div>
  );
}
