import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Volume2, VolumeX, Wifi, WifiOff, Settings, Cpu } from 'lucide-react';
import { playTap } from '../../utils/totemSound';

export default function TotemHeader({
  sseStatus,
  muted,
  onToggleMute,
  idleCountdown,
  showCountdown,
}) {
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setClock(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formattedTime = clock.toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const formattedDate = clock.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const scannerBadge = (() => {
    if (sseStatus === 'connected') {
      return {
        label: 'HID + USB ONLINE',
        classes: 'border-[#00ff66] text-[#00ff66] bg-[#00ff66]/10',
        Icon: Wifi,
      };
    }
    if (sseStatus === 'reconnecting') {
      return {
        label: 'HID + RECONECTANDO',
        classes: 'border-[#ffb000] text-[#ffb000] bg-[#ffb000]/10',
        Icon: Wifi,
      };
    }
    return {
      label: 'MODO HID ACTIVO',
      classes: 'border-[#7cb897] text-[#7cb897] bg-[#7cb897]/10',
      Icon: WifiOff,
    };
  })();

  const StatusIcon = scannerBadge.Icon;

  return (
    <header className="totem-panel px-3 py-2 sm:px-4 flex flex-wrap items-center justify-between gap-2 shrink-0">
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="w-9 h-9 rounded border-2 border-[#00ff66] bg-[#00ff66]/15 flex items-center justify-center shadow-[0_0_12px_rgba(0,255,102,0.3)] shrink-0">
          <Cpu className="w-5 h-5 text-[#00ff66]" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="totem-pixel text-sm sm:text-lg text-[#00ff66] totem-glow-green truncate">
              ISEP // TÓTEM IT
            </h1>
            <span className="hidden sm:inline-block text-[10px] px-1.5 py-0.5 border border-[#00ff66]/40 text-[#7cb897] rounded">
              v2.0 KIOSK
            </span>
          </div>
          <p className="text-[11px] text-[#7cb897] truncate leading-tight">
            TERMINAL AUTOSERVICIO DE PRÉSTAMOS
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <div
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded border text-xs font-bold totem-pixel ${scannerBadge.classes}`}
          title="Estado de escucha del lector USB"
        >
          <StatusIcon className="w-4 h-4 shrink-0" />
          <span className="hidden md:inline">{scannerBadge.label}</span>
          <span className="md:hidden">USB OK</span>
        </div>

        {showCountdown && typeof idleCountdown === 'number' && (
          <div className="px-2.5 py-1 rounded border border-[#ffb000]/60 bg-[#ffb000]/10 text-[#ffb000] text-xs font-bold totem-pixel">
            RESET {idleCountdown}s
          </div>
        )}

        <div className="hidden sm:flex flex-col items-end px-2 border-r border-[#00ff66]/25 pr-2.5">
          <span className="text-sm font-bold text-[#e6fff0] leading-none">{formattedTime}</span>
          <span className="text-[10px] text-[#7cb897] mt-0.5">{formattedDate}</span>
        </div>

        <button
          type="button"
          onClick={() => {
            playTap();
            onToggleMute();
          }}
          className="p-2 rounded border border-[#00ff66]/40 bg-[#08140e] text-[#00ff66] hover:bg-[#00ff66]/15 active:scale-95 transition"
          title={muted ? 'Activar sonido' : 'Silenciar sonido'}
          aria-label={muted ? 'Activar sonido' : 'Silenciar sonido'}
        >
          {muted ? <VolumeX className="w-4 h-4 text-[#ffb000]" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <Link
          to="/totem-config"
          onClick={() => playTap()}
          className="p-2 rounded border border-[#7cb897]/30 bg-[#08140e] text-[#7cb897] hover:text-[#00ff66] hover:border-[#00ff66]/60 transition"
          title="Configuración del Tótem (Admin)"
          aria-label="Configuración del Tótem"
        >
          <Settings className="w-4 h-4" />
        </Link>
      </div>
    </header>
  );
}
