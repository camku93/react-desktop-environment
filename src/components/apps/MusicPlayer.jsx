import { useEffect, useState } from "react";
import { SONGS } from "../../data/songs.js";
import { ICONS } from "../../data/apps.js";
import Icon from "../Icon.jsx";
import { music, useMusic, formatTime } from "../../music.js";

let mounted = 0;

export default function MusicPlayer({ compact = false }) {
  const { index, playing, current, duration, volume } = useMusic();
  const [lyricsOpen, setLyricsOpen] = useState(null);

  useEffect(() => {
    mounted++;
    return () => {
      mounted--;
      setTimeout(() => mounted === 0 && music.stop(), 0);
    };
  }, []);

  if (!SONGS.length) return <div className="p-2 font-mono text-sm text-ui-500">No songs yet.</div>;

  const play = () => music.play();
  const pause = () => music.pause();
  const skip = (step) => (step > 0 ? music.next() : music.prev());

  const selectSong = (i) => {
    if (i === index && playing) return pause();
    music.play(i);
  };

  const seek = (e) => music.seek(e.nativeEvent.offsetX / e.currentTarget.clientWidth);
  const changeVolume = (e) => music.setVolume(Number(e.target.value));
  const time = { current, duration };

  const pct = (time.current / time.duration) * 100 || 0;
  const smallText = compact ? "text-sm" : "text-[length:calc(10px*var(--type-scale))]";

  const cover = (
    <div
      className={`flex ${compact ? "w-24 h-24" : "w-20 h-20"} rounded-full shadow-[0_0_8px_2px_rgba(0,0,0,0.5)] animate-spin-vinyl`}
      style={{ animationPlayState: playing ? "running" : "paused" }}
    >
      <Icon icon={ICONS.disc} size={compact ? "6rem" : "5rem"} />
    </div>
  );

  const title = (
    <p
      className={`text-ui-200 text-sm font-bold font-mono flex-1 min-w-0 ${compact ? "break-words leading-snug" : "truncate"}`}
    >
      &gt; {SONGS[index].title}
    </p>
  );

  const volumeControl = (
    <div className="flex items-center gap-1 shrink-0">
      <i className="fas fa-volume-down text-ui-600 text-[length:calc(9px*var(--type-scale))]" />
      <input
        type="range"
        min="0"
        max="1"
        step="0.01"
        value={volume}
        onChange={changeVolume}
        className="w-16 cursor-pointer"
        style={{
          background: `linear-gradient(to right, color-mix(in srgb, var(--color-accent-500) 70%, transparent) ${volume * 100}%, color-mix(in srgb, var(--color-accent-500) 20%, transparent) ${volume * 100}%)`,
        }}
      />
    </div>
  );

  const progress = (
    <>
      <div onClick={seek} className="w-full h-1 bg-black border border-ui-500/50 rounded cursor-pointer">
        <div className="h-full bg-accent-500 rounded transition-all duration-100 pointer-events-none" style={{ width: `${pct}%` }} />
      </div>
      <div className={`flex justify-between text-ui-600 font-mono ${smallText}`}>
        <span>{formatTime(time.current)}</span>
        <span>{formatTime(time.duration)}</span>
      </div>
    </>
  );

  const controls = (
    <div className={`flex items-center justify-center gap-6 ${compact ? "" : "-mt-1"}`}>
      <button onClick={() => skip(-1)} className="text-ui-400 hover:text-ui-200 text-base transition">
        <i className="fas fa-backward" />
      </button>
      <button onClick={() => (playing ? pause() : play())} className="text-ui-300 hover:text-white text-2xl transition">
        <i className={`fas ${playing ? "fa-pause" : "fa-play"}`} />
      </button>
      <button onClick={() => skip(1)} className="text-ui-400 hover:text-ui-200 text-base transition">
        <i className="fas fa-forward" />
      </button>
    </div>
  );

  const pill = `text-ui-600 ${smallText} hover:text-ui-300 border border-ui-800/50 hover:border-accent-500 px-1.5 py-0.5 transition`;

  const songList = (
    <div className="border-t border-ui-900/50 pt-2 flex flex-col gap-0.5 select-text">
      {SONGS.map((song, i) => {
        const active = i === index;
        const showLyrics = lyricsOpen === i;
        return (
          <div
            key={song.file}
            className={`border transition ${active ? "bg-accent-900/30 border-ui-700/50" : "border-transparent hover:border-accent-800/40"}`}
          >
            <div
              onClick={() => window.getSelection().isCollapsed && selectSong(i)}
              className="flex items-center justify-between px-2 py-1 cursor-pointer hover:bg-accent-900/30 transition group"
            >
              <span className={`text-sm font-mono group-hover:text-ui-100 transition ${active ? "text-ui-100" : "text-ui-300"}`}>
                {song.title}
              </span>
              <div className="flex items-center gap-1 ml-2 shrink-0 select-none">
                {song.lyrics && (
                  <button
                    className={`${pill} ${showLyrics ? "text-ui-200! border-ui-500!" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setLyricsOpen(showLyrics ? null : i);
                    }}
                  >
                    Lyrics
                  </button>
                )}
                <a href={song.file} download onClick={(e) => e.stopPropagation()} className={pill} title="Download">
                  <i className="fas fa-download" />
                </a>
              </div>
            </div>
            <div className={`grid transition-[grid-template-rows] duration-300 ease-out ${showLyrics ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
              <div className={`overflow-hidden ${showLyrics ? "" : "select-none"}`}>
                <div className={`mx-2 mb-2 mt-1 bg-black/90 border border-ui-800/50 shadow-[inset_0_0_12px_rgba(0,0,0,0.8)] px-3 py-2 font-mono text-sm leading-relaxed text-ui-300 whitespace-pre-wrap ${compact ? "" : "max-h-56 overflow-y-auto term-scroll"}`}>
                  {song.lyrics}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div
      className={`relative flex flex-col gap-3 p-4 border border-ui-500/30 shadow-[0_0_15px_rgba(0,0,0,0.5)] overflow-y-auto term-scroll ${
        compact ? "h-full" : "flex-1 min-h-0"
      }`}
    >
      <div className="flex flex-col gap-3 select-none">
        {compact ? (
          <>
            <div className="flex justify-center">{cover}</div>
            <div className="flex items-center gap-2">
              {title}
              {volumeControl}
            </div>
            <div className="flex flex-col gap-1">{progress}</div>
          </>
        ) : (
          <div className="flex items-center gap-4 w-full">
            <div className="relative w-20 h-20 shrink-0">{cover}</div>
            <div className="flex flex-col gap-2 flex-1 min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                {title}
                {volumeControl}
              </div>
              {progress}
            </div>
          </div>
        )}
        {controls}
      </div>
      {songList}
    </div>
  );
}
