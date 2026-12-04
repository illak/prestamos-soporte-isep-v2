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
    <div className="space-y-2">
      <div className="grid grid-cols-3 gap-2">
        {DIGITS.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => handleDigit(d)}
            className="totem-key text-2xl min-h-[54px] sm:min-h-[58px]"
          >
            {d}
          </button>
        ))}

        <button
          type="button"
          onClick={handleClear}
          className="totem-key text-xs sm:text-sm text-[#ffb000] border-[#ffb000]/50 min-h-[54px] sm:min-h-[58px] gap-1"
        >
          <Eraser className="w-4 h-4" />
          <span>LIMPIAR</span>
        </button>

        <button
          type="button"
          onClick={() => handleDigit('0')}
          className="totem-key text-2xl min-h-[54px] sm:min-h-[58px]"
        >
          0
        </button>

        <button
          type="button"
          onClick={handleBackspace}
          className="totem-key text-xs sm:text-sm text-[#ff6b91] border-[#ff3366]/50 min-h-[54px] sm:min-h-[58px] gap-1"
        >
          <Delete className="w-4 h-4" />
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
          className="totem-btn totem-btn-solid-green w-full text-base sm:text-lg min-h-[56px]"
        >
          <Search className="w-5 h-5" />
          <span>{loading ? 'BUSCANDO...' : submitLabel}</span>
        </button>
      )}
    </div>
  );
}
