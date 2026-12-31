import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export type VoiceOrbPhase = "listening" | "thinking" | "speaking" | "interrupting" | "paused";

interface VoiceOrb3DProps {
  phase: VoiceOrbPhase;
  onInterruptComplete?: () => void;
  className?: string;
}

const ORB_VIDEO_SRC: Record<Exclude<VoiceOrbPhase, "paused">, string> = {
  listening: "/voice_orb_states/listening.mp4",
  thinking: "/voice_orb_states/thinking.mp4",
  speaking: "/voice_orb_states/talking.mp4",
  interrupting: "/voice_orb_states/interrupting.mp4",
};

export const VoiceOrb3D = ({ phase, onInterruptComplete, className }: VoiceOrb3DProps) => {
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});

  useEffect(() => {
    const activeKey = phase === "paused" ? "listening" : phase;

    for (const [key, vid] of Object.entries(videoRefs.current)) {
      if (!vid) continue;
      if (key === activeKey) {
        if (phase === "paused") {
          vid.pause();
        } else {
          if (key === "interrupting") {
            vid.currentTime = 0;
          }
          vid.play().catch(() => {});
        }
      } else {
        vid.pause();
      }
    }
  }, [phase]);

  const activeKey = phase === "paused" ? "listening" : phase;

  return (
    <div
      className={cn(
        "relative flex items-center justify-center transition-transform duration-300 select-none",
        phase === "paused" && "scale-95 opacity-70",
        className
      )}
    >
      {/* Subtle outer aura matching phase */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute inset-3 rounded-full blur-2xl transition-all duration-500 pointer-events-none",
          phase === "listening" && "bg-sky-400/30 animate-pulse",
          phase === "thinking" && "bg-[#facc15]/35 animate-pulse",
          phase === "speaking" && "bg-emerald-400/35 animate-pulse",
          phase === "interrupting" && "bg-rose-400/35 animate-ping",
          phase === "paused" && "bg-slate-400/15"
        )}
      />

      <div className="relative z-10 w-full h-full rounded-full overflow-hidden shadow-[0_22px_36px_-8px_rgba(16,42,107,0.42),0_8px_16px_-4px_rgba(120,85,10,0.28)] ring-2 ring-[#102a6b]/15 bg-black">
        {(Object.keys(ORB_VIDEO_SRC) as Array<Exclude<VoiceOrbPhase, "paused">>).map((key) => {
          const isInterrupt = key === "interrupting";
          const isActive = activeKey === key;
          return (
            <video
              key={key}
              ref={(el) => {
                videoRefs.current[key] = el;
              }}
              src={ORB_VIDEO_SRC[key]}
              preload="auto"
              autoPlay={isActive && phase !== "paused"}
              loop={!isInterrupt}
              muted
              playsInline
              onEnded={
                isInterrupt
                  ? () => {
                      if (phase === "interrupting") {
                        onInterruptComplete?.();
                      }
                    }
                  : undefined
              }
              className={cn(
                "absolute inset-0 w-full h-full object-cover transition-opacity duration-150 pointer-events-none",
                isActive ? "opacity-100" : "opacity-0"
              )}
            />
          );
        })}
      </div>

      {/* Cast ground shadow on the dim yellow surface */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute -bottom-3.5 left-1/2 -translate-x-1/2 h-4 w-[68%] rounded-full bg-[#715308]/30 blur-md transition-all duration-300 pointer-events-none",
          phase === "speaking" && "w-[74%] bg-[#715308]/35",
          phase === "paused" && "w-[60%] opacity-60"
        )}
      />
    </div>
  );
};
