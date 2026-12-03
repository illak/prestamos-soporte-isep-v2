import { Delete, CornerDownLeft, Space, Eraser } from 'lucide-react';
import { playTap } from '../../utils/totemSound';

const ROWS = [
  ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', '-'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M', ':', '.'],
];

export default function TotemKeyboard({
  value = '',
  onChange,
  onSubmit,
  submitLabel = 'ACEPTAR',
  maxLength = 60,
}) {
  const pushChar = (ch) => {
    if (value.length >= maxLength) return;
    playTap();
    onChange(`${value}${ch}`);
  };

  const handleBackspace = () => {
    if (!value.length) return;
    playTap();
    onChange(value.slice(0, -1));
  };

  const handleClear = () => {
    playTap();
    onChange('');
  };

  return (
    <div className="totem-panel p-2.5 sm:p-3 space-y-2 bg-[#040c07]">
      {ROWS.map((row, idx) => (
        <div key={idx} className="grid grid-cols-10 gap-1.5">
          {row.map((keyChar) => (
            <button
              key={keyChar}
              type="button"
              onClick={() => pushChar(keyChar)}
              className={`totem-key min-h-[50px] sm:min-h-[56px] text-base sm:text-lg ${
                idx === 3 && keyChar === '.' ? 'col-span-2' : ''
              }`}
            >
              {keyChar}
            </button>
          ))}
        </div>
      ))}

      <div className="grid grid-cols-12 gap-1.5 pt-1">
        <button
          type="button"
          onClick={handleClear}
          className="col-span-3 totem-key min-h-[54px] text-xs sm:text-sm text-[#ffb000] border-[#ffb000]/50 gap-1"
        >
          <Eraser className="w-4 h-4" />
          <span>LIMPIAR</span>
        </button>

        <button
          type="button"
          onClick={() => pushChar(' ')}
          className="col-span-4 totem-key min-h-[54px] text-xs sm:text-sm gap-1"
        >
          <Space className="w-4 h-4" />
          <span>ESPACIO</span>
        </button>

        <button
          type="button"
          onClick={handleBackspace}
          className="col-span-2 totem-key min-h-[54px] text-xs sm:text-sm text-[#ff6b91] border-[#ff3366]/50"
          aria-label="Borrar"
        >
          <Delete className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => {
            playTap();
            if (onSubmit) onSubmit();
          }}
          className="col-span-3 totem-btn totem-btn-solid-green min-h-[54px] text-xs sm:text-sm px-2"
        >
          <CornerDownLeft className="w-4 h-4" />
          <span>{submitLabel}</span>
        </button>
      </div>
    </div>
  );
}
