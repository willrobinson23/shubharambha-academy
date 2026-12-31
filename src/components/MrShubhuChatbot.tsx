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
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [voiceCaption, setVoiceCaption] = useState("");
  const [stageAnim, setStageAnim] = useState<RobotAnimation>("Idle");
  const [flow, setFlow] = useState<ActiveFlow>({ kind: "idle" });
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const streamTimerRef = useRef<number | null>(null);
  const flushStreamRef = useRef<(() => void) | null>(null);
  const animTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);
  const voiceRecognitionRef = useRef<any>(null);
  const voiceModeRef = useRef(false);
  const voiceSessionRef = useRef(0);
  const voiceSilenceCountRef = useRef(0);
  const messagesRef = useRef<ChatMessage[]>([]);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const activeAudioUrlRef = useRef<string | null>(null);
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

  const SILENT_WAV_URI =
    "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

  const ensureAudioElement = () => {
    return activeAudioRef.current;
  };

  // Must be called synchronously inside a user tap so iOS Safari & Android Chrome allow async playback,
  // and resolves after releasing audio focus so SpeechRecognition.start() never collides on mobile.
  const unlockMobileAudio = (): Promise<void> =>
    new Promise((resolve) => {
      const audio = ensureAudioElement();
      if (!audio) {
        resolve();
        return;
      }
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        audio.muted = false;
        resolve();
      };
      const fallback = window.setTimeout(finish, 180);
      try {
        audio.muted = true;
        audio.src = SILENT_WAV_URI;
        const p = audio.play();
        if (p) {
          p.then(() => {
            audio.pause();
            audio.currentTime = 0;
            window.clearTimeout(fallback);
            window.setTimeout(finish, 60);
          }).catch(() => {
            window.clearTimeout(fallback);
            finish();
          });
        } else {
          window.clearTimeout(fallback);
          finish();
        }
      } catch {
        window.clearTimeout(fallback);
        finish();
      }
    });

  const stopShubhuAudio = () => {
    audioSessionRef.current += 1;
    if (ttsAbortRef.current) {
      ttsAbortRef.current.abort();
      ttsAbortRef.current = null;
    }
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.onplay = null;
      activeAudioRef.current.onended = null;
      activeAudioRef.current.onerror = null;
    }
    if (activeAudioUrlRef.current) {
      URL.revokeObjectURL(activeAudioUrlRef.current);
      activeAudioUrlRef.current = null;
    }
  };

  const fetchTtsBlob = async (text: string, signal: AbortSignal): Promise<Blob | null> => {
    try {
      const res = await fetch("/.netlify/functions/shubhu-tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({ text }),
      });
      if (!res.ok) return null;
      return await res.blob();
    } catch {
      return null;
    }
  };

  const playBlobOnce = (blob: Blob, sessionId: number): Promise<void> =>
    new Promise((resolve) => {
      if (audioSessionRef.current !== sessionId) {
        resolve();
        return;
      }
      const audio = ensureAudioElement();
      if (!audio) {
        resolve();
        return;
      }
      const url = URL.createObjectURL(blob);
      activeAudioUrlRef.current = url;
      audio.muted = false;
      audio.src = url;
      audio.load();

      const cleanup = () => {
        audio.onplay = null;
        audio.onended = null;
        audio.onerror = null;
        if (activeAudioUrlRef.current === url) {
          URL.revokeObjectURL(url);
          activeAudioUrlRef.current = null;
        } else {
          URL.revokeObjectURL(url);
        }
        resolve();
      };

      audio.onplay = () => {
        if (audioSessionRef.current === sessionId) {
          playStageAnimation("Talk");
        }
      };
      audio.onended = cleanup;
      audio.onerror = cleanup;

      const startPlayback = () => {
        if (audioSessionRef.current !== sessionId) {
          cleanup();
          return;
        }
        audio.play().catch(cleanup);
      };

      // Brief delay on mobile lets OS switch from mic recording back to media speaker routing
      const isMobile =
        typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
      if (isMobile) {
        window.setTimeout(startPlayback, 220);
      } else {
        startPlayback();
      }
    });

  const prepareFishAudio = (rawText: string) => {
    const clean = cleanTextForSpeech(rawText);
    if (!clean) return null;

    stopShubhuAudio();
    const sessionId = audioSessionRef.current;
    const controller = new AbortController();
    ttsAbortRef.current = controller;

    // Single request for the entire reply prevents mid-sentence pauses and voice/pitch shifts
    const blobPromise = fetchTtsBlob(clean, controller.signal);

    return {
      firstReady: blobPromise,
      playAll: async () => {
        try {
          const blob = await blobPromise;
          if (!blob || audioSessionRef.current !== sessionId || controller.signal.aborted) {
            return;
          }
          await playBlobOnce(blob, sessionId);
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

  const stopVoiceModeRecognition = () => {
    if (voiceRecognitionRef.current) {
      try {
        voiceRecognitionRef.current.onresult = null;
        voiceRecognitionRef.current.onerror = null;
        voiceRecognitionRef.current.onend = null;
        voiceRecognitionRef.current.stop?.();
      } catch {
        // ignore stop errors
      }
      voiceRecognitionRef.current = null;
    }
  };

  const exitVoiceMode = () => {
    voiceModeRef.current = false;
    voiceSessionRef.current += 1;
    stopVoiceModeRecognition();
    stopShubhuAudio();
    setVoiceModeOpen(false);
    setVoiceTranscript("");
    setVoiceCaption("");
    setVoicePhase("paused");
    setStageAnim("Idle");
  };

  const interruptShubhuSpeaking = () => {
    stopVoiceModeRecognition();
    stopShubhuAudio();
    voiceSessionRef.current += 1;
    voiceSilenceCountRef.current = 0;
    setStageAnim("Idle");
    setVoicePhase("interrupting");
    setVoiceCaption("Listening...");
  };

  const startBargeInListener = (spokenReplyText: string, sessionId: number) => {
    if (!voiceModeRef.current || voiceSessionRef.current !== sessionId) return;
    // Mobile browsers switch to call-audio routing or mute speaker output if mic runs during playback
    if (typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => any;
      webkitSpeechRecognition?: new () => any;
    };
    const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRecognitionCtor) return;

    stopVoiceModeRecognition();

    const normalizedReply = spokenReplyText
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const interruptKeywords = ["stop", "wait", "hey", "shubhu", "hold", "excuse", "quiet"];

    try {
      const bargeRec = new SpeechRecognitionCtor();
      bargeRec.lang = "en-US";
      bargeRec.interimResults = true;
      bargeRec.continuous = true;
      bargeRec.maxAlternatives = 1;
      voiceRecognitionRef.current = bargeRec;

      bargeRec.onresult = (event: any) => {
        if (!voiceModeRef.current || voiceSessionRef.current !== sessionId) return;
        let combined = "";
        for (let i = event.resultIndex || 0; i < event.results.length; i += 1) {
          combined += event.results[i][0]?.transcript || "";
        }
        const normalizedUser = combined
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, " ")
          .replace(/\s+/g, " ")
          .trim();

        if (!normalizedUser) return;
        const userWords = normalizedUser.split(" ").filter((w) => w.length >= 2);
        const hasKeyword = interruptKeywords.some((kw) => userWords.includes(kw));
        const isEcho = normalizedReply.includes(normalizedUser);

        if (hasKeyword || (userWords.length >= 2 && !isEcho)) {
          interruptShubhuSpeaking();
        }
      };

      bargeRec.onerror = () => {
        // Ignore barge-in errors so playback continues smoothly
      };

      bargeRec.start();
    } catch {
      // Ignore if browser blocks concurrent recognition
    }
  };

  const startVoiceModeTurn = () => {
    if (!voiceModeRef.current) return;

    const win = window as unknown as {
      SpeechRecognition?: new () => any;
      webkitSpeechRecognition?: new () => any;
    };
    const SpeechRecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      toast({
        title: "Voice chat not supported",
        description: "Please use Chrome, Edge, or Safari for Voice-to-Voice chat.",
        variant: "destructive",
      });
      exitVoiceMode();
      return;
    }

    stopVoiceModeRecognition();
    const sessionId = voiceSessionRef.current;

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = "en-US";
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;
      voiceRecognitionRef.current = recognition;

      let latestTranscript = "";
      let submitted = false;

      setVoicePhase("listening");
      setVoiceTranscript("");

      const handleSpokenQuery = async (spoken: string) => {
        if (submitted || !voiceModeRef.current || voiceSessionRef.current !== sessionId) return;
        submitted = true;
        voiceSilenceCountRef.current = 0;
        stopVoiceModeRecognition();

        setVoicePhase("thinking");
        setVoiceTranscript(spoken);
        setVoiceCaption("");
        playStageAnimation("Think");

        const userMsg: ChatMessage = { id: makeId(), sender: "user", text: spoken };
        const nextHistory = [...messagesRef.current, userMsg];
        setMessages(nextHistory);

        const reply = await askMrShubhuWithOptionalAI(
          spoken,
          nextHistory.map((m) => ({ sender: m.sender, text: m.text })),
          settings,
          knowledge,
          { voiceMode: true }
        );

        if (!voiceModeRef.current || voiceSessionRef.current !== sessionId) return;

        const botMsg: ChatMessage = {
          id: makeId(),
          sender: "bot",
          text: reply.text,
          quickReplies: reply.quickReplies,
          links: reply.links,
        };
        setMessages((prev) => [...prev, botMsg]);

        const prepared = prepareFishAudio(reply.text);
        if (prepared) {
          // Wait for the audio file so "Speaking..." and voice start together with zero delay
          await Promise.race([
            prepared.firstReady,
            new Promise((resolve) => window.setTimeout(resolve, 10000)),
          ]);
        }

        if (!voiceModeRef.current || voiceSessionRef.current !== sessionId) return;

        setVoicePhase("speaking");
        setVoiceCaption(reply.text.replace(/\*\*(.*?)\*\*/g, "$1"));
        playStageAnimation("Talk");
        startBargeInListener(reply.text, sessionId);

        if (prepared) {
          await prepared.playAll();
        }

        if (!voiceModeRef.current || voiceSessionRef.current !== sessionId) return;
        stopVoiceModeRecognition();
        setStageAnim("Idle");
        const isMobile =
          typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
        window.setTimeout(() => {
          if (voiceModeRef.current && voiceSessionRef.current === sessionId) {
            startVoiceModeTurn();
          }
        }, isMobile ? 350 : 80);
      };

      recognition.onresult = (event: any) => {
        if (!voiceModeRef.current || voiceSessionRef.current !== sessionId) return;
        let combined = "";
        let hasFinal = false;
        for (let i = 0; i < event.results.length; i += 1) {
          const res = event.results[i];
          combined += res[0]?.transcript || "";
          if (res.isFinal) hasFinal = true;
        }
        latestTranscript = combined.trim();
        setVoiceTranscript(latestTranscript);
        if (hasFinal && latestTranscript) {
          void handleSpokenQuery(latestTranscript);
        }
      };

      recognition.onerror = (event: any) => {
        if (!voiceModeRef.current || voiceSessionRef.current !== sessionId) return;
        if (event?.error === "not-allowed" || event?.error === "service-not-allowed") {
          setVoicePhase("paused");
          setVoiceCaption("Microphone permission is blocked. Allow mic access and tap to resume.");
          toast({
            title: "Microphone permission blocked",
            description: "Please allow microphone access in your browser for Voice-to-Voice chat.",
            variant: "destructive",
          });
        } else if (event?.error === "no-speech") {
          voiceSilenceCountRef.current += 1;
          if (voiceSilenceCountRef.current >= 3) {
            setVoicePhase("paused");
            setVoiceCaption("Paused due to silence. Tap the orb or mic to speak.");
          }
        }
      };

      recognition.onend = () => {
        if (!voiceModeRef.current || voiceSessionRef.current !== sessionId || submitted) return;
        if (latestTranscript) {
          void handleSpokenQuery(latestTranscript);
        } else if (voiceSilenceCountRef.current < 3) {
          window.setTimeout(() => {
            if (voiceModeRef.current && voiceSessionRef.current === sessionId) {
              startVoiceModeTurn();
            }
          }, 250);
        } else {
          setVoicePhase("paused");
        }
      };

      recognition.start();
    } catch {
      setVoicePhase("paused");
      setVoiceCaption("Tap the orb or mic to start speaking.");
    }
  };

  const startVoiceMode = () => {
    if (isListening) stopVoiceInput();
    stopActiveStream(true);
    stopShubhuAudio();
    voiceSilenceCountRef.current = 0;
    voiceSessionRef.current += 1;
    const sessionId = voiceSessionRef.current;
    voiceModeRef.current = true;
    setVoiceModeOpen(true);
    setVoiceTranscript("");
    setVoiceCaption(`Speak naturally — ${settings.botName} will listen and reply out loud.`);
    fetch("/.netlify/functions/shubhu-tts", { method: "OPTIONS" }).catch(() => {});
    void unlockMobileAudio().then(() => {
      if (voiceModeRef.current && voiceSessionRef.current === sessionId) {
        startVoiceModeTurn();
      }
    });
  };

  const toggleVoiceModeMic = () => {
    if (voicePhase === "speaking") {
      interruptShubhuSpeaking();
      return;
    }
    if (voicePhase === "interrupting") {
      return;
    }
    if (voicePhase === "paused") {
      voiceSilenceCountRef.current = 0;
      voiceSessionRef.current += 1;
      const sessionId = voiceSessionRef.current;
      void unlockMobileAudio().then(() => {
        if (voiceModeRef.current && voiceSessionRef.current === sessionId) {
          startVoiceModeTurn();
        }
      });
      return;
    }
    if (voicePhase === "listening") {
      stopVoiceModeRecognition();
      voiceSessionRef.current += 1;
      setVoicePhase("paused");
      setVoiceCaption("Mic paused. Tap the orb or mic to resume.");
    }
  };

  useEffect(() => {
    return () => {
      if (streamTimerRef.current !== null) window.clearInterval(streamTimerRef.current);
      if (animTimerRef.current !== null) window.clearTimeout(animTimerRef.current);
      voiceModeRef.current = false;
      stopVoiceModeRecognition();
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
      recognition.lang = "en-US";
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      const baseInput = input.trim();

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i += 1) {
          transcript += event.results[i][0]?.transcript || "";
        }
        const combined = baseInput ? `${baseInput} ${transcript}`.trim() : transcript.trim();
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

  const handleOpenChat = () => {
    setIsOpen(true);
    playStageAnimation("Wave", 2500);
    // Warm up the Netlify TTS function so the first voice reply has no cold-start delay
    fetch("/.netlify/functions/shubhu-tts", { method: "OPTIONS" }).catch(() => {});
  };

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
          className="fixed bottom-3 left-3 right-3 sm:left-auto sm:bottom-5 sm:right-6 z-50 w-auto sm:w-[390px] max-w-[390px] mx-auto sm:mx-0 flex flex-col animate-in fade-in slide-in-from-bottom-4 duration-200"
        >
          {/* 3D Robot Peeking From Behind the Top Edge of the Chat Box */}
          <div className="relative h-12 sm:h-16 w-full pointer-events-none select-none overflow-hidden sm:overflow-visible z-0 flex items-end justify-start pl-3 sm:pl-4">
            <div className="relative w-20 h-20 sm:w-28 sm:h-28 translate-y-9 sm:translate-y-12 shrink-0">
              <Shubhu3DRobot animation={stageAnim} orbit="15deg 82deg auto" />
            </div>
            {(stageAnim === "Think" || stageAnim === "Talk" || stageAnim === "Wave") && (
              <span className="mb-1.5 sm:mb-2 -ml-3 sm:-ml-5 text-[10px] sm:text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#facc15] text-[#102a6b] border border-[#102a6b]/20 shadow-md animate-in fade-in zoom-in-95 duration-200">
                {stageAnim === "Think"
                  ? "Thinking..."
                  : stageAnim === "Talk"
                  ? "Speaking..."
                  : "Hello!"}
              </span>
            )}
          </div>

          <div className="relative z-10 h-[460px] sm:h-[500px] max-h-[calc(100dvh-6.5rem)] rounded-2xl border-2 border-[#1d4ed8] bg-background shadow-2xl flex flex-col overflow-hidden">
          {/* Solid Blue & Yellow Header */}
          <div className="bg-[#102a6b] text-white px-4 py-2.5 flex items-center justify-between shrink-0 border-b-[3px] border-[#facc15]">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-emerald-400 shrink-0" />
                <h3 className="font-display font-bold text-sm sm:text-base truncate leading-tight">
                  {settings.botName}
                </h3>
                <span className="text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-[#facc15] text-[#102a6b] shrink-0">
                  AI
                </span>
              </div>
              {settings.headerSubtext && (
                <p className="text-[11px] text-[#facc15]/95 font-medium pl-4 truncate mt-0.5">
                  {settings.headerSubtext}
                </p>
              )}
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={voiceModeOpen ? exitVoiceMode : startVoiceMode}
                title={voiceModeOpen ? "Back to text chat" : "Voice-to-Voice mode"}
                aria-label={voiceModeOpen ? "Back to text chat" : "Start Voice-to-Voice mode"}
                className={cn(
                  "px-2 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 transition-colors",
                  voiceModeOpen
                    ? "bg-[#facc15] text-[#102a6b]"
                    : "bg-white/15 hover:bg-white/25 text-white"
                )}
              >
                <AudioLines className="h-3.5 w-3.5" />
                <span className="hidden xs:inline">{voiceModeOpen ? "Text" : "Voice"}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (voiceModeOpen) exitVoiceMode();
                  resetChat();
                }}
                title="Reset conversation"
                aria-label="Reset conversation"
                className="p-1.5 rounded-full hover:bg-white/15 text-white/85 hover:text-white transition-colors"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Close chat"
                aria-label="Close chat"
                className="p-1.5 rounded-full hover:bg-white/15 text-white/85 hover:text-white transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {voiceModeOpen ? (
            /* ChatGPT-style Voice-to-Voice Mode with 3D Orb */
            <div className="flex-1 flex flex-col items-center justify-between px-5 py-4 bg-[#091840] text-white overflow-hidden">
              <div className="text-center space-y-1">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider",
                    voicePhase === "listening" && "bg-sky-500/25 text-sky-200 border border-sky-400/40",
                    voicePhase === "thinking" && "bg-[#facc15]/25 text-[#facc15] border border-[#facc15]/40",
                    voicePhase === "speaking" && "bg-emerald-500/25 text-emerald-200 border border-emerald-400/40",
                    voicePhase === "interrupting" && "bg-rose-500/25 text-rose-200 border border-rose-400/40",
                    voicePhase === "paused" && "bg-white/10 text-white/75 border border-white/20"
                  )}
                >
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      voicePhase === "listening" && "bg-sky-400 animate-ping",
                      voicePhase === "thinking" && "bg-[#facc15] animate-pulse",
                      voicePhase === "speaking" && "bg-emerald-400 animate-pulse",
                      voicePhase === "interrupting" && "bg-rose-400 animate-ping",
                      voicePhase === "paused" && "bg-white/50"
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
                    : "Paused"}
                </span>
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
                className="relative w-44 h-44 sm:w-48 sm:h-48 focus:outline-none cursor-pointer"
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
              <div className="w-full min-h-[56px] max-h-[84px] overflow-y-auto text-center px-2 space-y-1">
                {voiceTranscript && (
                  <p className="text-xs sm:text-sm font-medium text-sky-200 line-clamp-2">
                    "{voiceTranscript}"
                  </p>
                )}
                {voiceCaption && (
                  <p className="text-xs text-white/85 leading-relaxed line-clamp-3">
                    {voiceCaption}
                  </p>
                )}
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
                    "h-12 w-12 rounded-full flex items-center justify-center transition-all shadow-lg",
                    voicePhase === "listening"
                      ? "bg-sky-500 text-white hover:bg-sky-400"
                      : voicePhase === "speaking"
                      ? "bg-[#facc15] text-[#102a6b] hover:bg-yellow-400"
                      : "bg-white/15 text-white hover:bg-white/25"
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
                  aria-label="End voice chat"
                  title="End voice chat"
                  className="h-12 w-12 rounded-full bg-red-600 hover:bg-red-500 text-white flex items-center justify-center transition-all shadow-lg"
                >
                  <X className="h-5 w-5" />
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
          <div className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-3.5 space-y-3 bg-secondary/20">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex gap-2 items-end w-full min-w-0",
                  msg.sender === "user" ? "justify-end" : "justify-start"
                )}
              >
                {msg.sender === "bot" && (
                  <div className="h-7 w-7 rounded-full bg-[#102a6b] text-[#facc15] flex items-center justify-center shrink-0">
                    <Sparkles className="h-3.5 w-3.5" />
                  </div>
                )}

                <div
                  className={cn(
                    "max-w-[78%] min-w-0 space-y-2",
                    msg.sender === "user" && "items-end flex flex-col"
                  )}
                >
                  <div
                    className={cn(
                      "rounded-2xl px-3.5 py-2.5 text-xs sm:text-sm leading-relaxed whitespace-pre-line shadow-sm",
                      msg.sender === "user"
                        ? "bg-[#1d4ed8] text-white rounded-br-sm"
                        : "bg-background border text-foreground rounded-bl-sm"
                    )}
                  >
                    {msg.text.replace(/\*\*(.*?)\*\*/g, "$1")}
                    {msg.streaming && (
                      <span className="inline-block w-1.5 h-3.5 ml-1 align-middle bg-[#1d4ed8] animate-pulse" />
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
                            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#1d4ed8]/10 text-[#1d4ed8] hover:bg-[#1d4ed8]/20 transition-colors"
                          >
                            {lnk.label} <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <Link
                            key={lnk.to + lnk.label}
                            to={lnk.to}
                            onClick={() => setIsOpen(false)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#1d4ed8]/10 text-[#1d4ed8] hover:bg-[#1d4ed8]/20 transition-colors"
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
                          className="text-[11px] font-medium px-2.5 py-1 rounded-full border border-[#1d4ed8]/30 bg-background hover:bg-[#1d4ed8] hover:text-white transition-colors"
                        >
                          {qr}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {msg.sender === "user" && (
                  <div className="h-7 w-7 rounded-full bg-[#facc15] text-[#102a6b] flex items-center justify-center shrink-0 border border-[#102a6b]/20">
                    <User className="h-3.5 w-3.5" />
                  </div>
                )}
              </div>
            ))}

            {isTyping && (
              <div className="flex gap-2 items-center">
                <div className="h-7 w-7 rounded-full bg-[#102a6b] text-[#facc15] flex items-center justify-center shrink-0">
                  <Sparkles className="h-3.5 w-3.5" />
                </div>
                <div className="rounded-2xl rounded-bl-sm bg-background border px-3.5 py-2 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60 animate-bounce" />
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60 animate-bounce [animation-delay:0.15s]" />
                  <span className="h-1.5 w-1.5 rounded-full bg-muted-foreground/60 animate-bounce [animation-delay:0.3s]" />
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
            className="p-2.5 border-t bg-background flex items-center gap-1.5 shrink-0"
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
                "flex-1 h-9 text-base sm:text-sm border-[#1d4ed8]/40 focus-visible:ring-[#1d4ed8]",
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
                "h-9 w-9 shrink-0",
                !isListening && "border-[#1d4ed8]/40 text-[#102a6b] hover:bg-[#eff6ff]",
                isListening && "animate-pulse"
              )}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </Button>
            {input.trim() ? (
              <Button
                type="submit"
                size="icon"
                className="h-9 w-9 shrink-0 bg-[#facc15] hover:bg-yellow-400 text-[#102a6b]"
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
                className="h-9 w-9 shrink-0 rounded-full bg-[#102a6b] hover:bg-[#1d4ed8] text-[#facc15]"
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

      {/* Persistent DOM audio element for reliable mobile iOS/Android playback */}
      <audio ref={activeAudioRef} playsInline className="hidden" />

      {/* 3D Animated Robot Mascot Launcher */}
      <ShubhuRobotMascot
        settings={settings}
        isChatOpen={isOpen}
        onOpenChat={handleOpenChat}
      />
    </>
  );
};
