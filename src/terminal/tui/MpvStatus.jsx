import { useMusic, formatTime } from "../../music.js";

export default function MpvStatus() {
  const { current, duration, playing } = useMusic();
  const pct = duration ? Math.round((current / duration) * 100) : 0;
  return (
    <span className="text-ui-400">
      {playing ? "" : "(Paused) "}A: {formatTime(current)} / {formatTime(duration)} ({pct}%)
      <span className="text-ui-700">  ctrl+c to quit</span>
    </span>
  );
}
