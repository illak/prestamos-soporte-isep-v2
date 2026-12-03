import { useState, useRef } from 'react';
import { toast } from 'react-toastify';
import { Upload, FileText, AlertCircle, XCircle, Download } from 'lucide-react';
import Modal from '../common/Modal';
import { insumosApi } from '../../services/api';

const INVENTARIO_TEMPLATE_CSV = [
  'categoria,tipo,condicion,fabricante,modelo,serie,lbl_activo,ubicacion,notas',
  'Notebook,Activo,Entregable,Lenovo,ThinkPad T14,LNV-T14-010,ACT-NB-010,Depósito Central,Intel i5 16GB RAM',
  'Mouse,Accesorio,Entregable,Logitech,M185,,ACT-MS-010,Depósito Central,Inalámbrico USB',
].join('\n');

function downloadTemplate(content, filename) {
  const blob = new Blob(['\ufeff' + content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function InsumoImport({ isOpen, onClose, onSuccess }) {
  const [file, setFile] = useState(null);
  const [modoConflicto, setModoConflicto] = useState('saltar');
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState(null);
  const fileInputRef = useRef(null);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (!selectedFile.name.endsWith('.csv')) {
        toast.error('Solo se permiten archivos CSV');
        return;
      }
      setFile(selectedFile);
      setResult(null);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      if (!droppedFile.name.endsWith('.csv')) {
        toast.error('Solo se permiten archivos CSV');
        return;
      }
      setFile(droppedFile);
      setResult(null);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleImport = async () => {
    if (!file) {
      toast.error('Seleccione un archivo');
      return;
    }

    setImporting(true);
    try {
      const response = await insumosApi.import(file, modoConflicto);
      setResult(response);
      if (response.resumen.procesados > 0) {
        toast.success(`Se importaron ${response.resumen.procesados} insumo(s)`);
      }
      if (response.resumen.errores > 0) {
        toast.warning(`${response.resumen.errores} registro(s) con errores`);
      }
    } catch (error) {
      toast.error('Error al importar: ' + error.message);
    } finally {
      setImporting(false);
    }
  };

  const handleClose = () => {
    setFile(null);
    setResult(null);
    if (result && result.resumen.procesados > 0) {
      onSuccess();
    } else {
      onClose();
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Importar Insumos" size="lg">
      <div className="space-y-4">
        {/* Formato esperado */}
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-2">
            <h4 className="font-medium text-blue-800 dark:text-blue-300">Formato CSV esperado:</h4>
            <button
              type="button"
              onClick={() => downloadTemplate(INVENTARIO_TEMPLATE_CSV, 'plantilla-inventario.csv')}
              className="btn btn-outline btn-sm self-start sm:self-auto"
            >
              <Download className="w-4 h-4 mr-1.5" />
              Descargar plantilla CSV
            </button>
          </div>
          <code className="text-xs sm:text-sm text-blue-700 dark:text-blue-200 block bg-blue-100 dark:bg-blue-950/60 p-2 rounded overflow-x-auto">
            categoria,tipo,condicion,fabricante,modelo,serie,lbl_activo,ubicacion,notas
          </code>
          <p className="text-xs sm:text-sm text-blue-700 dark:text-blue-300 mt-2">
            Solo <strong>categoria</strong> es obligatoria. <strong>condicion</strong> por defecto es <code>Entregable</code> (también puede ser <code>Asignable</code>). Los campos <code>lbl_activo</code> y <code>serie</code> identifican el código QR del equipo en el tótem. También se aceptan los alias heredados (<code>tipologia</code>, <code>nombre</code>, <code>numero_serie</code>, <code>observaciones</code>).
          </p>
        </div>

        {/* File drop zone */}
        <div
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
            file
              ? 'border-green-300 bg-green-50 dark:border-green-700 dark:bg-green-900/20'
              : 'border-gray-300 dark:border-gray-600 hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-gray-700/40'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            className="hidden"
          />
          {file ? (
            <div className="flex items-center justify-center gap-2 text-green-700 dark:text-green-400">
              <FileText className="w-8 h-8" />
              <span className="font-medium">{file.name}</span>
            </div>
          ) : (
            <div className="text-gray-500 dark:text-gray-400">
              <Upload className="w-12 h-12 mx-auto mb-2 text-gray-400" />
              <p>Arrastra un archivo CSV aquí o haz clic para seleccionar</p>
            </div>
          )}
        </div>

        {/* Modo conflicto */}
        <div>
          <label className="label">Manejo de duplicados (por número de serie)</label>
          <select
            value={modoConflicto}
            onChange={(e) => setModoConflicto(e.target.value)}
            className="input"
          >
            <option value="saltar">Saltar registros duplicados</option>
            <option value="actualizar">Actualizar registros existentes</option>
            <option value="cancelar">Cancelar si hay duplicados</option>
          </select>
        </div>

        {/* Resultados */}
        {result && (
          <div className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 space-y-3">
            <h4 className="font-medium text-gray-900 dark:text-white">Resultado de la importación:</h4>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="text-center p-3 bg-gray-50 dark:bg-gray-700/50 rounded">
                <p className="text-2xl font-bold text-gray-700 dark:text-gray-200">{result.resumen.total}</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">Total</p>
              </div>
              <div className="text-center p-3 bg-green-50 dark:bg-green-900/20 rounded">
                <p className="text-2xl font-bold text-green-700 dark:text-green-400">{result.resumen.procesados}</p>
                <p className="text-sm text-green-600 dark:text-green-300">Procesados</p>
              </div>
              <div className="text-center p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded">
                <p className="text-2xl font-bold text-yellow-700 dark:text-yellow-400">{result.resumen.saltados}</p>
                <p className="text-sm text-yellow-600 dark:text-yellow-300">Saltados</p>
              </div>
              <div className="text-center p-3 bg-red-50 dark:bg-red-900/20 rounded">
                <p className="text-2xl font-bold text-red-700 dark:text-red-400">{result.resumen.errores}</p>
                <p className="text-sm text-red-600 dark:text-red-300">Errores</p>
              </div>
            </div>

            {result.detalles.errores.length > 0 && (
              <div className="mt-4">
                <h5 className="font-medium text-red-700 dark:text-red-400 mb-2 flex items-center gap-1">
                  <XCircle className="w-4 h-4" />
                  Errores:
                </h5>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {result.detalles.errores.map((err, idx) => (
                    <p key={idx} className="text-sm text-red-600 dark:text-red-300 bg-red-50 dark:bg-red-900/20 p-2 rounded">
                      Línea {err.linea}: {err.error}
                    </p>
                  ))}
                </div>
              </div>
            )}

            {result.detalles.saltados.length > 0 && (
              <div className="mt-4">
                <h5 className="font-medium text-yellow-700 dark:text-yellow-400 mb-2 flex items-center gap-1">
                  <AlertCircle className="w-4 h-4" />
                  Saltados:
                </h5>
                <div className="max-h-40 overflow-y-auto space-y-1">
                  {result.detalles.saltados.map((item, idx) => (
                    <p key={idx} className="text-sm text-yellow-700 dark:text-yellow-300 bg-yellow-50 dark:bg-yellow-900/20 p-2 rounded">
                      Línea {item.linea}: {item.motivo}
                    </p>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
          <button
            type="button"
            onClick={handleClose}
            className="btn btn-outline"
          >
            {result ? 'Cerrar' : 'Cancelar'}
          </button>
          {!result && (
            <button
              type="button"
              onClick={handleImport}
              disabled={!file || importing}
              className="btn btn-primary"
            >
              {importing ? 'Importando...' : 'Importar'}
            </button>
          )}
        </div>
      </div>
    </Modal>
  );
}
