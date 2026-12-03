import {
  Laptop,
  ArrowUpRight,
  ArrowDownLeft,
  RotateCcw,
  User,
  Calendar,
  ShieldCheck,
  MapPin,
  Tag,
  AlertTriangle,
  FileText,
} from 'lucide-react';
import { formatearFechaArg } from '../../utils/dateHelpers';
import { playTap } from '../../utils/totemSound';

function getBannerMeta(lookup) {
  const { item, prestamo_activo, accion_disponible } = lookup;

  if (prestamo_activo || accion_disponible === 'devolver') {
    return {
      title: 'EN PRÉSTAMO',
      subtitle: 'EQUIPO ACTUALMENTE RETIRADO',
      panelClass: 'totem-panel-amber',
      badgeClass: 'border-[#ffb000] bg-[#ffb000]/15 text-[#ffb000]',
      titleClass: 'text-[#ffb000] totem-glow-amber',
    };
  }

  if (accion_disponible === 'prestar') {
    return {
      title: 'DISPONIBLE',
      subtitle: 'LISTO PARA RETIRAR EN PRÉSTAMO',
      panelClass: '',
      badgeClass: 'border-[#00ff66] bg-[#00ff66]/15 text-[#00ff66]',
      titleClass: 'text-[#00ff66] totem-glow-green',
    };
  }

  if (accion_disponible === 'asignado_permanente') {
    return {
      title: 'ASIGNADO PERMANENTE',
      subtitle: 'EQUIPO DE ASIGNACIÓN FIJA (NO ENTREGABLE)',
      panelClass: 'totem-panel-amber',
      badgeClass: 'border-[#ffb000] bg-[#ffb000]/15 text-[#ffb000]',
      titleClass: 'text-[#ffb000]',
    };
  }

  return {
    title: (item.estado_desc || 'NO DISPONIBLE').toUpperCase(),
    subtitle: 'EQUIPO NO HABILITADO PARA PRÉSTAMO EN TÓTEM',
    panelClass: 'totem-panel-red',
    badgeClass: 'border-[#ff3366] bg-[#ff3366]/15 text-[#ff6b91]',
    titleClass: 'text-[#ff6b91]',
  };
}

