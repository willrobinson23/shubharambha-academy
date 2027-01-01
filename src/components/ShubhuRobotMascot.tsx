import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Shubhu3DRobot, type RobotAnimation } from "@/components/Shubhu3DRobot";
import { ChatbotSettings } from "@/lib/chatbot";
import {
  generateRandomShubhuThought,
  pickInstantShubhuThought,
  type ShubhuThought,
} from "@/lib/chatbotEngine";
import { cn } from "@/lib/utils";

const HELLO_COOLDOWN_MS = 60_000;

interface ShubhuRobotMascotProps {
  settings: ChatbotSettings;
  isChatOpen: boolean;
  onOpenChat: (initialPrompt?: string) => void;
}

export const ShubhuRobotMascot = ({
  settings,
  isChatOpen,
  onOpenChat,
}: ShubhuRobotMascotProps) => {
  const [hovered, setHovered] = useState(false);
  const [thought, setThought] = useState<ShubhuThought | null>(() => ({
    category: "school",
    text: `Hi! I'm ${settings.botName}! Want to chat?`,
  }));
  const [bubbleDismissed, setBubbleDismissed] = useState(false);
  const [robotAnim, setRobotAnim] = useState<RobotAnimation>("Idle");

  const timersRef = useRef<number[]>([]);
  const recentThoughtsRef = useRef<string[]>((() => {
    try {
      const raw = window.sessionStorage.getItem("shubhu_recent_thoughts");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === "string") : [];
    } catch {
      return [];
    }
  })());
  const prefetchedThoughtRef = useRef<ShubhuThought | null>(null);
  const helloAudioRef = useRef<HTMLAudioElement | null>(null);
  const lastHelloPlayedAtRef = useRef(0);

  useEffect(() => {
    const audio = new Audio("/shubhu-hello.mp3");
    audio.preload = "auto";
    helloAudioRef.current = audio;

    return () => {
      audio.pause();
      helloAudioRef.current = null;
    };
  }, []);

  const playHelloSound = () => {
    const audio = helloAudioRef.current;
    if (!audio) return;
    const now = Date.now();
    if (now - lastHelloPlayedAtRef.current < HELLO_COOLDOWN_MS) return;
    lastHelloPlayedAtRef.current = now;
    try {
      audio.currentTime = 0;
      const playPromise = audio.play();
      if (playPromise) {
        playPromise.catch(() => {
          // Reset cooldown if autoplay was blocked before first user interaction
          lastHelloPlayedAtRef.current = 0;
        });
      }
    } catch {
      lastHelloPlayedAtRef.current = 0;
    }
  };

  const clearTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  };

  const recordShownThought = (text: string) => {
    if (recentThoughtsRef.current.includes(text)) return;
    const next = [...recentThoughtsRef.current.slice(-79), text];
    recentThoughtsRef.current = next;
    try {
      window.sessionStorage.setItem("shubhu_recent_thoughts", JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
  };

  const showFloatingThought = (durationMs = 14000) => {
    if (bubbleDismissed || isChatOpen) return;

    // Use prefetched fresh thought if available and not yet seen, otherwise pick an unseen fallback
    let nextThought = prefetchedThoughtRef.current;
    prefetchedThoughtRef.current = null;
    if (!nextThought || recentThoughtsRef.current.includes(nextThought.text)) {
      nextThought = pickInstantShubhuThought(recentThoughtsRef.current);
    }

    recordShownThought(nextThought.text);
    setThought(nextThought);

    schedule(() => {
      setThought((cur) => (cur?.text === nextThought.text ? null : cur));
    }, durationMs);

    // Prefetch a fresh AI thought in the background for the next cycle
    generateRandomShubhuThought(settings, recentThoughtsRef.current)
      .then((fresh) => {
        if (!fresh?.text || bubbleDismissed || isChatOpen) return;
        const text = fresh.text.trim();
        if (text.length >= 25 && /[.!?]$/.test(text) && !recentThoughtsRef.current.includes(text)) {
          prefetchedThoughtRef.current = fresh;
        }
      })
      .catch(() => {});
  };

  // Friendly wave on initial load (fixed in place, no walking)
  useEffect(() => {
    if (isChatOpen) return;

    setThought({
      category: "school",
      text: `Hi! I'm ${settings.botName}! Want to chat?`,
    });
    setRobotAnim("Wave");

    schedule(() => {
      setRobotAnim("Idle");
    }, 2500);

    schedule(() => {
      setThought(null);
    }, 14000);

    return clearTimers;
  }, []);

  // Periodic floating thoughts (educational, funny, school) while fixed in place
  useEffect(() => {
    if (isChatOpen) {
      clearTimers();
      setRobotAnim("Idle");
      return;
    }

    const thoughtIntervalId = window.setInterval(() => {
      if (isChatOpen || hovered || bubbleDismissed) return;
      setRobotAnim("Think");
      showFloatingThought(14000);
      schedule(() => setRobotAnim("Idle"), 2200);
    }, 22000);

    return () => {
      window.clearInterval(thoughtIntervalId);
    };
  }, [isChatOpen, hovered, bubbleDismissed]);

  if (isChatOpen) {
    return null;
  }

  const thoughtBadgeLabel =
    thought?.category === "educational"
      ? "Brain Fact"
      : thought?.category === "mystery"
      ? "Mystery"
      : thought?.category === "history"
      ? "History"
      : thought?.category === "funny"
      ? "Robot Humor"
      : settings.botName;

  return (
    <div className="fixed bottom-4 right-3 md:bottom-5 md:right-6 z-50 max-w-[calc(100vw-1.5rem)] pointer-events-none select-none">
      <div className="relative flex flex-col items-end pointer-events-auto">
        {/* Floating Thought Bubble above his head */}
        {thought && !bubbleDismissed && (
          <div className="mb-1 mr-0.5 flex flex-col items-end animate-shubhu-bob max-w-[calc(100vw-1.5rem)]">
            <div className="max-w-[min(240px,calc(100vw-2rem))] rounded-2xl bg-background/95 backdrop-blur-md text-foreground border-2 border-[#1d4ed8]/35 shadow-xl px-3 py-2 text-xs flex items-start gap-2">
              <button
                type="button"
                onClick={() => onOpenChat()}
                className="text-left leading-snug hover:text-primary transition-colors flex-1"
              >
                <span
                  className={cn(
                    "inline-block text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.5 rounded mb-1 mr-1",
                    thought.category === "educational"
                      ? "bg-[#102a6b] text-[#facc15]"
                      : thought.category === "mystery"
                      ? "bg-[#1e1b4b] text-sky-300"
                      : thought.category === "history"
                      ? "bg-amber-800 text-amber-100"
                      : thought.category === "funny"
                      ? "bg-[#facc15] text-[#102a6b]"
                      : "bg-[#1d4ed8]/15 text-[#102a6b]"
                  )}
                >
                  {thoughtBadgeLabel}
                </span>
                <span className="block font-medium text-foreground/95">{thought.text}</span>
              </button>
              <button
                type="button"
                aria-label="Dismiss thought bubble"
                onClick={(e) => {
                  e.stopPropagation();
                  setBubbleDismissed(true);
                  setThought(null);
                }}
                className="text-muted-foreground hover:text-foreground shrink-0 mt-0.5"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
            {/* Thought cloud dots */}
            <div className="flex flex-col items-end mr-7 mt-0.5 gap-0.5">
              <span className="h-2 w-2 rounded-full bg-background border border-[#1d4ed8]/35 shadow-sm" />
              <span className="h-1.5 w-1.5 rounded-full bg-background border border-[#1d4ed8]/35 shadow-sm mr-1" />
            </div>
          </div>
        )}

        {/* Fixed 3D Robot Launcher */}
        <button
          type="button"
          onClick={() => onOpenChat()}
          onMouseEnter={() => {
            setHovered(true);
            setRobotAnim("Wave");
            playHelloSound();
          }}
          onMouseLeave={() => {
            setHovered(false);
            setRobotAnim("Idle");
          }}
          aria-label={`Chat with ${settings.botName}`}
          className="group relative flex flex-col items-center focus:outline-none w-[72px] sm:w-[88px] shrink-0"
        >
          <div className="relative w-16 h-[72px] sm:w-[74px] sm:h-[88px] overflow-hidden transition-transform duration-200 group-hover:scale-105 group-active:scale-95">
            <div className="absolute inset-0">
              <Shubhu3DRobot
                animation={robotAnim}
                orbit="15deg 82deg auto"
                jumpToOrbit
              />
            </div>
            <span className="absolute top-1.5 right-1.5 sm:top-2 sm:right-2 z-10 h-2.5 w-2.5 rounded-full bg-emerald-400 border-2 border-white shadow-sm" />
          </div>
          <span className="-mt-1 z-10 px-2 sm:px-2.5 py-0.5 rounded-full bg-[#102a6b] text-white border-[1.5px] sm:border-2 border-[#facc15] text-[9px] sm:text-[10px] font-bold tracking-wide shadow-md group-hover:bg-[#1d4ed8] transition-colors whitespace-nowrap">
            {settings.botName}
          </span>
        </button>
      </div>
    </div>
  );
};
