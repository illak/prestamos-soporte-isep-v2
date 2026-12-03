import { Delete, Eraser, Search } from 'lucide-react';
import { playTap } from '../../utils/totemSound';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export default function TotemNumpad({
  value,
  onChange,
  onSubmit,
  maxLength = 10,
  submitLabel = 'BUSCAR DNI',
  loading = false,
}) {
  const handleDigit = (digit) => {
    if (value.length >= maxLength) return;
    playTap();
    onChange(`${value}${digit}`);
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
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        {DIGITS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => handleDigit(d)}
            className="totem-key text-2xl sm:text-3xl min-h-[72px] sm:min-h-[80px]"
          >
            {d}
          </button>
        ))}

        <button
          type="button"
          onClick={handleClear}
          className="totem-key text-sm sm:text-base text-[#ffb000] border-[#ffb000]/50 min-h-[72px] sm:min-h-[80px] gap-1.5"
        >
          <Eraser className="w-5 h-5" />
          <span>LIMPIAR</span>
        </button>

        <button
          type="button"
          onClick={() => handleDigit('0')}
          className="totem-key text-2xl sm:text-3xl min-h-[72px] sm:min-h-[80px]"
        >
          0
        </button>

        <button
          type="button"
          onClick={handleBackspace}
          className="totem-key text-sm sm:text-base text-[#ff6b91] border-[#ff3366]/50 min-h-[72px] sm:min-h-[80px] gap-1.5"
        >
          <Delete className="w-5 h-5" />
          <span>BORRAR</span>
        </button>
      </div>

      {onSubmit && (
        <button
          type="button"
          onClick={() => {
            playTap();
            onSubmit();
          }}
          disabled={loading || !value.trim()}
          className="totem-btn totem-btn-solid-green w-full text-lg sm:text-xl min-h-[72px]"
        >
          <Search className="w-6 h-6" />
          <span>{loading ? 'BUSCANDO...' : submitLabel}</span>
        </button>
      )}
    </div>
  );
}
