import QRCode from 'qrcode';

export function getItemQrValue(item) {
  if (!item) return '';
  if (item.lbl_activo && String(item.lbl_activo).trim()) {
    return String(item.lbl_activo).trim();
  }
  if (item.serie && String(item.serie).trim()) {
    return String(item.serie).trim();
  }
  return `ISEP-INV:${item.id}`;
}

export function getItemDisplayName(item) {
  if (!item) return '';
  return [item.fabricante, item.modelo].filter(Boolean).join(' ') || item.serie || `Equipo #${item.id}`;
}

export async function generateQrDataUrl(text, options = {}) {
  return QRCode.toDataURL(text, {
    width: options.width || 320,
    margin: options.margin ?? 2,
    errorCorrectionLevel: options.errorCorrectionLevel || 'M',
    color: {
      dark: '#000000',
      light: '#ffffff',
    },
  });
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function openQrPrintWindow(items) {
  if (!Array.isArray(items) || items.length === 0) return;

  const prepared = await Promise.all(
    items.map(async (item) => {
      const code = getItemQrValue(item);
      const dataUrl = await generateQrDataUrl(code, { width: 280, margin: 1 });
      return {
        id: item.id,
        code,
        dataUrl,
        categoria: item.categoria_desc || 'Equipo',
        nombre: getItemDisplayName(item),
        serie: item.serie || '',
        lbl_activo: item.lbl_activo || '',
      };
    })
  );

  const printWin = window.open('', '_blank', 'width=900,height=700');
  if (!printWin) {
    throw new Error('El navegador bloqueó la ventana emergente de impresión');
  }

  const cardsHtml = prepared
    .map(
      (entry) => `
      <div class="qr-label">
        <div class="qr-header">ISEP · SOPORTE IT</div>
        <img src="${entry.dataUrl}" alt="QR ${escapeHtml(entry.code)}" class="qr-img" />
        <div class="qr-cat">${escapeHtml(entry.categoria)}</div>
        <div class="qr-name">${escapeHtml(entry.nombre)}</div>
        <div class="qr-code">${escapeHtml(entry.code)}</div>
      </div>
    `
    )
    .join('');

  printWin.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Etiquetas QR - Inventario ISEP</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 16px;
      background: #ffffff;
      color: #000000;
      font-family: Arial, Helvetica, sans-serif;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
      padding-bottom: 12px;
      border-bottom: 1px solid #d1d5db;
    }
    .btn-print {
      background: #16a34a;
      color: #ffffff;
      border: none;
      padding: 8px 16px;
      border-radius: 6px;
      font-weight: bold;
      cursor: pointer;
    }
    .grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
      gap: 12px;
    }
    .qr-label {
      border: 1.5px solid #111827;
      border-radius: 6px;
      padding: 10px 8px;
      text-align: center;
      background: #ffffff;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .qr-header {
      font-size: 9px;
      font-weight: 700;
      letter-spacing: 0.08em;
      color: #111827;
      border-bottom: 1px solid #e5e7eb;
      padding-bottom: 4px;
      margin-bottom: 6px;
    }
    .qr-img {
      width: 140px;
      height: 140px;
      display: block;
      margin: 0 auto 6px;
    }
    .qr-cat {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      color: #374151;
    }
    .qr-name {
      font-size: 11px;
      font-weight: 600;
      color: #000000;
      margin: 2px 0 4px;
      word-break: break-word;
    }
    .qr-code {
      font-family: "Courier New", monospace;
      font-size: 11px;
      font-weight: 700;
      background: #f3f4f6;
      padding: 3px 6px;
      border-radius: 4px;
      display: inline-block;
      word-break: break-all;
    }
    @media print {
      body { padding: 6mm; }
      .toolbar { display: none; }
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <div>
      <strong>ISEP - Etiquetas QR de Inventario</strong> (${prepared.length} etiqueta/s)
    </div>
    <button class="btn-print" onclick="window.print()">Imprimir</button>
  </div>
  <div class="grid">${cardsHtml}</div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`);
  printWin.document.close();
}