export default function TotemItemCard({ lookup, onStartBorrow, onStartReturn, onReset }) {
  const { item, prestamo_activo, accion_disponible } = lookup;
  const banner = getBannerMeta(lookup);
  const equipmentTitle = [item.fabricante, item.modelo].filter(Boolean).join(' ') || `Equipo #${item.id}`;
  const ubicacionLabel = item.ubicacion_desc
    ? `${item.ubicacion_piso ? `${item.ubicacion_piso} · ` : ''}${item.ubicacion_desc}`
    : 'Sin ubicación registrada';

  return (
    <div className="w-full max-w-4xl mx-auto space-y-5">
      {/* Banner principal de estado + título */}
      <div className={`totem-panel totem-hud-corners p-5 sm:p-7 ${banner.panelClass}`}>
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-[#00ff66]/20 pb-5">
          <div className="flex items-start gap-4">
            <div className={`p-3.5 rounded border-2 ${banner.badgeClass} shrink-0`}>
              <Laptop className="w-9 h-9 sm:w-11 sm:h-11" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="totem-pixel text-xs px-2.5 py-1 rounded border border-[#00ff66]/40 bg-[#040c07] text-[#7cb897]">
                  {item.categoria_desc || 'EQUIPO'}
                </span>
                <span className="text-xs px-2.5 py-1 rounded border border-[#00ff66]/25 bg-[#040c07] text-[#e6fff0]">
                  QR: {item.qr_value}
                </span>
              </div>
              <h2 className="totem-pixel text-xl sm:text-3xl text-[#e6fff0] leading-snug">
                {equipmentTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#7cb897] mt-1">{banner.subtitle}</p>
            </div>
          </div>

          <div className={`px-4 py-3 rounded border-2 text-center shrink-0 ${banner.badgeClass}`}>
            <p className="text-[10px] uppercase tracking-widest opacity-80">ESTADO ACTUAL</p>
            <p className={`totem-pixel text-base sm:text-xl mt-0.5 ${banner.titleClass}`}>
              {banner.title}
            </p>
          </div>
        </div>

        {/* Ficha técnica */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-5">
          <div className="p-3 rounded border border-[#00ff66]/25 bg-[#040c07]/90">
            <p className="text-[11px] text-[#7cb897] flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#00ff66]" /> N° DE SERIE
            </p>
            <p className="text-sm sm:text-base font-bold text-[#e6fff0] mt-1 break-all">
              {item.serie || 'No registrado'}
            </p>
          </div>

          <div className="p-3 rounded border border-[#00ff66]/25 bg-[#040c07]/90">
            <p className="text-[11px] text-[#7cb897] flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-[#00ff66]" /> ETIQUETA ACTIVO
            </p>
            <p className="text-sm sm:text-base font-bold text-[#e6fff0] mt-1 break-all">
              {item.lbl_activo || `ISEP-INV:${item.id}`}
            </p>
          </div>

          <div className="p-3 rounded border border-[#00ff66]/25 bg-[#040c07]/90">
            <p className="text-[11px] text-[#7cb897] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#00ff66]" /> UBICACIÓN / CONDICIÓN
            </p>
            <p className="text-sm sm:text-base font-bold text-[#e6fff0] mt-1">
              {ubicacionLabel} · {item.condicion}
            </p>
          </div>
        </div>

        {item.notas && (
          <div className="mt-3 p-3 rounded border border-[#00ff66]/20 bg-[#040c07]/70 text-xs sm:text-sm text-[#7cb897] flex items-start gap-2">
            <FileText className="w-4 h-4 text-[#00ff66] shrink-0 mt-0.5" />
            <span>
              <strong className="text-[#e6fff0]">Notas técnicas:</strong> {item.notas}
            </span>
          </div>
        )}

        {/* Bloque de préstamo activo */}
        {prestamo_activo && (
          <div className="mt-5 p-4 sm:p-5 rounded border-2 border-[#ffb000]/70 bg-[#ffb000]/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#ffb000]/30 pb-2">
              <h3 className="totem-pixel text-sm sm:text-base text-[#ffb000] flex items-center gap-2">
                <User className="w-5 h-5" />
                DATOS DEL PRÉSTAMO ACTIVO
              </h3>
              <span className="totem-pixel text-xs px-2.5 py-1 rounded border border-[#ffb000] bg-[#040c07] text-[#ffb000]">
                {prestamo_activo.dias_transcurridos === 0
                  ? 'RETIRADO HOY'
                  : `${prestamo_activo.dias_transcurridos} DÍA(S) EN PRÉSTAMO`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm sm:text-base">
              <div>
                <p className="text-xs text-[#ffd27d]">PERSONA ASIGNADA</p>
                <p className="font-bold text-[#ffffff] text-lg">
                  {prestamo_activo.usuario_nombre_completo}
                </p>
                <p className="text-xs text-[#ffd27d]">
                  DNI: {prestamo_activo.usuario_dni} · Área: {prestamo_activo.usuario_area || 'Sin área'}
                </p>
              </div>

              <div className="space-y-1">
                <p className="text-xs text-[#ffd27d] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" /> FECHA Y HORA DE RETIRO
                </p>
                <p className="font-bold text-[#ffffff]">
                  {prestamo_activo.fecha_hora_prestamo_arg || formatearFechaArg(prestamo_activo.fecha_hora_prestamo)}
                </p>
                <p className="text-xs text-[#ffd27d] flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" /> Responsable IT: {prestamo_activo.it_nombre_completo}
                </p>
              </div>
            </div>

            {prestamo_activo.observaciones_prestamo && (
              <p className="text-xs sm:text-sm text-[#ffe6b3] border-t border-[#ffb000]/25 pt-2">
                <strong>Observación:</strong> {prestamo_activo.observaciones_prestamo}
              </p>
            )}
          </div>
        )}

        {/* Bloque asignación permanente */}
        {accion_disponible === 'asignado_permanente' && (
          <div className="mt-5 p-4 rounded border-2 border-[#ffb000]/60 bg-[#ffb000]/10 space-y-1">
            <p className="totem-pixel text-sm text-[#ffb000] flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" /> EQUIPO ASIGNADO DE FORMA PERMANENTE
            </p>
            <p className="text-sm text-[#e6fff0]">
              Asignado a:{' '}
              <strong>
                {[item.asignado_nombre, item.asignado_apellido].filter(Boolean).join(' ') || 'Usuario asignado'}
              </strong>
              {item.asignado_area ? ` (${item.asignado_area})` : ''}
            </p>
            <p className="text-xs text-[#7cb897]">
              Las liberaciones de equipos de condición &quot;Asignable&quot; se gestionan desde el panel de administración.
            </p>
          </div>
        )}

        {accion_disponible === 'no_disponible' && (
          <div className="mt-5 p-4 rounded border-2 border-[#ff3366]/60 bg-[#ff3366]/10 flex items-center gap-3">
            <AlertTriangle className="w-6 h-6 text-[#ff6b91] shrink-0" />
            <p className="text-sm text-[#ffd6e0]">
              Este equipo figura en estado <strong>{item.estado_desc}</strong> ({item.condicion}) y no puede prestarse desde el tótem.
            </p>
          </div>
        )}
      </div>

      {/* Botones táctiles principales */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {accion_disponible === 'prestar' && (
          <button
            type="button"
            onClick={() => {
              playTap();
              onStartBorrow();
            }}
            className="totem-btn totem-btn-solid-green min-h-[82px] text-xl sm:text-2xl sm:order-2"
          >
            <ArrowUpRight className="w-8 h-8" />
            <span>PRESTAR EQUIPO</span>
          </button>
        )}

        {accion_disponible === 'devolver' && (
          <button
            type="button"
            onClick={() => {
              playTap();
              onStartReturn();
            }}
            className="totem-btn totem-btn-solid-amber min-h-[82px] text-xl sm:text-2xl sm:order-2"
          >
            <ArrowDownLeft className="w-8 h-8" />
            <span>DEVOLVER EQUIPO</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            playTap();
            onReset();
          }}
          className={`totem-btn totem-btn-ghost min-h-[82px] text-lg sm:order-1 ${
            accion_disponible !== 'prestar' && accion_disponible !== 'devolver' ? 'sm:col-span-2' : ''
          }`}
        >
          <RotateCcw className="w-6 h-6" />
          <span>VOLVER / ESCANEAR OTRO</span>
        </button>
      </div>
    </div>
  );
}
