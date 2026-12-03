import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import {
  ExternalLink,
  Monitor,
  QrCode,
  RefreshCw,
  Save,
  ScanLine,
  Send,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { totemApi } from '../services/api';

export default function TotemConfigPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [simulating, setSimulating] = useState(false);

  const [config, setConfig] = useState({
    auto_responsable_it: true,
    default_responsable_it_id: '',
    inactividad_segundos: 60,
    permitir_busqueda_nombre: true,
  });
  const [soporteIt, setSoporteIt] = useState([]);
  const [sseClients, setSseClients] = useState(0);
  const [simCode, setSimCode] = useState('LNV-T14-001');

  const fetchConfig = async () => {
    setLoading(true);
    try {
      const res = await totemApi.getConfig();
      if (res.success && res.data) {
        setConfig({
          auto_responsable_it: res.data.config.auto_responsable_it,
          default_responsable_it_id: res.data.config.default_responsable_it_id
            ? String(res.data.config.default_responsable_it_id)
            : '',
          inactividad_segundos: res.data.config.inactividad_segundos,
          permitir_busqueda_nombre: res.data.config.permitir_busqueda_nombre,
        });
        setSoporteIt(res.data.soporte_it || []);
        setSseClients(res.data.sse_clients || 0);
      }
    } catch (err) {
      toast.error('Error al cargar configuración del tótem: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConfig();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await totemApi.updateConfig({
        auto_responsable_it: config.auto_responsable_it,
        default_responsable_it_id: config.default_responsable_it_id
          ? parseInt(config.default_responsable_it_id, 10)
          : null,
        inactividad_segundos: parseInt(config.inactividad_segundos, 10) || 60,
        permitir_busqueda_nombre: config.permitir_busqueda_nombre,
      });
      if (res.success) {
        toast.success('Configuración del tótem guardada');
        setSseClients(res.data.sse_clients || 0);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSimulateScan = async (e) => {
    e.preventDefault();
    if (!simCode.trim()) return;
    setSimulating(true);
    try {
      const res = await totemApi.simulateScan(simCode.trim(), 'admin-simulador');
      const foundText = res.lookup
        ? `Equipo encontrado (${res.lookup.item.categoria_desc})`
        : 'Código no registrado en inventario';
      toast.success(`Escaneo enviado a ${res.broadcastedTo} pantalla(s). ${foundText}`);
      setSseClients(res.broadcastedTo);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <QrCode className="w-7 h-7 text-green-500" />
            Configuración del Tótem Táctil
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Administrá el modo autoservicio, la asignación automática de responsable IT y probá el escáner USB.
          </p>
        </div>

        <a
          href="/totem"
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-success py-2.5 px-4 shadow-md"
        >
          <Monitor className="w-5 h-5 mr-2" />
          Abrir Vista Tótem
          <ExternalLink className="w-4 h-4 ml-2" />
        </a>
      </div>

      {/* Estado en vivo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="card flex items-center justify-between">
          <div>
            <p className="text-sm text-gray-500 dark:text-gray-400">Pantallas Tótem conectadas (SSE)</p>
            <p className="text-3xl font-bold text-green-600 dark:text-green-400 mt-1">{sseClients}</p>
          </div>
          <button
            type="button"
            onClick={fetchConfig}
            className="btn btn-outline btn-sm"
            title="Actualizar estado"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <div className="card">
          <p className="text-sm text-gray-500 dark:text-gray-400">URL del Modo Kiosko</p>
          <p className="text-base font-mono font-semibold text-gray-900 dark:text-green-400 mt-1 break-all">
            {window.location.origin}/totem
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Escucha automáticamente teclado HID y eventos del daemon USB.
          </p>
        </div>
      </div>

      {/* Formulario de configuración */}
      <form onSubmit={handleSave} className="card space-y-6">
        <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-700 pb-3">
          <ShieldCheck className="w-5 h-5 text-green-500" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Flujo de Préstamo y Responsable IT
          </h2>
        </div>

        <div className="flex items-start justify-between gap-4 p-4 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
          <div>
            <label
              htmlFor="auto_responsable_it"
              className="text-base font-semibold text-gray-900 dark:text-white cursor-pointer"
            >
              Asignación automática de Responsable IT
            </label>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              <strong>Activado:</strong> agiliza el retiro asignando automáticamente el usuario configurado abajo sin pedir selección en pantalla.
              <br />
              <strong>Desactivado:</strong> obliga a seleccionar manualmente qué técnico de Soporte IT autoriza cada préstamo en el tótem.
            </p>
          </div>
          <input
            id="auto_responsable_it"
            type="checkbox"
            checked={config.auto_responsable_it}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, auto_responsable_it: e.target.checked }))
            }
            className="h-6 w-6 rounded border-gray-300 text-green-600 focus:ring-green-500 mt-1 cursor-pointer shrink-0"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">Responsable IT por defecto (modo automático)</label>
            <select
              value={config.default_responsable_it_id}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, default_responsable_it_id: e.target.value }))
              }
              disabled={!config.auto_responsable_it}
              className="input"
            >
              <option value="">Seleccionar responsable IT...</option>
              {soporteIt.map((it) => (
                <option key={it.id} value={it.id}>
                  {it.nombre} {it.apellido} ({it.mail})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="label">Tiempo de inactividad (segundos)</label>
            <input
              type="number"
              min={15}
              max={600}
              value={config.inactividad_segundos}
              onChange={(e) =>
                setConfig((prev) => ({ ...prev, inactividad_segundos: e.target.value }))
              }
              className="input"
            />
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Entre 15 y 600 segundos antes de volver automáticamente a la pantalla de escaneo.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 p-4 rounded-lg bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-700">
          <div>
            <label
              htmlFor="permitir_busqueda_nombre"
              className="text-sm font-semibold text-gray-900 dark:text-white cursor-pointer"
            >
              Permitir búsqueda por Nombre, Apellido o Área en el tótem
            </label>
            <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
              Además del teclado numérico de DNI, habilita una pestaña táctil para buscar personas por nombre o área.
            </p>
          </div>
          <input
            id="permitir_busqueda_nombre"
            type="checkbox"
            checked={config.permitir_busqueda_nombre}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, permitir_busqueda_nombre: e.target.checked }))
            }
            className="h-5 w-5 rounded border-gray-300 text-green-600 focus:ring-green-500 cursor-pointer shrink-0"
          />
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving || loading} className="btn btn-success">
            <Save className="w-4 h-4 mr-2" />
            {saving ? 'Guardando...' : 'Guardar Configuración'}
          </button>
        </div>
      </form>

      {/* Simulador de Escaneo USB */}
      <form onSubmit={handleSimulateScan} className="card space-y-4">
        <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-700 pb-3">
          <ScanLine className="w-5 h-5 text-green-500" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Simulador de Escaneo USB (SSE)
          </h2>
        </div>

        <p className="text-sm text-gray-600 dark:text-gray-400">
          Abrí <code>/totem</code> en otra ventana o pantalla y enviá un código desde aquí para probar la apertura automática sin lector físico.
        </p>

        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={simCode}
            onChange={(e) => setSimCode(e.target.value)}
            placeholder="Ej: LNV-T14-001, ISEP-INV:2 o etiqueta de activo"
            className="input flex-1 font-mono"
          />
          <button type="submit" disabled={simulating} className="btn btn-primary">
            <Send className="w-4 h-4 mr-2" />
            {simulating ? 'Enviando...' : 'Simular Escaneo'}
          </button>
        </div>

        <div className="text-xs text-gray-500 dark:text-gray-400 bg-gray-50 dark:bg-gray-900/50 p-3 rounded border border-gray-200 dark:border-gray-700 flex items-start gap-2">
          <Terminal className="w-4 h-4 text-green-500 shrink-0 mt-0.5" />
          <div>
            Para lectores conectados por puerto serial o <code>evdev</code> sin foco de navegador, ejecutá el servicio incluido en{' '}
            <code>scanner-daemon/index.js</code>.
          </div>
        </div>
      </form>
    </div>
  );
}
