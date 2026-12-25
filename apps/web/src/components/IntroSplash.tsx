import { useCallback, useEffect, useRef, useState } from "react";
import { BrandLogo } from "./BrandLogo";

/**
 * 3-second intro video splash that masks initial Three.js + GLB loading
 * and cross-fades smoothly into the Lobby.
 */
export function IntroSplash({ onDone }: { onDone: () => void }) {
  const [fading, setFading] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const finish = useCallback(() => {
    setFading((already) => {
      if (already) return true;
      setTimeout(onDone, 420);
      return true;
    });
  }, [onDone]);

  useEffect(() => {
    const v = videoRef.current;
    if (v) {
      v.muted = true;
      v.play().catch(() => {
        // Fallback if browser blocks autoplay
      });
    }

    // Safety fallback in case video stalls
    const safety = setTimeout(finish, 4800);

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
  }, [finish]);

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
        poster="/intro/intro_poster.webp"
        onEnded={finish}
        onError={finish}
        className="h-full w-full object-cover"
      >
        <source src="/intro/intro.webm" type="video/webm" />
        <source src="/intro/intro.mp4" type="video/mp4" />
      </video>

      {/* Subtle title watermark */}
      <div className="pointer-events-none absolute inset-x-0 bottom-8 flex items-center justify-center gap-3">
        <BrandLogo className="h-9 w-9 shrink-0 text-hud-gold drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)] sm:h-11 sm:w-11" />
        <span className="font-display text-3xl font-extrabold tracking-[0.18em] text-hud-ivory uppercase drop-shadow-[0_4px_14px_rgba(0,0,0,0.85)] sm:text-4xl">
          CATANLAND
        </span>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          finish();
        }}
        className="hud-btn absolute right-4 bottom-4 cursor-pointer px-3.5 py-1.5 text-xs opacity-85 hover:opacity-100"
      >
        Saltar →
      </button>
    </div>
  );
}
