export default function VolumeSlider({ value, onChange }) {
  return (
    <input
      type="range"
      min="0"
      max="1"
      step="0.01"
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      aria-label="Volume"
      className="volume flex-1 min-w-0"
      style={{ "--fill": `${value * 100}%` }}
    />
  );
}
