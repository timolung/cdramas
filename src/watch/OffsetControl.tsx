type Props = {
  value: number;
  onChange: (next: number) => void;
  onCommit: (next: number) => void;
};

const STEP = 0.5;

export function OffsetControl({ value, onChange, onCommit }: Props) {
  function step(delta: number) {
    const next = Math.round((value + delta) * 2) / 2;
    onChange(next);
    onCommit(next);
  }

  return (
    <div className="flex items-center gap-2 text-sm text-text-muted">
      <span>subtitle offset</span>
      <button
        type="button"
        onClick={() => step(-STEP)}
        className="rounded border border-border px-2 py-1 text-text hover:border-border-hover"
        aria-label="Shift subtitles earlier"
      >
        −
      </button>
      <input
        type="number"
        step={STEP}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onBlur={(e) => onCommit(Number(e.target.value))}
        className="w-16 rounded border border-border bg-bg px-2 py-1 text-right text-text outline-none focus:border-accent"
      />
      <span>s</span>
      <button
        type="button"
        onClick={() => step(STEP)}
        className="rounded border border-border px-2 py-1 text-text hover:border-border-hover"
        aria-label="Shift subtitles later"
      >
        +
      </button>
    </div>
  );
}
