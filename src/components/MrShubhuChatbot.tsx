import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AudioLines,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  MessageSquareHeart,
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  RotateCcw,
  Send,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useChatbotData } from "@/hooks/useChatbotData";
import {
  BotActionLink,
  askMrShubhuWithAudio,
  askMrShubhuWithOptionalAI,
  buildDefaultQuickReplies,
} from "@/lib/chatbotEngine";
import { ShubhuRobotMascot } from "@/components/ShubhuRobotMascot";
import { Shubhu3DRobot, type RobotAnimation } from "@/components/Shubhu3DRobot";
import { VoiceOrb3D, type VoiceOrbPhase } from "@/components/VoiceOrb3D";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

interface ChatMessage {
  id: string;
  sender: "bot" | "user";
  text: string;
  streaming?: boolean;
  quickReplies?: string[];
  links?: BotActionLink[];
  classOptions?: string[];
  roleOptions?: Array<{ label: string; value: "parent" | "student" | "alumni" }>;
  confirmType?: "admission" | "review";
}

type ActiveFlow =
  | { kind: "idle" }
  | {
      kind: "admission";
      step: "student_name" | "parent_name" | "class" | "phone" | "email" | "confirm";
      data: {
        student_name: string;
        parent_name: string;
        class: string;
        phone: string;
        email: string;
      };
    }
  | {
      kind: "review";
      step: "name" | "role" | "quote" | "confirm";
      data: {
        name: string;
        role: "parent" | "student" | "alumni";
        quote: string;
      };
    };

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const SCHOOL_PHONETIC_TERMS = [
  "shubharambha",
  "shubhu",
  "ratnanagar",
  "chitwan",
  "dilip",
  "pashupati",
  "anurodh",
  "admission",
  "teacher",
  "class",
  "science",
  "event",
  "news",
];

