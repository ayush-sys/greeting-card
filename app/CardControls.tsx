import { useEffect, useState, useRef } from "react";
import { Moon, Pause, Play, RotateCw, Sun } from "lucide-react";

export default function CardControls() {
  const audio = useRef<HTMLAudioElement>(null);
  const manual = useRef(false);
  const [dark, setDark] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const player = audio.current;
    if (!player) return;
    player.volume = 0.4;
    const fallback = new AbortController();

    function retry(event: Event) {
      if (
        event instanceof KeyboardEvent &&
        (event.repeat || event.metaKey || event.ctrlKey || event.altKey)
      )
        return;
      if (event.target instanceof Element && event.target.closest(".player"))
        return;
      fallback.abort();
      if (!manual.current) void player?.play().catch(() => {});
    }

    // Browsers that block audible autoplay require play() inside a user gesture.
    void player.play().catch((error) => {
      if (
        error.name !== "NotAllowedError" ||
        manual.current ||
        fallback.signal.aborted
      )
        return;
      document.addEventListener("click", retry, { signal: fallback.signal });
      document.addEventListener("keydown", retry, { signal: fallback.signal });
    });
    return () => fallback.abort();
  }, []);

  useEffect(() => {
    let mode = window.matchMedia("(prefers-color-scheme: dark)").matches;
    try {
      const saved = localStorage.getItem("card-theme");
      if (saved) mode = saved === "dark";
    } catch {
      // Private browsing may block storage.
    }
    setDark(mode);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    return () => document.documentElement.classList.remove("dark");
  }, [dark]);

  function toggleTheme() {
    setDark(!dark);
    try {
      localStorage.setItem("card-theme", dark ? "light" : "dark");
    } catch {
      // The toggle still works for this page.
    }
  }

  function toggleMusic() {
    const player = audio.current;
    if (!player) return;
    manual.current = true;
    if (!player.paused) {
      player.pause();
      return;
    }
    if (failed) {
      setFailed(false);
      player.load();
    }
    player.play().catch((error) => {
      if (error.name !== "AbortError") setFailed(true);
    });
  }

  const label = failed ? "Retry music" : playing ? "Pause music" : "Play music";
  return (
    <div className="card-controls" role="group" aria-label="Card controls">
      <audio
        ref={audio}
        src="/music"
        preload="none"
        loop
        onPlay={() => {
          setFailed(false);
          setPlaying(true);
        }}
        onPause={() => setPlaying(false)}
        onError={() => {
          setPlaying(false);
          setFailed(true);
        }}
      />
      <button
        type="button"
        className="player"
        onClick={toggleMusic}
        aria-label={label}
        title={label}
      >
        {failed ? (
          <RotateCw size={17} />
        ) : playing ? (
          <Pause size={17} fill="currentColor" />
        ) : (
          <Play size={17} fill="currentColor" />
        )}
        <span>Tum Se</span>
      </button>
      <button
        type="button"
        className="theme-toggle"
        aria-label="Dark mode"
        aria-pressed={dark}
        title={dark ? "Use light mode" : "Use dark mode"}
        onClick={toggleTheme}
      >
        {dark ? <Sun size={19} /> : <Moon size={19} />}
      </button>
      {failed && (
        <span role="status" className="music-error">
          Music unavailable. Tap to retry.
        </span>
      )}
    </div>
  );
}
