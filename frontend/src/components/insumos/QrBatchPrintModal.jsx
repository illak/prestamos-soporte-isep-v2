import { useEffect, useState } from 'react';
import { Printer, CheckSquare, Square } from 'lucide-react';
import { toast } from 'react-toastify';
import Modal from '../common/Modal';
import { getItemDisplayName, getItemQrValue, openQrPrintWindow } from '../../utils/qrHelper';

export default function QrBatchPrintModal({ isOpen, onClose, insumos = [] }) {
  const [selectedIds, setSelectedIds] = useState([]);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setSelectedIds(insumos.map((item) => item.id));
    }
  }, [isOpen, insumos]);

  const toggleId = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allSelected = insumos.length > 0 && selectedIds.length === insumos.length;

  const toggleAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(insumos.map((i) => i.id));
    }
  };

  const handlePrint = async () => {
    const selectedItems = insumos.filter((item) => selectedIds.includes(item.id));
    if (selectedItems.length === 0) {
      toast.warning('Seleccioná al menos un equipo para imprimir');
      return;
    }
    setPrinting(true);
    try {
      await openQrPrintWindow(selectedItems);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPrinting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Imprimir Planilla de Etiquetas QR" size="lg">
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-2 border-b border-gray-200 dark:border-gray-700">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            Seleccioná los equipos de la página actual para generar sus etiquetas QR imprimibles ({selectedIds.length} seleccionados).
          </p>
          <button
            type="button"
            onClick={toggleAll}
            className="btn btn-outline btn-sm self-start"
          >
            {allSelected ? <CheckSquare className="w-4 h-4 mr-1.5" /> : <Square className="w-4 h-4 mr-1.5" />}
            {allSelected ? 'Deseleccionar todos' : 'Seleccionar todos'}
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-gray-200 dark:divide-gray-700 border border-gray-200 dark:border-gray-700 rounded-lg">
          {insumos.length === 0 ? (
            <p className="p-4 text-sm text-gray-500 text-center">No hay equipos listados</p>
          ) : (
            insumos.map((item) => {
              const checked = selectedIds.includes(item.id);
              return (
                <label
                  key={item.id}
                  className="flex items-center justify-between px-4 py-2.5 cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleId(item.id)}
                      className="h-4 w-4 rounded border-gray-300 text-green-600 focus:ring-green-500"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                        {item.categoria_desc} — {getItemDisplayName(item)}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400">
                        Código QR: <span className="font-mono">{getItemQrValue(item)}</span>
                      </p>
                    </div>
                  </div>
                  <span className="text-xs px-2 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 ml-2">
                    {item.estado_desc}
                  </span>
                </label>
              );
            })
          )}
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <button type="button" onClick={onClose} className="btn btn-outline">
            Cancelar
          </button>
          <button
            type="button"
            onClick={handlePrint}
            disabled={printing || selectedIds.length === 0}
            className="btn btn-success"
          >
            <Printer className="w-4 h-4 mr-2" />
            {printing ? 'Generando...' : `Imprimir (${selectedIds.length})`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
