import { useEffect, useState } from 'react';
import { Download, Printer, QrCode, Copy, Check } from 'lucide-react';
import { toast } from 'react-toastify';
import Modal from '../common/Modal';
import {
  generateQrDataUrl,
  getItemDisplayName,
  getItemQrValue,
  openQrPrintWindow,
} from '../../utils/qrHelper';

export default function QrModal({ isOpen, onClose, insumo }) {
  const [qrUrl, setQrUrl] = useState('');
  const [copied, setCopied] = useState(false);
  const [printing, setPrinting] = useState(false);

  const qrValue = getItemQrValue(insumo);
  const displayName = getItemDisplayName(insumo);

  useEffect(() => {
    if (!isOpen || !insumo) return;
    let cancelled = false;
    generateQrDataUrl(qrValue, { width: 320, margin: 2 })
      .then((url) => {
        if (!cancelled) setQrUrl(url);
      })
      .catch((err) => {
        toast.error('Error al generar QR: ' + err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, insumo, qrValue]);

  if (!insumo) return null;

  const handleDownload = () => {
    if (!qrUrl) return;
    const link = document.createElement('a');
    link.href = qrUrl;
    const safeName = qrValue.replace(/[^a-zA-Z0-9_-]/g, '_');
    link.download = `QR-${safeName}.png`;
    link.click();
  };

  const handlePrint = async () => {
    setPrinting(true);
    try {
      await openQrPrintWindow([insumo]);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setPrinting(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(qrValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.info(`Código: ${qrValue}`);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Código QR del Equipo" size="sm">
      <div className="flex flex-col items-center text-center space-y-4">
        <div className="w-full bg-gray-50 dark:bg-gray-900/60 border border-gray-200 dark:border-gray-700 rounded-lg p-3">
          <p className="text-xs uppercase tracking-wider text-gray-500 dark:text-gray-400 font-semibold">
            {insumo.categoria_desc || 'Equipo'}
          </p>
          <p className="text-base font-bold text-gray-900 dark:text-white mt-0.5">
            {displayName}
          </p>
          {insumo.serie && (
            <p className="text-xs text-gray-500 dark:text-gray-400">S/N: {insumo.serie}</p>
          )}
        </div>

        <div className="bg-white p-4 rounded-xl border-2 border-gray-200 shadow-sm">
          {qrUrl ? (
            <img src={qrUrl} alt={`QR ${qrValue}`} className="w-56 h-56" />
          ) : (
            <div className="w-56 h-56 flex items-center justify-center text-gray-400">
              <QrCode className="w-12 h-12 animate-pulse" />
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 bg-gray-100 dark:bg-gray-700/60 px-3 py-1.5 rounded-lg">
          <code className="text-sm font-mono font-semibold text-gray-800 dark:text-green-400">
            {qrValue}
          </code>
          <button
            type="button"
            onClick={handleCopy}
            className="p-1 text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-white"
            title="Copiar código"
          >
            {copied ? <Check className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
          </button>
        </div>

        <p className="text-xs text-gray-500 dark:text-gray-400">
          Al escanear este QR en el tótem se abrirá automáticamente la ficha del equipo.
        </p>

        <div className="flex w-full gap-3 pt-2">
          <button
            type="button"
            onClick={handleDownload}
            disabled={!qrUrl}
            className="btn btn-outline flex-1"
          >
            <Download className="w-4 h-4 mr-2" />
            Descargar PNG
          </button>
          <button
            type="button"
            onClick={handlePrint}
            disabled={printing}
            className="btn btn-success flex-1"
          >
            <Printer className="w-4 h-4 mr-2" />
            {printing ? 'Abriendo...' : 'Imprimir Etiqueta'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
