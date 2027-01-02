import { useCallback, useEffect, useRef, useState } from "react";
import { BrandLogo } from "./BrandLogo";

/**
 * 3-second intro video splash that masks initial Three.js + GLB loading
 * and cross-fades smoothly into the Lobby.
 */
export function IntroSplash({ onDone }: { onDone: () => void }) {
  const [fading, setFading] = useState(false);
  const [isPortrait] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(orientation: portrait)").matches,
  );
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const finish = useCallback(() => {
    setFading((already) => {
      if (already) return true;
      setTimeout(onDone, 420);
      return true;
    });
  }, [onDone]);

  const tryPlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    v.defaultMuted = true;
    v.muted = true;
    v.playsInline = true;
    v.setAttribute("muted", "");
    v.setAttribute("playsinline", "");
    if (v.paused) {
      v.play().catch(() => {
        // Fallback if browser blocks autoplay (e.g. Low Power Mode)
      });
    }
  }, []);

  useEffect(() => {
    const v = videoRef.current;
    if (v) {
      v.currentTime = 0;
      v.load();
      tryPlay();
    }

    // Safety fallback in case video stalls on slow connections
    const safety = setTimeout(finish, 6500);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === " " || e.key === "Enter") {
        finish();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(safety);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [finish, tryPlay]);

  return (
    <div
      onClick={finish}
      className={`fixed inset-0 z-[60] flex items-center justify-center bg-hud-ocean transition-opacity duration-400 ${
        fading ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <video
        ref={videoRef}
        autoPlay
        muted
        playsInline
        preload="auto"
        poster={
          isPortrait
            ? "/intro/intro_portrait_poster.webp"
            : "/intro/intro_poster.webp"
        }
        onLoadedData={tryPlay}
        onCanPlay={tryPlay}
        onEnded={finish}
        onError={finish}
        className="h-full w-full object-cover"
      >
        <source
          src={
            isPortrait ? "/intro/intro_portrait.mp4" : "/intro/intro.mp4"
          }
          type="video/mp4"
        />
        <source
          src={
            isPortrait ? "/intro/intro_portrait.webm" : "/intro/intro.webm"
          }
          type="video/webm"
        />
      </video>

      {/* Subtle title watermark (kept clear above Saltar button on mobile) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-[max(4.5rem,calc(env(safe-area-inset-bottom)+3.75rem))] flex items-center justify-center gap-2.5 sm:bottom-[max(2rem,env(safe-area-inset-bottom))] sm:gap-3">
        <BrandLogo className="h-8 w-8 shrink-0 text-hud-gold drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)] sm:h-11 sm:w-11" />
        <span className="font-display text-2xl font-extrabold tracking-[0.16em] text-hud-ivory uppercase drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)] sm:text-4xl sm:tracking-[0.18em]">
          CATANLAND
        </span>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          finish();
        }}
        className="hud-btn absolute right-[max(1rem,env(safe-area-inset-right))] bottom-[max(1rem,env(safe-area-inset-bottom))] cursor-pointer px-3.5 py-1.5 text-xs opacity-85 hover:opacity-100"
      >
        Saltar →
      </button>
    </div>
  );
}
