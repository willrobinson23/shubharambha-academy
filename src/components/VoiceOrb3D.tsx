import { useEffect, useRef } from "react";
import "@google/model-viewer";
import { cn } from "@/lib/utils";

export type VoiceOrbPhase = "listening" | "thinking" | "speaking" | "paused";

interface VoiceOrb3DProps {
  phase: VoiceOrbPhase;
  className?: string;
}

interface OrbViewerElement extends HTMLElement {
  animationName?: string;
  play?: () => void;
  pause?: () => void;
}

export const VoiceOrb3D = ({ phase, className }: VoiceOrb3DProps) => {
  const viewerRef = useRef<OrbViewerElement | null>(null);

  useEffect(() => {
    const el = viewerRef.current;
    if (!el) return;

    const syncAnimation = () => {
      el.animationName = "VoiceOrbWeb";
      if (phase === "paused") {
        el.pause?.();
      } else {
        el.play?.();
      }
    };

    syncAnimation();
    el.addEventListener("load", syncAnimation);
    return () => {
      el.removeEventListener("load", syncAnimation);
    };
  }, [phase]);

  const rotationSpeed =
    phase === "thinking"
      ? "130deg"
      : phase === "speaking"
      ? "75deg"
      : phase === "listening"
      ? "35deg"
      : "0deg";

  return (
    <div
      className={cn(
        "relative flex items-center justify-center transition-transform duration-300 select-none",
        phase === "speaking" && "scale-105",
        phase === "listening" && "scale-100",
        phase === "paused" && "scale-95 opacity-75",
        className
      )}
    >
      {/* Subtle outer aura matching phase */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-4 rounded-full blur-2xl transition-all duration-500 pointer-events-none",
          phase === "listening" && "bg-sky-400/30 animate-pulse",
          phase === "thinking" && "bg-[#facc15]/35 animate-pulse",
          phase === "speaking" && "bg-[#1d4ed8]/40 animate-ping",
          phase === "paused" && "bg-slate-400/15"
        )}
      />

      <model-viewer
        ref={viewerRef as React.RefObject<HTMLElement>}
        src="/voice_orb.glb"
        alt="Mr. Shubhu Voice Orb"
        loading="eager"
        reveal="auto"
        animation-name="VoiceOrbWeb"
        autoplay
        auto-rotate={phase !== "paused"}
        rotation-per-second={rotationSpeed}
        camera-orbit="0deg 75deg auto"
        environment-image="neutral"
        interaction-prompt="none"
        shadow-intensity="0.3"
        style={{
          display: "block",
          width: "100%",
          height: "100%",
          maxWidth: "100%",
          backgroundColor: "transparent",
        }}
        className="pointer-events-none relative z-10"
      />
    </div>
  );
};
