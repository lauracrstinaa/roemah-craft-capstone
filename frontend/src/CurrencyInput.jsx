export function CurrencyInput({ value, onChange, className = '', ...rest }) {
  const shown = value ? Number(value).toLocaleString('id-ID') : '';
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-plum-500">Rp</span>
      <input
        inputMode="numeric"
        className={`input pl-10 text-right ${className}`}
        value={shown}
        placeholder="0"
        onChange={(e) => {
          const d = e.target.value.replace(/\D/g, '');
          onChange(d ? Number(d) : '');
        }}
        {...rest}
      />
    </div>
  );
}
