import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Keyboard,
  Search,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import { totemApi } from '../../services/api';
import TotemNumpad from './TotemNumpad';
import TotemKeyboard from './TotemKeyboard';
import { playError, playTap } from '../../utils/totemSound';

const QUICK_LOAN_NOTES = [
  { label: 'Sin observaciones', value: '' },
  { label: 'Con mouse', value: 'Incluye mouse' },
];

export default function TotemUserSelect({
  lookup,
  config,
  soporteItList = [],
  onCancel,
  onConfirmLoan,
  submitting = false,
}) {
  const allowNameSearch = config?.permitir_busqueda_nombre !== false;
  const autoIt = Boolean(config?.auto_responsable_it);

  const [tab, setTab] = useState('dni'); // 'dni' | 'buscar'
  const [step, setStep] = useState('user'); // 'user' | 'it' | 'confirm'

  // Estado búsqueda por DNI
  const [dni, setDni] = useState('');
  const [dniLoading, setDniLoading] = useState(false);
  const [dniError, setDniError] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);

  // Estado búsqueda por nombre / área
  const [areas, setAreas] = useState([]);
  const [selectedAreaId, setSelectedAreaId] = useState('');
  const [searchText, setSearchText] = useState('');
  const [showKeyboard, setShowKeyboard] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);

  // Estado responsable IT y notas
  const [selectedIt, setSelectedIt] = useState(null);
  const [observaciones, setObservaciones] = useState('');
  const [showNoteKeyboard, setShowNoteKeyboard] = useState(false);

  const { item } = lookup;
  const equipmentTitle = [item.fabricante, item.modelo].filter(Boolean).join(' ') || `Equipo #${item.id}`;

  useEffect(() => {
    if (!allowNameSearch) return;
    totemApi.getAreas()
      .then((res) => {
        if (res.success) setAreas(res.data || []);
      })
      .catch(() => {});
  }, [allowNameSearch]);

  // Búsqueda automática cuando el DNI alcanza 7-8 dígitos o manual al pulsar BUSCAR
  const lookupDni = async (dniValue) => {
    const clean = (dniValue || dni).trim();
    if (!clean) return;
    setDniLoading(true);
    setDniError('');
    try {
      const res = await totemApi.getUsuarioByDni(clean);
      if (res.success) {
        setSelectedUser(res.data);
      }
    } catch (err) {
      setSelectedUser(null);
      setDniError(err.message || 'Usuario no encontrado');
      playError();
    } finally {
      setDniLoading(false);
    }
  };

  useEffect(() => {
    if (tab !== 'dni') return;
    if (dni.length === 7 || dni.length === 8) {
      const t = setTimeout(() => lookupDni(dni), 250);
      return () => clearTimeout(t);
    }
    if (dni.length < 7) {
      setSelectedUser(null);
      setDniError('');
    }
  }, [dni, tab]);

  // Búsqueda por nombre / área
  useEffect(() => {
    if (tab !== 'buscar' || !allowNameSearch) return;
    const t = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const res = await totemApi.buscarUsuarios({
          q: searchText.trim() || undefined,
          id_area: selectedAreaId || undefined,
        });
        if (res.success) {
          setSearchResults(res.data || []);
        }
      } catch {
        setSearchResults([]);
      } finally {
        setSearchLoading(false);
      }
    }, 220);
    return () => clearTimeout(t);
  }, [tab, searchText, selectedAreaId, allowNameSearch]);

  const proceedAfterUser = (userObj) => {
    if (!userObj) return;
    setSelectedUser(userObj);
    if (autoIt) {
      setStep('confirm');
    } else {
      setStep('it');
    }
  };

  const handleSubmitConfirm = () => {
    if (!selectedUser) return;
    const payload = {
      inventario_id: item.id,
      usuario_id: selectedUser.id,
      observaciones_prestamo: observaciones.trim() || undefined,
    };
    if (!autoIt && selectedIt) {
      payload.usuario_it_id = selectedIt.id;
    }
    onConfirmLoan(payload);
  };

  return (
    <div className="w-full max-w-4xl mx-auto space-y-3">
      {/* Barra superior con equipo seleccionado */}
      <div className="totem-panel px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] text-[#7cb897] uppercase">PRÉSTAMO EN CURSO</p>
          <p className="totem-pixel text-xs sm:text-sm text-[#00ff66]">
            {item.categoria_desc} — {equipmentTitle}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            playTap();
            if (step === 'confirm') {
              setStep(autoIt ? 'user' : 'it');
            } else if (step === 'it') {
              setStep('user');
            } else {
              onCancel();
            }
          }}
          className="totem-btn totem-btn-ghost min-h-[44px] px-3.5 text-xs sm:text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>VOLVER</span>
        </button>
      </div>

      {/* PASO 1: IDENTIFICAR SOLICITANTE */}
      {step === 'user' && (
        <div className="totem-panel totem-hud-corners p-4 space-y-3.5">
          {allowNameSearch && (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setTab('dni');
                }}
                className={`totem-btn min-h-[48px] text-xs sm:text-sm ${
                  tab === 'dni' ? 'totem-btn-solid-green' : 'totem-btn-ghost'
                }`}
              >
                <CreditCard className="w-4 h-4" />
                <span>INGRESAR DNI</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setTab('buscar');
                }}
                className={`totem-btn min-h-[48px] text-xs sm:text-sm ${
                  tab === 'buscar' ? 'totem-btn-solid-green' : 'totem-btn-ghost'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>NOMBRE / ÁREA</span>
              </button>
            </div>
          )}

          {tab === 'dni' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              {/* Columna display + resultado */}
              <div className="space-y-3">
                <div>
                  <label className="totem-pixel text-[11px] text-[#7cb897] block mb-1.5">
                    NÚMERO DE DNI DEL SOLICITANTE
                  </label>
                  <div className="totem-led-display px-4 py-3 rounded flex items-center justify-between min-h-[62px]">
                    <span className="text-2xl sm:text-3xl font-bold tracking-[0.16em]">
                      {dni || '________'}
                    </span>
                    <span className="totem-cursor-blink w-2.5 h-7 bg-[#00ff66] inline-block" />
                  </div>
                </div>

                {dniLoading && (
                  <div className="p-3 rounded border border-[#00ff66]/40 bg-[#00ff66]/10 text-[#00ff66] text-xs sm:text-sm totem-pixel">
                    CONSULTANDO PADRÓN DE USUARIOS...
                  </div>
                )}

                {dniError && !dniLoading && (
                  <div className="p-3 rounded border border-[#ff3366] bg-[#ff3366]/15 text-[#ff8aa8] text-xs sm:text-sm">
                    {dniError}
                  </div>
                )}

                {selectedUser && (
                  <div className="p-3.5 rounded border-2 border-[#00ff66] bg-[#00ff66]/12 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] text-[#7cb897]">USUARIO ENCONTRADO</p>
                        <p className="totem-pixel text-base sm:text-lg text-[#e6fff0] mt-0.5">
                          {selectedUser.nombre_completo}
                        </p>
                        <p className="text-xs sm:text-sm text-[#00ff66] mt-0.5">
                          DNI: {selectedUser.dni} · Área: {selectedUser.area_desc || 'Sin área'}
                        </p>
                      </div>
                      <span className="text-[11px] px-2 py-0.5 rounded border border-[#00ff66]/50 bg-[#040c07] text-[#00ff66] shrink-0">
                        {selectedUser.prestamos_activos_count} activo(s)
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        playTap();
                        proceedAfterUser(selectedUser);
                      }}
                      className="totem-btn totem-btn-solid-green w-full min-h-[56px] text-sm sm:text-base"
                    >
                      <CheckCircle2 className="w-5 h-5" />
                      <span>CONTINUAR CON ESTE USUARIO</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Columna Numpad ATM */}
              <TotemNumpad
                value={dni}
                onChange={(next) => {
                  setDni(next);
                  setDniError('');
                }}
                onSubmit={() => lookupDni(dni)}
                loading={dniLoading}
              />
            </div>
          )}

          {tab === 'buscar' && allowNameSearch && (
            <div className="space-y-3">
              {/* Filtro por chips de Área en una sola fila con scroll horizontal */}
              <div className="flex items-center gap-2 overflow-x-auto flex-nowrap pb-1 totem-scroll">
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setSelectedAreaId('');
                  }}
                  className={`px-3 py-1.5 rounded border text-xs font-bold whitespace-nowrap shrink-0 transition ${
                    selectedAreaId === ''
                      ? 'border-[#00ff66] bg-[#00ff66] text-[#031209]'
                      : 'border-[#00ff66]/35 bg-[#040c07] text-[#7cb897]'
                  }`}
                >
                  TODAS LAS ÁREAS
                </button>
                {areas.map((area) => (
                  <button
                    key={area.id}
                    type="button"
                    onClick={() => {
                      playTap();
                      setSelectedAreaId(String(area.id));
                    }}
                    className={`px-3 py-1.5 rounded border text-xs font-bold whitespace-nowrap shrink-0 transition ${
                      selectedAreaId === String(area.id)
                        ? 'border-[#00ff66] bg-[#00ff66] text-[#031209]'
                        : 'border-[#00ff66]/35 bg-[#040c07] text-[#e6fff0]'
                    }`}
                  >
                    {area.desc}
                  </button>
                ))}
              </div>

              {/* Campo de búsqueda + botón teclado táctil */}
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#00ff66] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="Buscar por nombre, apellido o DNI..."
                    className="totem-led-display w-full pl-10 pr-4 py-2.5 rounded text-base focus:outline-none"
                    autoComplete="off"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playTap();
                    setShowKeyboard((v) => !v);
                  }}
                  className={`totem-btn min-h-[48px] px-4 text-xs sm:text-sm ${
                    showKeyboard ? 'totem-btn-solid-green' : 'totem-btn-green'
                  }`}
                >
                  <Keyboard className="w-4 h-4" />
                  <span>{showKeyboard ? 'OCULTAR TECLADO' : 'TECLADO TÁCTIL'}</span>
                </button>
              </div>

              {showKeyboard && (
                <TotemKeyboard
                  value={searchText}
                  onChange={setSearchText}
                  onSubmit={() => setShowKeyboard(false)}
                  submitLabel="LISTO"
                />
              )}

              {/* Lista de usuarios táctil */}
              <div
                className={`${
                  showKeyboard ? 'max-h-[115px]' : 'max-h-[250px]'
                } overflow-y-auto totem-scroll grid grid-cols-1 sm:grid-cols-2 gap-2.5 pr-1`}
              >
                {searchLoading ? (
                  <p className="col-span-full text-center py-4 text-[#00ff66] totem-pixel text-xs sm:text-sm">
                    BUSCANDO USUARIOS...
                  </p>
                ) : searchResults.length === 0 ? (
                  <p className="col-span-full text-center py-4 text-sm text-[#7cb897]">
                    No se encontraron usuarios con esos criterios.
                  </p>
                ) : (
                  searchResults.map((user) => (
                    <button
                      key={user.id}
                      type="button"
                      onClick={() => {
                        playTap();
                        proceedAfterUser(user);
                      }}
                      className="text-left p-3 rounded border-2 border-[#00ff66]/40 bg-[#040c07] hover:border-[#00ff66] hover:bg-[#00ff66]/10 active:scale-[0.99] transition flex items-center justify-between gap-2 min-h-[60px]"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-sm sm:text-base text-[#e6fff0] truncate">
                          {user.nombre_completo}
                        </p>
                        <p className="text-[11px] text-[#7cb897] truncate">
                          DNI: {user.dni} · {user.area_desc || 'Sin área'}
                        </p>
                      </div>
                      <span className="text-[11px] px-2 py-1 rounded border border-[#00ff66]/40 text-[#00ff66] shrink-0">
                        ELEGIR
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* PASO 2 (SOLO SI AUTO_RESPONSABLE_IT = FALSE): ELEGIR RESPONSABLE IT */}
      {step === 'it' && (
        <div className="totem-panel totem-hud-corners p-4 space-y-3.5">
          <div>
            <p className="text-xs text-[#7cb897]">SOLICITANTE: <strong className="text-[#00ff66]">{selectedUser?.nombre_completo}</strong></p>
            <h2 className="totem-pixel text-base sm:text-xl text-[#00ff66] mt-0.5 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5" />
              SELECCIONÁ EL RESPONSABLE DE SOPORTE IT
            </h2>
            <p className="text-xs text-[#7cb897] mt-0.5">
              El modo automático está desactivado. Elegí quién autoriza el préstamo.
            </p>
          </div>

          <div className="max-h-[380px] overflow-y-auto totem-scroll grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5 pr-1">
            {soporteItList.map((it) => (
              <button
                key={it.id}
                type="button"
                onClick={() => {
                  playTap();
                  setSelectedIt(it);
                  setStep('confirm');
                }}
                className="totem-btn totem-btn-green min-h-[62px] justify-start text-left px-4"
              >
                <ShieldCheck className="w-5 h-5 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm sm:text-base truncate">
                    {it.nombre} {it.apellido}
                  </p>
                  <p className="text-[11px] text-[#7cb897] font-normal normal-case truncate">
                    {it.mail}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* PASO 3: CONFIRMACIÓN DEL PRÉSTAMO */}
      {step === 'confirm' && selectedUser && (
        <div className="totem-panel totem-hud-corners p-4 space-y-3">
          <h2 className="totem-pixel text-base sm:text-xl text-[#00ff66] totem-glow-green">
            CONFIRMAR PRÉSTAMO DEL EQUIPO
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="p-3 rounded border border-[#00ff66]/40 bg-[#040c07] space-y-0.5">
              <p className="text-[11px] text-[#7cb897]">EQUIPO</p>
              <p className="text-base font-bold text-[#e6fff0]">{equipmentTitle}</p>
              <p className="text-xs text-[#00ff66]">
                {item.categoria_desc} · QR: {item.qr_value}
              </p>
            </div>

            <div className="p-3 rounded border border-[#00ff66]/40 bg-[#040c07] space-y-0.5">
              <p className="text-[11px] text-[#7cb897] flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#00ff66]" /> SOLICITANTE
              </p>
              <p className="text-base font-bold text-[#e6fff0]">{selectedUser.nombre_completo}</p>
              <p className="text-xs text-[#00ff66]">
                DNI: {selectedUser.dni} · Área: {selectedUser.area_desc || 'Sin área'}
              </p>
            </div>
          </div>

          <div className="p-2.5 rounded border border-[#00ff66]/30 bg-[#040c07]/80 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
            <span className="text-[#7cb897] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#00ff66]" />
              Responsable IT asignado:
            </span>
            <strong className="text-[#00ff66]">
              {autoIt
                ? `${config?.default_responsable_it_nombre || 'Tótem Autoservicio'} (Automático)`
                : `${selectedIt?.nombre} ${selectedIt?.apellido}`}
            </strong>
          </div>

          {/* Observaciones rápidas opcionales */}
          <div className="space-y-2">
            <p className="text-[11px] text-[#7cb897]">OBSERVACIONES (OPCIONAL):</p>
            <div className="flex flex-wrap gap-2">
              {QUICK_LOAN_NOTES.map((chip) => {
                const active = observaciones === chip.value && !showNoteKeyboard;
                return (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => {
                      playTap();
                      setShowNoteKeyboard(false);
                      setObservaciones(chip.value);
                    }}
                    className={`px-3 py-2 rounded border text-xs sm:text-sm font-bold transition ${
                      active
                        ? 'border-[#00ff66] bg-[#00ff66] text-[#031209]'
                        : 'border-[#00ff66]/35 bg-[#040c07] text-[#e6fff0]'
                    }`}
                  >
                    {chip.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  playTap();
                  setShowNoteKeyboard((v) => !v);
                }}
                className={`px-3 py-2 rounded border text-xs sm:text-sm font-bold flex items-center gap-1.5 ${
                  showNoteKeyboard
                    ? 'border-[#00ff66] bg-[#00ff66]/20 text-[#00ff66]'
                    : 'border-[#00ff66]/35 bg-[#040c07] text-[#7cb897]'
                }`}
              >
                <Keyboard className="w-4 h-4" />
                <span>Nota manual</span>
              </button>
            </div>

            {showNoteKeyboard && (
              <div className="space-y-1.5 pt-1">
                <input
                  type="text"
                  value={observaciones}
                  onChange={(e) => setObservaciones(e.target.value)}
                  placeholder="Escribí una observación..."
                  className="totem-led-display w-full px-3.5 py-2 rounded text-sm sm:text-base focus:outline-none"
                />
                <TotemKeyboard
                  value={observaciones}
                  onChange={setObservaciones}
                  onSubmit={() => setShowNoteKeyboard(false)}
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
              handleSubmitConfirm();
            }}
            className="totem-btn totem-btn-solid-green w-full min-h-[64px] text-lg sm:text-xl"
          >
            <CheckCircle2 className="w-6 h-6" />
            <span>{submitting ? 'REGISTRANDO PRÉSTAMO...' : 'CONFIRMAR Y RETIRAR EQUIPO'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