function normalizeSpokenTranscript(raw: string): string {
  return raw
    .replace(/\b(subha\s*rambha|subharambha|subharamba|shubharamba|subaramba)\b/gi, "Shubharambha")
    .replace(/\b(shubu|subu|subhu|shuvu|shobhu)\b/gi, "Shubhu")
    .replace(/\b(dilip\s*sar|philip\s*sir)\b/gi, "Dilip sir")
    .replace(/\b(ratna\s*nagar)\b/gi, "Ratnanagar")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function pickBestSpeechAlternative(result: any): string {
  if (!result || result.length === 0) return "";
  let best = result[0]?.transcript || "";
  for (let j = 0; j < result.length; j += 1) {
    const candidate = String(result[j]?.transcript || "");
    const lower = candidate.toLowerCase();
    if (SCHOOL_PHONETIC_TERMS.some((term) => lower.includes(term))) {
      best = candidate;
      break;
    }
  }
  return best;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function formatCallDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

// Strips markdown & symbols and trims at a clean sentence boundary for single-request Fish Audio TTS
function cleanTextForSpeech(raw: string): string {
  const cleaned = raw
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[•★#`_~]/g, " ")
    .replace(/\|/g, ", ")
    .replace(/\n+/g, ". ")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (cleaned.length <= 450) return cleaned;
  const slice = cleaned.slice(0, 450);
  const lastStop = Math.max(slice.lastIndexOf("."), slice.lastIndexOf("!"), slice.lastIndexOf("?"));
  return (lastStop > 120 ? slice.slice(0, lastStop + 1) : slice).trim();
}

export const MrShubhuChatbot = () => {
  const { toast } = useToast();
  const { settings, knowledge } = useChatbotData(true);

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceModeOpen, setVoiceModeOpen] = useState(false);
  const [voicePhase, setVoicePhase] = useState<VoiceOrbPhase>("listening");
  const [callSeconds, setCallSeconds] = useState(0);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [voiceCaption, setVoiceCaption] = useState("");
  const [isVoiceCaptionStreaming, setIsVoiceCaptionStreaming] = useState(false);
  const [stageAnim, setStageAnim] = useState<RobotAnimation>("Idle");
  const [flow, setFlow] = useState<ActiveFlow>({ kind: "idle" });
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const voiceCaptionEndRef = useRef<HTMLDivElement>(null);
  const streamTimerRef = useRef<number | null>(null);
  const voiceCaptionTimerRef = useRef<number | null>(null);
  const flushStreamRef = useRef<(() => void) | null>(null);
  const animTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const vadRafRef = useRef<number | null>(null);
  const finishRecordingFnRef = useRef<(() => void) | null>(null);
  const voiceModeRef = useRef(false);
  const voiceSessionRef = useRef(0);
  const messagesRef = useRef<ChatMessage[]>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const activeSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const ttsAbortRef = useRef<AbortController | null>(null);
  const audioSessionRef = useRef(0);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    if (messages.length === 0) {
      setMessages([
        {
          id: "welcome",
          sender: "bot",
          text: settings.welcomeMessage,
          quickReplies: buildDefaultQuickReplies(settings),
        },
      ]);
    }
  }, [settings, messages.length]);

  useEffect(() => {
    if (isOpen) {
      scrollEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isTyping, isOpen]);

  const getAudioContext = (): AudioContext | null => {
    if (typeof window === "undefined") return null;
    if (!audioCtxRef.current) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (Ctx) {
        audioCtxRef.current = new Ctx();
      }
    }
    return audioCtxRef.current;
  };

  // Resumes Web Audio synchronously inside a user tap — works reliably on iOS Safari without colliding with mic focus
  const unlockAudioContext = () => {
    try {
      const ctx = getAudioContext();
      if (ctx && ctx.state === "suspended") {
        void ctx.resume();
      }
    } catch {
      // Ignore unlock errors
    }
  };

  const stopShubhuAudio = () => {
    audioSessionRef.current += 1;
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (activeSourceRef.current) {
      try {
        activeSourceRef.current.onended = null;
        activeSourceRef.current.stop();
        activeSourceRef.current.disconnect();
      } catch {
        // Ignore already-stopped source
      }
      activeSourceRef.current = null;
    }
  };

  const fetchTtsBuffer = async (
    text: string,
    signal: AbortSignal
  ): Promise<AudioBuffer | null> => {
    try {
      const res = await fetch("/.netlify/functions/shubhu-tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({ text }),
      });
      if (!res.ok) return null;
      const arrayBuf = await res.arrayBuffer();
      const ctx = getAudioContext();
      if (!ctx) return null;
      if (ctx.state === "suspended") {
        await ctx.resume().catch(() => {});
      }
      return await ctx.decodeAudioData(arrayBuf.slice(0));
    } catch {
      return null;
    }
  };

  const playAudioBufferOnce = (buffer: AudioBuffer, sessionId: number): Promise<void> =>
    new Promise((resolve) => {
      if (audioSessionRef.current !== sessionId) {
        resolve();
        return;
      }
      const ctx = getAudioContext();
      if (!ctx) {
        resolve();
        return;
      }

      const startSource = async () => {
        if (audioSessionRef.current !== sessionId) {
          resolve();
          return;
        }
        try {
          if (ctx.state === "suspended") {
            await ctx.resume();
          }
          const source = ctx.createBufferSource();
          source.buffer = buffer;
          source.connect(ctx.destination);
          activeSourceRef.current = source;

          source.onended = () => {
            if (activeSourceRef.current === source) {
              activeSourceRef.current = null;
            }
            try {
              source.disconnect();
            } catch {
              // ignore
            }
            resolve();
          };

          playStageAnimation("Talk");
          source.start(0);
        } catch {
          resolve();
        }
      };

      void startSource();
    });

  const prepareFishAudio = (rawText: string) => {
    const clean = cleanTextForSpeech(rawText);
    if (!clean) return null;

    stopShubhuAudio();
    const sessionId = audioSessionRef.current;
    const controller = new AbortController();
    ttsAbortRef.current = controller;

    // Single request for the entire reply prevents mid-sentence pauses and voice/pitch shifts
    const bufferPromise = fetchTtsBuffer(clean, controller.signal);

    return {
      firstReady: bufferPromise,
      playAll: async () => {
        try {
          const buffer = await bufferPromise;
          if (!buffer || audioSessionRef.current !== sessionId || controller.signal.aborted) {
            return;
          }
          await playAudioBufferOnce(buffer, sessionId);
        } finally {
          if (ttsAbortRef.current === controller) {
            ttsAbortRef.current = null;
          }
          if (audioSessionRef.current === sessionId) {
            setStageAnim((cur) => (cur === "Talk" ? "Idle" : cur));
          }
        }
      },
    };
  };

  useEffect(() => {
    if (voiceModeOpen && isVoiceCaptionStreaming) {
      voiceCaptionEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [voiceCaption, voiceModeOpen, isVoiceCaptionStreaming]);

  const stopVoiceCaptionStream = () => {
    if (voiceCaptionTimerRef.current !== null) {
      window.clearInterval(voiceCaptionTimerRef.current);
      voiceCaptionTimerRef.current = null;
    }
    setIsVoiceCaptionStreaming(false);
  };

  const startVoiceCaptionStream = (rawText: string, durationMs?: number) => {
    stopVoiceCaptionStream();
    const clean = rawText.replace(/\*\*(.*?)\*\*/g, "$1").trim();
    if (!clean) {
      setVoiceCaption("");
      return;
    }

    const tokens = clean.split(/(\s+)/);
    if (tokens.length <= 4) {
      setVoiceCaption(clean);
      return;
    }

    // Pace the typing animation to match Mr. Shubhu's spoken audio duration
    const totalMs = Math.max(1200, Math.min(12000, durationMs || tokens.length * 45));
    const steps = Math.max(1, Math.ceil(tokens.length / 2));
    const stepMs = Math.max(22, Math.min(95, Math.round(totalMs / steps)));

    setIsVoiceCaptionStreaming(true);
    setVoiceCaption(tokens.slice(0, 2).join(""));

    let cursor = 2;
    voiceCaptionTimerRef.current = window.setInterval(() => {
      cursor += 2;
      if (cursor >= tokens.length) {
        stopVoiceCaptionStream();
        setVoiceCaption(clean);
      } else {
        setVoiceCaption(tokens.slice(0, cursor).join(""));
      }
    }, stepMs);
  };

  useEffect(() => {
    if (!voiceModeOpen) {
      setCallSeconds(0);
      return;
    }
    const id = window.setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [voiceModeOpen]);

  const stopCallCapture = (releaseStream = false) => {
    finishRecordingFnRef.current = null;
    if (vadRafRef.current !== null) {
      window.cancelAnimationFrame(vadRafRef.current);
      vadRafRef.current = null;
    }
    if (mediaRecorderRef.current) {
      try {
        mediaRecorderRef.current.ondataavailable = null;
        mediaRecorderRef.current.onstop = null;
        if (mediaRecorderRef.current.state !== "inactive") {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore stop errors
      }
      mediaRecorderRef.current = null;
    }
    if (releaseStream && micStreamRef.current) {
      for (const track of micStreamRef.current.getTracks()) {
        track.stop();
      }
      micStreamRef.current = null;
    }
  };

  const exitVoiceMode = () => {
    voiceModeRef.current = false;
    voiceSessionRef.current += 1;
    stopVoiceCaptionStream();
    stopCallCapture(true);
    stopShubhuAudio();
    setVoiceModeOpen(false);
    setVoiceTranscript("");
    setVoiceCaption("");
    setVoicePhase("paused");
    setStageAnim("Idle");
  };

  const interruptShubhuSpeaking = () => {
    stopVoiceCaptionStream();
    stopCallCapture(false);
    stopShubhuAudio();
    voiceSessionRef.current += 1;
    setStageAnim("Idle");
    setVoicePhase("interrupting");
    setVoiceCaption("Listening...");
  };

  const ensureCallMicStream = async (): Promise<MediaStream | null> => {
    if (micStreamRef.current && micStreamRef.current.active) {
      for (const track of micStreamRef.current.getAudioTracks()) {
        track.enabled = true;
      }
      return micStreamRef.current;
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      toast({
        title: "Microphone not supported",
        description: "Your browser does not support audio recording for Call Mode.",
        variant: "destructive",
      });
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;
      return stream;
    } catch {
      setVoicePhase("paused");
      setVoiceCaption("Microphone permission is blocked. Allow mic access and tap to resume.");
      toast({
        title: "Microphone permission blocked",
        description: "Please allow microphone access in your browser for Call Mode.",
        variant: "destructive",
      });
      return null;
    }
  };

  const startVoiceModeTurn = async () => {
    if (!voiceModeRef.current) return;
    stopCallCapture(false);

    const sessionId = voiceSessionRef.current;
    const stream = await ensureCallMicStream();
    if (!stream || !voiceModeRef.current || voiceSessionRef.current !== sessionId) return;

    if (typeof MediaRecorder === "undefined") {
      toast({
        title: "Call Mode not supported",
        description: "Please use Chrome, Edge, or Safari for Call Mode.",
        variant: "destructive",
      });
      exitVoiceMode();
      return;
    }

    try {
      const preferredMime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"].find(
        (m) => MediaRecorder.isTypeSupported?.(m)
      );
      const recorder = preferredMime
        ? new MediaRecorder(stream, { mimeType: preferredMime })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      const chunks: BlobPart[] = [];
      let finished = false;
      let speechDetected = false;
      let speechStartedAt = 0;
      let lastLoudAt = 0;
      const startedAt = Date.now();

      setVoicePhase("listening");
      setVoiceTranscript("");

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunks.push(e.data);
        }
      };

      const processRecordedAudio = async (audioBlob: Blob) => {
        if (!voiceModeRef.current || voiceSessionRef.current !== sessionId) return;

        // Mute mic tracks during AI processing & playback so mobile/desktop speakers stay crystal clear
        if (micStreamRef.current) {
          for (const track of micStreamRef.current.getAudioTracks()) {
            track.enabled = false;
          }
        }

        if (audioBlob.size < 1200) {
          if (voiceModeRef.current && voiceSessionRef.current === sessionId) {
            void startVoiceModeTurn();
          }
          return;
        }

        setVoicePhase("thinking");
        setVoiceTranscript("Understanding your voice...");
        setVoiceCaption("");
        playStageAnimation("Think");

        const base64 = await blobToBase64(audioBlob);
        if (!voiceModeRef.current || voiceSessionRef.current !== sessionId) return;

        const { transcript, reply } = await askMrShubhuWithAudio(
          base64,
          recorder.mimeType || preferredMime || "audio/webm",
          messagesRef.current.map((m) => ({ sender: m.sender, text: m.text })),
          settings,
          knowledge
        );

        if (!voiceModeRef.current || voiceSessionRef.current !== sessionId) return;

        if (transcript) {
          setVoiceTranscript(transcript);
          setMessages((prev) => [
            ...prev,
            { id: makeId(), sender: "user", text: transcript },
          ]);
        } else {
          setVoiceTranscript("");
        }

        setMessages((prev) => [
          ...prev,
          {
            id: makeId(),
            sender: "bot",
            text: reply.text,
            quickReplies: reply.quickReplies,
            links: reply.links,
          },
        ]);

        let decodedBuffer: AudioBuffer | null = null;
        const prepared = prepareFishAudio(reply.text);
        if (prepared) {
          decodedBuffer = await Promise.race([
            prepared.firstReady,
            new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 10000)),
          ]);
        }

        if (!voiceModeRef.current || voiceSessionRef.current !== sessionId) return;

        setVoicePhase("speaking");
        startVoiceCaptionStream(
          reply.text,
          decodedBuffer ? Math.round(decodedBuffer.duration * 1000) : undefined
        );
        playStageAnimation("Talk");

        if (prepared) {
          await prepared.playAll();
        }

        if (!voiceModeRef.current || voiceSessionRef.current !== sessionId) return;
        setStageAnim("Idle");
        const isMobile =
          typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
        window.setTimeout(() => {
          if (voiceModeRef.current && voiceSessionRef.current === sessionId) {
            void startVoiceModeTurn();
          }
        }, isMobile ? 280 : 80);
      };

      const finishTurn = (discard = false) => {
        if (finished) return;
        finished = true;
        finishRecordingFnRef.current = null;
        if (vadRafRef.current !== null) {
          window.cancelAnimationFrame(vadRafRef.current);
          vadRafRef.current = null;
        }
        recorder.onstop = () => {
          if (discard || !voiceModeRef.current || voiceSessionRef.current !== sessionId) return;
          const blob = new Blob(chunks, {
            type: recorder.mimeType || preferredMime || "audio/webm",
          });
          void processRecordedAudio(blob);
        };
        try {
          if (recorder.state !== "inactive") {
            recorder.stop();
          }
        } catch {
          // ignore
        }
      };

      finishRecordingFnRef.current = () => finishTurn(false);

      // Web Audio VAD: detects when you start speaking and waits for a 1.35s silence before sending
      const ctx = getAudioContext();
      if (ctx) {
        if (ctx.state === "suspended") {
          await ctx.resume().catch(() => {});
        }
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 512;
        source.connect(analyser);
        const data = new Uint8Array(analyser.fftSize);

        const monitorVolume = () => {
          if (finished || !voiceModeRef.current || voiceSessionRef.current !== sessionId) {
            try {
              source.disconnect();
            } catch {
              // ignore
            }
            return;
          }

          analyser.getByteTimeDomainData(data);
          let sumSq = 0;
          for (let i = 0; i < data.length; i += 1) {
            const norm = (data[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / data.length);
          const now = Date.now();

          if (rms > 0.022) {
            if (!speechDetected) {
              speechDetected = true;
              speechStartedAt = now;
            }
            lastLoudAt = now;
          }

          // Auto-send after 1.35s of silence following speech (or max 14s utterance)
          if (
            speechDetected &&
            ((now - lastLoudAt > 1350 && now - speechStartedAt > 450) || now - speechStartedAt > 14000)
          ) {
            try {
              source.disconnect();
            } catch {
              // ignore
            }
            finishTurn(false);
            return;
          }

          // Pause if visitor is silent for 12s straight
          if (!speechDetected && now - startedAt > 12000) {
            try {
              source.disconnect();
            } catch {
              // ignore
            }
            finishTurn(true);
            setVoicePhase("paused");
            setVoiceCaption("Call paused due to silence. Tap the orb or mic to speak.");
            return;
          }

          vadRafRef.current = window.requestAnimationFrame(monitorVolume);
        };

        vadRafRef.current = window.requestAnimationFrame(monitorVolume);
      }

      recorder.start(250);
    } catch {
      setVoicePhase("paused");
      setVoiceCaption("Tap the orb or mic to start speaking.");
    }
  };

  const startVoiceMode = () => {
    if (isListening) stopVoiceInput();
    stopActiveStream(true);
    stopShubhuAudio();
    unlockAudioContext();
    voiceSessionRef.current += 1;
    voiceModeRef.current = true;
    setVoiceModeOpen(true);
    setVoiceTranscript("");
    setVoiceCaption(`On a call with ${settings.botName} — speak in English or Nepali!`);
    fetch("/.netlify/functions/shubhu-tts", { method: "OPTIONS" }).catch(() => {});
    void startVoiceModeTurn();
  };

  const toggleVoiceModeMic = () => {
    unlockAudioContext();
    if (voicePhase === "speaking") {
      interruptShubhuSpeaking();
      return;
    }
    if (voicePhase === "interrupting") {
      return;
    }
    if (voicePhase === "paused") {
      voiceSessionRef.current += 1;
      void startVoiceModeTurn();
      return;
    }
    if (voicePhase === "listening") {
      stopCallCapture(false);
      voiceSessionRef.current += 1;
      setVoicePhase("paused");
      setVoiceCaption("Mic muted. Tap the orb or mic to resume.");
    }
  };

  useEffect(() => {
    return () => {
      if (streamTimerRef.current !== null) window.clearInterval(streamTimerRef.current);
      if (voiceCaptionTimerRef.current !== null) window.clearInterval(voiceCaptionTimerRef.current);
      if (animTimerRef.current !== null) window.clearTimeout(animTimerRef.current);
      voiceModeRef.current = false;
      stopCallCapture(true);
      stopShubhuAudio();
      try {
        recognitionRef.current?.stop?.();
      } catch {
        // ignore stop errors
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      if (voiceModeRef.current) {
        exitVoiceMode();
      } else {
        stopShubhuAudio();
      }
      if (isListening) {
        try {
          recognitionRef.current?.stop?.();
        } catch {
          // ignore
        }
        setIsListening(false);
      }
    }
  }, [isOpen, isListening]);

  const stopVoiceInput = () => {
    try {
      recognitionRef.current?.stop?.();
    } catch {
      // ignore
    }
    setIsListening(false);
  };

  const toggleVoiceInput = () => {
    if (isListening) {
      stopVoiceInput();
      return;
    }

    stopShubhuAudio();

    const win = window as unknown as {
      SpeechRecognition?: new () => any;
      webkitSpeechRecognition?: new () => any;
    };
    const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      toast({
        title: "Voice input not supported",
        description: "Please use Chrome, Edge, or Safari for voice-to-text.",
        variant: "destructive",
      });
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = "en-IN";
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.maxAlternatives = 3;

      const baseInput = input.trim();

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += pickBestSpeechAlternative(event.results[i]);
        }
        const normalized = normalizeSpokenTranscript(transcript);
        const combined = baseInput ? `${baseInput} ${normalized}`.trim() : normalized;
        setInput(combined);
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (event?.error === "not-allowed" || event?.error === "service-not-allowed") {
          toast({
            title: "Microphone permission blocked",
            description: "Please allow microphone access in your browser to speak to Mr. Shubhu.",
            variant: "destructive",
          });
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      toast({
        title: "Could not start voice input",
        description: "Please try again or type your message.",
        variant: "destructive",
      });
    }
  };

  if (!settings.enabled) {
    return null;
  }

  const playStageAnimation = (anim: RobotAnimation, returnToIdleMs?: number) => {
    if (animTimerRef.current !== null) {
      window.clearTimeout(animTimerRef.current);
      animTimerRef.current = null;
    }
    setStageAnim(anim);
    if (returnToIdleMs) {
      animTimerRef.current = window.setTimeout(() => {
        setStageAnim("Idle");
      }, returnToIdleMs);
    }
  };

  const stopActiveStream = (flush = false) => {
    if (streamTimerRef.current !== null) {
      window.clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
    if (flush && flushStreamRef.current) {
      const fn = flushStreamRef.current;
      flushStreamRef.current = null;
      fn();
    } else {
      flushStreamRef.current = null;
    }
  };

  const playHelloGreeting = () => {
    try {
      const audio = new Audio("/shubhu-hello.mp3");
      audio.play().catch(() => {});
    } catch {
      // Ignore playback errors
    }
  };

  const handleOpenChat = () => {
    setIsOpen(true);
    playStageAnimation("Wave", 2500);
    // Warm up the Netlify TTS function so the first voice reply has no cold-start delay
    fetch("/.netlify/functions/shubhu-tts", { method: "OPTIONS" }).catch(() => {});
  };

  useEffect(() => {
    const onOpenEvent = () => {
      handleOpenChat();
      playHelloGreeting();
    };
    window.addEventListener("open-shubhu-chat", onOpenEvent);
    return () => {
      window.removeEventListener("open-shubhu-chat", onOpenEvent);
    };
  }, []);

  const pushBotMessage = (msg: Omit<ChatMessage, "id" | "sender">) => {
    stopActiveStream(true);
    const fullText = msg.text;
    const msgId = makeId();
    setIsTyping(true);
    playStageAnimation("Think");

    // Text chat stays silent — voice replies only play in Voice-to-Voice mode
    window.setTimeout(() => {
      setIsTyping(false);
      const talkDurationMs = Math.min(7000, Math.max(1500, fullText.length * 42));
      playStageAnimation("Talk", talkDurationMs);

      const tokens = fullText.split(/(\s+)/);

      if (tokens.length <= 4) {
        setMessages((prev) => [
          ...prev,
          { id: msgId, sender: "bot", ...msg },
        ]);
        return;
      }

      const flushComplete = () => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === msgId
              ? { ...msg, id: msgId, sender: "bot", text: fullText, streaming: false }
              : m
          )
        );
      };
      flushStreamRef.current = flushComplete;

      setMessages((prev) => [
        ...prev,
        {
          id: msgId,
          sender: "bot",
          text: tokens.slice(0, 2).join(""),
          streaming: true,
        },
      ]);

      let cursor = 4;
      streamTimerRef.current = window.setInterval(() => {
        cursor += 4;
        if (cursor >= tokens.length) {
          stopActiveStream(false);
          flushComplete();
        } else {
          const partial = tokens.slice(0, cursor).join("");
          setMessages((prev) =>
            prev.map((m) => (m.id === msgId ? { ...m, text: partial } : m))
          );
        }
      }, 14);
    }, 60);
  };

  const resetChat = () => {
    stopActiveStream();
    stopShubhuAudio();
    setIsTyping(false);
    setFlow({ kind: "idle" });
    setInput("");
    playStageAnimation("Wave", 2200);
    setMessages([
      {
        id: makeId(),
        sender: "bot",
        text: settings.welcomeMessage,
        quickReplies: buildDefaultQuickReplies(settings),
      },
    ]);
  };

  const cancelCurrentFlow = () => {
    setFlow({ kind: "idle" });
    pushBotMessage({
      text: "No problem! I cancelled that form. How else can I assist you?",
      quickReplies: buildDefaultQuickReplies(settings),
    });
  };

  const handleAdmissionStep = (text: string) => {
    if (flow.kind !== "admission") return;
    const trimmed = text.trim();

    if (/^(cancel|stop|exit|quit|back)$/i.test(trimmed)) {
      cancelCurrentFlow();
      return;
    }

    if (flow.step === "student_name") {
      if (trimmed.length < 2) {
        pushBotMessage({ text: "Please enter the student's full name (at least 2 characters)." });
        return;
      }
      setFlow({
        kind: "admission",
        step: "parent_name",
        data: { ...flow.data, student_name: trimmed },
      });
      pushBotMessage({
        text: `Got it! Now, what is the **Parent / Guardian's Full Name** for ${trimmed}?`,
      });
      return;
    }

    if (flow.step === "parent_name") {
      if (trimmed.length < 2) {
        pushBotMessage({ text: "Please enter the parent/guardian's full name." });
        return;
      }
      setFlow({
        kind: "admission",
        step: "class",
        data: { ...flow.data, parent_name: trimmed },
      });
      pushBotMessage({
        text: `Which **Class** are you applying for? Tap a class below or type it:`,
        classOptions: settings.openClasses,
      });
      return;
    }

    if (flow.step === "class") {
      const matched =
        settings.openClasses.find(
          (c) => c.toLowerCase() === trimmed.toLowerCase()
        ) || trimmed;
      if (!matched) {
        pushBotMessage({
          text: "Please choose one of the open classes below:",
          classOptions: settings.openClasses,
        });
        return;
      }
      setFlow({
        kind: "admission",
        step: "phone",
        data: { ...flow.data, class: matched },
      });
      pushBotMessage({
        text: `Great — **${matched}** selected. What is the **Phone Number** we can reach you on?`,
      });
      return;
    }

    if (flow.step === "phone") {
      const digits = trimmed.replace(/\D/g, "");
      if (digits.length < 7) {
        pushBotMessage({
          text: "Please enter a valid phone number (at least 7 digits, e.g. 98XXXXXXXX).",
        });
        return;
      }
      setFlow({
        kind: "admission",
        step: "email",
        data: { ...flow.data, phone: trimmed },
      });
      pushBotMessage({
        text: `And what is the **Email Address**? (You can type "skip" if you don't want to add one.)`,
        quickReplies: ["Skip"],
      });
      return;
    }

    if (flow.step === "email") {
      const isSkip = trimmed.toLowerCase() === "skip";
      if (!isSkip && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
        pushBotMessage({
          text: `Please enter a valid email address (or tap "Skip").`,
          quickReplies: ["Skip"],
        });
        return;
      }
      const nextData = { ...flow.data, email: isSkip ? "" : trimmed };
      setFlow({
        kind: "admission",
        step: "confirm",
        data: nextData,
      });
      pushBotMessage({
        text: `Please review the admission details:\n• Student: ${nextData.student_name}\n• Parent: ${nextData.parent_name}\n• Class: ${nextData.class}\n• Phone: ${nextData.phone}\n• Email: ${nextData.email || "Not provided"}\n\nReady to submit?`,
        confirmType: "admission",
      });
      return;
    }
  };

  const handleReviewStep = (text: string) => {
    if (flow.kind !== "review") return;
    const trimmed = text.trim();

    if (/^(cancel|stop|exit|quit|back)$/i.test(trimmed)) {
      cancelCurrentFlow();
      return;
    }

    if (flow.step === "name") {
      if (trimmed.length < 2) {
        pushBotMessage({ text: "Please enter your name (at least 2 characters)." });
        return;
      }
      setFlow({
        kind: "review",
        step: "role",
        data: { ...flow.data, name: trimmed },
      });
      pushBotMessage({
        text: `Thanks ${trimmed}! Are you a **Parent**, **Student**, or **Alumni**?`,
        roleOptions: [
          { label: "Parent", value: "parent" },
          { label: "Student", value: "student" },
          { label: "Alumni", value: "alumni" },
        ],
      });
      return;
    }

    if (flow.step === "role") {
      const lower = trimmed.toLowerCase();
      const role: "parent" | "student" | "alumni" = lower.includes("student")
        ? "student"
        : lower.includes("alumni")
        ? "alumni"
        : "parent";
      setFlow({
        kind: "review",
        step: "quote",
        data: { ...flow.data, role },
      });
      pushBotMessage({
        text: `Got it (${role})! Please write your **review / experience** with Shubharambha Academy:`,
      });
      return;
    }

    if (flow.step === "quote") {
      if (trimmed.length < 8) {
        pushBotMessage({ text: "Please share a few more words for your review (at least 8 characters)." });
        return;
      }
      const nextData = { ...flow.data, quote: trimmed };
      setFlow({
        kind: "review",
        step: "confirm",
        data: nextData,
      });
      pushBotMessage({
        text: `Here is your review preview:\n• Name: ${nextData.name}\n• Role: ${nextData.role}\n• Review: "${nextData.quote}"\n\nWould you like to submit it?`,
        confirmType: "review",
      });
    }
  };

  const submitAdmission = async () => {
    if (flow.kind !== "admission") return;
    if (!settings.admissionsOpen) {
      setFlow({ kind: "idle" });
      pushBotMessage({
        text: settings.admissionsClosedMessage,
        quickReplies: buildDefaultQuickReplies(settings),
      });
      return;
    }

    setIsSubmitting(true);
    playStageAnimation("Think");
    const { error } = await supabase.from("admissions").insert([flow.data]);
    setIsSubmitting(false);

    if (error) {
      toast({
        title: "Admission submission failed",
        description: error.message,
        variant: "destructive",
      });
      pushBotMessage({
        text: `Sorry, something went wrong while saving your application (${error.message}). Please try again or use our Admission page.`,
        links: [{ label: "Open Admission Form", to: "/admission" }],
      });
      setFlow({ kind: "idle" });
      return;
    }

    const studentName = flow.data.student_name;
    setFlow({ kind: "idle" });
    toast({ title: "Admission registered via Mr. Shubhu!" });
    pushBotMessage({
      text: `Application submitted for **${studentName}**! Our admissions team will contact you within 2–3 business days.`,
      quickReplies: buildDefaultQuickReplies(settings),
    });
  };

  const submitReview = async () => {
    if (flow.kind !== "review") return;
    setIsSubmitting(true);
    playStageAnimation("Think");
    const { error } = await supabase.from("testimonials").insert([flow.data]);
    setIsSubmitting(false);

    if (error) {
      toast({
        title: "Review submission failed",
        description: error.message,
        variant: "destructive",
      });
      pushBotMessage({
        text: `Sorry, I couldn't save your review right now (${error.message}). Please try again later.`,
        quickReplies: buildDefaultQuickReplies(settings),
      });
      setFlow({ kind: "idle" });
      return;
    }

    setFlow({ kind: "idle" });
    toast({ title: "Review submitted! Thank you." });
    pushBotMessage({
      text: "Thank you for sharing your review! It has been submitted and will appear on the site once approved by our team.",
      quickReplies: buildDefaultQuickReplies(settings),
    });
  };

  const handleSend = async (overrideText?: string) => {
    const textToSend = (overrideText ?? input).trim();
    if (!textToSend || isSubmitting) return;

    const userMsg: ChatMessage = { id: makeId(), sender: "user", text: textToSend };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (overrideText === undefined) {
      setInput("");
    }

    if (flow.kind === "admission") {
      handleAdmissionStep(textToSend);
      return;
    }

    if (flow.kind === "review") {
      handleReviewStep(textToSend);
      return;
    }

    setIsTyping(true);
    playStageAnimation("Think");

    const reply = await askMrShubhuWithOptionalAI(
      textToSend,
      nextHistory.map((m) => ({ sender: m.sender, text: m.text })),
      settings,
      knowledge
    );

    if (reply.startFlow === "admission") {
      setFlow({
        kind: "admission",
        step: "student_name",
        data: {
          student_name: "",
          parent_name: "",
          class: "",
          phone: "",
          email: "",
        },
      });
    } else if (reply.startFlow === "review") {
      setFlow({
        kind: "review",
        step: "name",
        data: {
          name: "",
          role: "parent",
          quote: "",
        },
      });
    }

    pushBotMessage({
      text: reply.text,
      quickReplies: reply.quickReplies,
      links: reply.links,
    });
  };

  return (
    <>
      {/* Mobile-only subtle dim backdrop when chat is open */}
      {isOpen && (
        <div
          aria-hidden="true"
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px] sm:hidden animate-in fade-in duration-200"
        />
      )}

      {/* Floating Chat Window with 3D Robot Peeking Over the Top */}
      {isOpen && (
        <div
          role="dialog"
          aria-label={`${settings.botName} AI Assistant`}
          className="fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-5 sm:right-6 z-50 w-auto sm:w-[390px] max-w-[390px] mx-auto sm:mx-0 flex flex-col font-sans antialiased animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          {/* 3D Robot Peeking From Behind the Top Edge of the Chat Box */}
          <div className="relative h-12 sm:h-16 w-full pointer-events-none select-none overflow-hidden sm:overflow-visible z-0 flex items-end justify-start pl-3 sm:pl-4">
            <div className="relative w-20 h-20 sm:w-28 sm:h-28 translate-y-9 sm:translate-y-12 shrink-0">
              <Shubhu3DRobot animation={stageAnim} orbit="15deg 82deg auto" />
            </div>
            {(stageAnim === "Think" || stageAnim === "Talk" || stageAnim === "Wave") && (
              <span className="mb-1.5 sm:mb-2 -ml-3 sm:-ml-5 text-[10px] sm:text-[11px] font-semibold tracking-wide px-2.5 py-1 rounded-full bg-[#facc15] text-[#102a6b] border border-[#102a6b]/15 shadow-sm animate-in fade-in zoom-in-95 duration-200">
                {stageAnim === "Think"
                  ? "Thinking..."
                  : stageAnim === "Talk"
                  ? "Speaking..."
                  : "Hello!"}
              </span>
            )}
          </div>

          <div className="relative z-10 h-[460px] sm:h-[510px] max-h-[calc(100dvh-6.5rem)] rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-[0_20px_50px_-12px_rgba(16,42,107,0.28)] flex flex-col overflow-hidden">
          {/* Solid Navy & Gold Minimalist Header */}
          <div className="bg-[#102a6b] text-white px-4 py-3 flex items-center justify-between shrink-0 border-b-2 border-[#facc15]">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0 ring-2 ring-emerald-400/25" />
                <h3 className="font-sans font-semibold tracking-[-0.015em] text-[15px] truncate leading-tight">
                  {settings.botName}
                </h3>
                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#facc15] text-[#102a6b] shrink-0">
                  AI
                </span>
              </div>
              {settings.headerSubtext && (
                <p className="text-[11px] text-slate-200/90 font-normal tracking-wide pl-4 truncate mt-0.5">
                  {settings.headerSubtext}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={voiceModeOpen ? exitVoiceMode : startVoiceMode}
                title={voiceModeOpen ? "Back to text chat" : "Call Mr. Shubhu"}
                aria-label={voiceModeOpen ? "Back to text chat" : "Call Mr. Shubhu"}
                className={cn(
                  "px-2.5 py-1 rounded-full text-[11px] font-semibold tracking-wide inline-flex items-center gap-1.5 transition-colors",
                  voiceModeOpen
                    ? "bg-[#facc15] text-[#102a6b]"
                    : "bg-white/10 hover:bg-white/20 text-white"
                )}
              >
                {voiceModeOpen ? <AudioLines className="h-3.5 w-3.5" /> : <Phone className="h-3.5 w-3.5" />}
                <span className="hidden xs:inline">{voiceModeOpen ? "Text" : "Call"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (voiceModeOpen) exitVoiceMode();
                  resetChat();
                }}
                title="Reset conversation"
                aria-label="Reset conversation"
                className="p-1.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close chat"
                aria-label="Close chat"
                className="p-1.5 rounded-full hover:bg-white/10 text-white/80 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {voiceModeOpen ? (
            /* ChatGPT-style Call Mode with Animated Orb on Dim Yellow */
            <div className="flex-1 flex flex-col items-center justify-between px-5 py-5 bg-[#f2e5b5] text-[#102a6b] overflow-hidden">
              <div className="text-center space-y-1">
                <div className="flex items-center justify-center gap-2">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider shadow-sm",
                      voicePhase === "listening" && "bg-[#102a6b] text-white",
                      voicePhase === "thinking" && "bg-[#facc15] text-[#102a6b] border border-[#102a6b]/20",
                      voicePhase === "speaking" && "bg-emerald-700 text-white",
                      voicePhase === "interrupting" && "bg-rose-600 text-white",
                      voicePhase === "paused" && "bg-[#102a6b]/10 text-[#102a6b] border border-[#102a6b]/20"
                    )}
                  >
                    <span
                      className={cn(
                        "h-2 w-2 rounded-full",
                        voicePhase === "listening" && "bg-sky-300 animate-ping",
                        voicePhase === "thinking" && "bg-[#102a6b] animate-pulse",
                        voicePhase === "speaking" && "bg-emerald-300 animate-pulse",
                        voicePhase === "interrupting" && "bg-rose-200 animate-ping",
                        voicePhase === "paused" && "bg-[#102a6b]/50"
                      )}
                    />
                    {voicePhase === "listening"
                      ? "Listening..."
                      : voicePhase === "thinking"
                      ? "Thinking..."
                      : voicePhase === "speaking"
                      ? "Speaking..."
                      : voicePhase === "interrupting"
                      ? "Interrupting..."
                      : "Muted"}
                  </span>
                  <span className="text-[11px] font-semibold tabular-nums text-[#102a6b]/75">
                    {formatCallDuration(callSeconds)}
                  </span>
                </div>
              </div>

              {/* Interactive 3D Voice Orb */}
              <button
                type="button"
                onClick={toggleVoiceModeMic}
                aria-label={
                  voicePhase === "speaking"
                    ? "Interrupt and speak"
                    : voicePhase === "paused"
                    ? "Resume listening"
                    : "Pause microphone"
                }
                title={
                  voicePhase === "speaking"
                    ? "Tap or speak to interrupt"
                    : voicePhase === "paused"
                    ? "Tap to resume listening"
                    : "Tap to pause mic"
                }
                className="relative w-32 h-32 sm:w-36 sm:h-36 focus:outline-none cursor-pointer"
              >
                <VoiceOrb3D
                  phase={voicePhase}
                  onInterruptComplete={() => {
                    if (voiceModeRef.current) {
                      startVoiceModeTurn();
                    }
                  }}
                  className="w-full h-full"
                />
              </button>

              {/* Live Transcript & Spoken Caption */}
              <div className="w-full min-h-[60px] max-h-[96px] overflow-y-auto overscroll-contain text-center px-2 space-y-1.5">
                {voiceTranscript && (
                  <p className="text-xs sm:text-sm font-semibold text-[#1d4ed8] line-clamp-2">
                    "{voiceTranscript}"
                  </p>
                )}
                {voiceCaption && (
                  <p className="text-xs sm:text-[13px] font-medium text-[#102a6b]/90 leading-relaxed">
                    {voiceCaption}
                    {isVoiceCaptionStreaming && (
                      <span className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-[#102a6b] animate-pulse" />
                    )}
                  </p>
                )}
                <div ref={voiceCaptionEndRef} />
              </div>

              {/* Voice Mode Bottom Controls */}
              <div className="flex items-center justify-center gap-5 pt-1">
                <button
                  type="button"
                  onClick={toggleVoiceModeMic}
                  aria-label={
                    voicePhase === "listening"
                      ? "Mute microphone"
                      : voicePhase === "speaking"
                      ? "Interrupt and listen"
                      : "Resume microphone"
                  }
                  title={
                    voicePhase === "listening"
                      ? "Pause mic"
                      : voicePhase === "speaking"
                      ? "Interrupt & speak"
                      : "Resume mic"
                  }
                  className={cn(
                    "h-12 w-12 rounded-full flex items-center justify-center transition-all shadow-md",
                    voicePhase === "listening"
                      ? "bg-[#102a6b] text-white hover:bg-[#1d4ed8]"
                      : voicePhase === "speaking"
                      ? "bg-[#facc15] text-[#102a6b] border border-[#102a6b]/20 hover:bg-yellow-400"
                      : "bg-[#102a6b]/15 text-[#102a6b] hover:bg-[#102a6b]/25"
                  )}
                >
                  {voicePhase === "paused" ? (
                    <MicOff className="h-5 w-5" />
                  ) : (
                    <Mic className="h-5 w-5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={exitVoiceMode}
                  aria-label="End call"
                  title="End call"
                  className="h-12 w-12 rounded-full bg-red-600 hover:bg-red-500 text-white flex items-center justify-center transition-all shadow-md"
                >
                  <PhoneOff className="h-5 w-5" />
                </button>
              </div>
            </div>
          ) : (
            <>

          {/* Active Flow Banner */}
          {flow.kind !== "idle" && (
            <div className="bg-[#facc15]/25 border-b border-[#facc15]/60 px-3 py-1.5 flex items-center justify-between text-xs shrink-0">
              <span className="font-semibold text-[#102a6b] dark:text-yellow-300 flex items-center gap-1.5">
                {flow.kind === "admission" ? (
                  <>
                    <GraduationCap className="h-3.5 w-3.5" /> Admission Registration
                  </>
                ) : (
                  <>
                    <MessageSquareHeart className="h-3.5 w-3.5" /> Writing a Review
                  </>
                )}
              </span>
              <button
                type="button"
                onClick={cancelCurrentFlow}
                className="text-muted-foreground hover:text-destructive font-medium"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3.5 py-4 space-y-3.5 bg-slate-50/90 dark:bg-slate-950">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex gap-2.5 items-end w-full min-w-0",
                  msg.sender === "user" ? "justify-end" : "justify-start"
                )}
              >
                {msg.sender === "bot" && (
                  <div className="h-7 w-7 rounded-full bg-[#102a6b] text-[#facc15] flex items-center justify-center shrink-0 shadow-sm">
                    <Sparkles className="h-3.5 w-3.5" />
                  </div>
                )}

                <div
                  className={cn(
                    "max-w-[80%] min-w-0 space-y-2",
                    msg.sender === "user" && "items-end flex flex-col"
                  )}
                >
                  <div
                    className={cn(
                      "rounded-2xl px-3.5 py-2.5 text-[13px] sm:text-[13.5px] leading-[1.55] tracking-[-0.005em] whitespace-pre-line",
                      msg.sender === "user"
                        ? "bg-[#102a6b] text-white rounded-br-md shadow-[0_1px_2px_rgba(16,42,107,0.2)]"
                        : "bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 text-slate-800 dark:text-slate-100 rounded-bl-md shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
                    )}
                  >
                    {msg.text.replace(/\*\*(.*?)\*\*/g, "$1")}
                    {msg.streaming && (
                      <span className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-[#102a6b] dark:bg-[#facc15] animate-pulse" />
                    )}
                  </div>

                  {/* Links */}
                  {!msg.streaming && msg.links && msg.links.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {msg.links.map((lnk) =>
                        lnk.external ? (
                          <a
                            key={lnk.to + lnk.label}
                            href={lnk.to}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[#102a6b] dark:text-sky-300 hover:border-[#102a6b] transition-colors"
                          >
                            {lnk.label} <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <Link
                            key={lnk.to + lnk.label}
                            to={lnk.to}
                            onClick={() => setIsOpen(false)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[#102a6b] dark:text-sky-300 hover:border-[#102a6b] transition-colors"
                          >
                            {lnk.label} →
                          </Link>
                        )
                      )}
                    </div>
                  )}

                  {/* Class Selection Chips */}
                  {!msg.streaming && msg.classOptions && flow.kind === "admission" && flow.step === "class" && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.classOptions.map((cls) => (
                        <button
                          key={cls}
                          type="button"
                          onClick={() => handleSend(cls)}
                          className="text-[11px] font-medium px-2.5 py-1 rounded-full border bg-background hover:bg-[#1d4ed8] hover:text-white hover:border-[#1d4ed8] transition-colors"
                        >
                          {cls}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Role Selection Chips */}
                  {!msg.streaming && msg.roleOptions && flow.kind === "review" && flow.step === "role" && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.roleOptions.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleSend(opt.label)}
                          className="text-[11px] font-medium px-3 py-1 rounded-full border bg-background hover:bg-[#1d4ed8] hover:text-white hover:border-[#1d4ed8] transition-colors"
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Confirmation Buttons */}
                  {!msg.streaming &&
                    msg.confirmType === "admission" &&
                    flow.kind === "admission" &&
                    flow.step === "confirm" && (
                      <div className="flex gap-2 pt-1">
                        <Button
                          size="sm"
                          disabled={isSubmitting}
                          onClick={submitAdmission}
                          className="h-8 text-xs gap-1.5"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {isSubmitting ? "Submitting..." : "Submit Application"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isSubmitting}
                          onClick={cancelCurrentFlow}
                          className="h-8 text-xs"
                        >
                          Cancel
                        </Button>
                      </div>
                    )}

                  {!msg.streaming &&
                    msg.confirmType === "review" &&
                    flow.kind === "review" &&
                    flow.step === "confirm" && (
                      <div className="flex gap-2 pt-1">
                        <Button
                          size="sm"
                          disabled={isSubmitting}
                          onClick={submitReview}
                          className="h-8 text-xs gap-1.5"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {isSubmitting ? "Submitting..." : "Submit Review"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isSubmitting}
                          onClick={cancelCurrentFlow}
                          className="h-8 text-xs"
                        >
                          Cancel
                        </Button>
                      </div>
                    )}

                  {/* Quick Replies */}
                  {!msg.streaming && msg.quickReplies && msg.quickReplies.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.quickReplies.map((qr) => (
                        <button
                          key={qr}
                          type="button"
                          onClick={() => handleSend(qr)}
                          className="text-[11.5px] font-medium px-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-[#102a6b] hover:text-[#102a6b] hover:bg-slate-50 transition-colors shadow-[0_1px_1px_rgba(15,23,42,0.03)]"
                        >
                          {qr}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {msg.sender === "user" && (
                  <div className="h-7 w-7 rounded-full bg-[#facc15] text-[#102a6b] flex items-center justify-center shrink-0 shadow-sm">
                    <User className="h-3.5 w-3.5" />
                  </div>
                )}
              </div>
            ))}

            {isTyping && (
              <div className="flex gap-2.5 items-center">
                <div className="h-7 w-7 rounded-full bg-[#102a6b] text-[#facc15] flex items-center justify-center shrink-0 shadow-sm">
                  <Sparkles className="h-3.5 w-3.5" />
                </div>
                <div className="rounded-2xl rounded-bl-md bg-white dark:bg-slate-900 border border-slate-200/85 dark:border-slate-800 px-3.5 py-2.5 flex items-center gap-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce" />
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:0.15s]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:0.3s]" />
                </div>
              </div>
            )}
            <div ref={scrollEndRef} />
          </div>

          {/* Input Form */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (isListening) stopVoiceInput();
              handleSend();
            }}
            className="px-3 py-2.5 border-t border-slate-200/85 dark:border-slate-800 bg-white dark:bg-slate-950 flex items-center gap-1.5 shrink-0"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isListening
                  ? "Listening... speak now"
                  : flow.kind === "admission"
                  ? "Type your answer..."
                  : flow.kind === "review"
                  ? "Type your review details..."
                  : `Ask ${settings.botName} anything...`
              }
              className={cn(
                "flex-1 h-9 rounded-full px-3.5 text-base sm:text-[13.5px] bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 focus-visible:ring-1 focus-visible:ring-[#102a6b]",
                isListening && "border-red-500 ring-1 ring-red-400/50"
              )}
              disabled={isSubmitting}
            />
            <Button
              type="button"
              size="icon"
              variant={isListening ? "destructive" : "outline"}
              onClick={toggleVoiceInput}
              disabled={isSubmitting}
              aria-label={isListening ? "Stop voice input" : "Voice to text"}
              title={isListening ? "Stop listening" : "Voice to text"}
              className={cn(
                "h-9 w-9 rounded-full shrink-0",
                !isListening && "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:text-[#102a6b] hover:bg-slate-100",
                isListening && "animate-pulse"
              )}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </Button>
            {input.trim() ? (
              <Button
                type="submit"
                size="icon"
                className="h-9 w-9 rounded-full shrink-0 bg-[#102a6b] hover:bg-[#1d4ed8] text-[#facc15] shadow-sm"
                disabled={isSubmitting}
                aria-label="Send message"
              >
                <Send className="h-4 w-4" />
              </Button>
            ) : (
              <Button
                type="button"
                size="icon"
                onClick={startVoiceMode}
                disabled={isSubmitting}
                aria-label="Start Voice-to-Voice chat"
                title="Voice-to-Voice chat (talk with Mr. Shubhu)"
                className="h-9 w-9 rounded-full shrink-0 bg-[#102a6b] hover:bg-[#1d4ed8] text-[#facc15] shadow-sm"
              >
                <AudioLines className="h-4 w-4" />
              </Button>
            )}
          </form>
            </>
          )}
          </div>
        </div>
      )}

      {/* 3D Animated Robot Mascot Launcher */}
      <ShubhuRobotMascot
        settings={settings}
        isChatOpen={isOpen}
        onOpenChat={handleOpenChat}
      />
    </>
  );
};
