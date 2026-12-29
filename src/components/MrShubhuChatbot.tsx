import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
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
  Volume2,
  VolumeX,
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

// Strips markdown & symbols so Mr. Shubhu reads replies naturally
function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[•★#`_~]/g, " ")
    .replace(/\|/g, ", ")
    .replace(/\n+/g, ". ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

// Picks the sharpest, brightest English voice available (avoids deep male defaults like David/Mark)
function pickShubhuVoice(cachedVoices?: SpeechSynthesisVoice[]): {
  voice: SpeechSynthesisVoice | null;
  isMaleFallback: boolean;
} {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) {
    return { voice: null, isMaleFallback: false };
  }
  const voices =
    cachedVoices && cachedVoices.length > 0
      ? cachedVoices
      : window.speechSynthesis.getVoices();
  if (!voices.length) return { voice: null, isMaleFallback: false };

  const maleNames = [
    "david",
    "mark",
    "george",
    "daniel",
    "alex",
    "guy",
    "richard",
    "james",
    "ravi",
    "prabhat",
    "ryan",
    "eric",
    "andrew",
    "brian",
    "uk english male",
  ];
  const isLikelyMale = (name: string) => {
    const l = name.toLowerCase();
    return maleNames.some((m) => l.includes(m));
  };

  // Ordered from cutest / sharpest / clearest to standard bright female
  const preferred = [
    "Microsoft Ana Online",
    "Microsoft Ana",
    "Microsoft Aria Online",
    "Microsoft Jenny Online",
    "Microsoft Sonia Online",
    "Google UK English Female",
    "Samantha",
    "Microsoft Zira",
    "Microsoft Hazel",
    "Karen",
    "Moira",
    "Tessa",
    "Fiona",
    "Victoria",
    "Google US English",
  ];

  const englishVoices = voices.filter((v) => v.lang.toLowerCase().startsWith("en"));
  const pool = englishVoices.length > 0 ? englishVoices : voices;

  for (const name of preferred) {
    const match = pool.find((v) =>
      v.name.toLowerCase().includes(name.toLowerCase())
    );
    if (match) {
      return { voice: match, isMaleFallback: isLikelyMale(match.name) };
    }
  }

  const femaleMatch = pool.find(
    (v) =>
      !isLikelyMale(v.name) &&
      (v.name.toLowerCase().includes("female") ||
        v.name.toLowerCase().includes("natural") ||
        v.name.toLowerCase().includes("neural"))
  );
  if (femaleMatch) {
    return { voice: femaleMatch, isMaleFallback: false };
  }

  const nonMale = pool.find((v) => !isLikelyMale(v.name));
  if (nonMale) {
    return { voice: nonMale, isMaleFallback: false };
  }

  return { voice: pool[0], isMaleFallback: true };
}

// Breaks text into short crisp sentences so Chrome speechSynthesis never garbles or stalls
function splitIntoSpeechChunks(text: string): string[] {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";
  for (const s of sentences) {
    if ((current + " " + s).trim().length <= 160) {
      current = (current + " " + s).trim();
    } else {
      if (current) chunks.push(current);
      current = s;
    }
  }
  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [text];
}

export const MrShubhuChatbot = () => {
  const { toast } = useToast();
  const { settings, knowledge } = useChatbotData(true);

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [stageAnim, setStageAnim] = useState<RobotAnimation>("Idle");
  const [flow, setFlow] = useState<ActiveFlow>({ kind: "idle" });
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const scrollEndRef = useRef<HTMLDivElement>(null);
  const streamTimerRef = useRef<number | null>(null);
  const flushStreamRef = useRef<(() => void) | null>(null);
  const animTimerRef = useRef<number | null>(null);
  const recognitionRef = useRef<any>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const speechSessionRef = useRef(0);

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

  useEffect(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    const loadVoices = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) voicesRef.current = list;
    };
    loadVoices();
    window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
    return () => {
      window.speechSynthesis.removeEventListener?.("voiceschanged", loadVoices);
    };
  }, []);

  const stopShubhuSpeech = () => {
    speechSessionRef.current += 1;
    try {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore synthesis cancel errors
    }
  };

  const speakShubhuText = (rawText: string) => {
    if (!voiceEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) {
      return;
    }
    const clean = cleanTextForSpeech(rawText);
    if (!clean) return;

    const sessionId = speechSessionRef.current + 1;
    speechSessionRef.current = sessionId;

    try {
      window.speechSynthesis.cancel();
      const { voice, isMaleFallback } = pickShubhuVoice(voicesRef.current);
      const chunks = splitIntoSpeechChunks(clean);
      // Natural crisp pitch: bright & cute without sounding distorted or deep
      const pitch = isMaleFallback ? 1.65 : voice?.name.toLowerCase().includes("ana") ? 1.1 : 1.35;

      chunks.forEach((chunk, index) => {
        const utterance = new SpeechSynthesisUtterance(chunk);
        if (voice) utterance.voice = voice;
        utterance.lang = voice?.lang || "en-US";
        utterance.pitch = pitch;
        utterance.rate = 1.0;
        utterance.volume = 1.0;

        if (index === chunks.length - 1) {
          utterance.onend = () => {
            if (speechSessionRef.current === sessionId) {
              setStageAnim((cur) => (cur === "Talk" ? "Idle" : cur));
            }
          };
          utterance.onerror = () => {
            if (speechSessionRef.current === sessionId) {
              setStageAnim((cur) => (cur === "Talk" ? "Idle" : cur));
            }
          };
        }

        window.speechSynthesis.speak(utterance);
      });
    } catch {
      // Ignore browser speech synthesis restrictions
    }
  };

  useEffect(() => {
    return () => {
      if (streamTimerRef.current !== null) window.clearInterval(streamTimerRef.current);
      if (animTimerRef.current !== null) window.clearTimeout(animTimerRef.current);
      stopShubhuSpeech();
      try {
        recognitionRef.current?.stop?.();
      } catch {
        // ignore stop errors
      }
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopShubhuSpeech();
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

  useEffect(() => {
    if (!voiceEnabled) {
      stopShubhuSpeech();
    }
  }, [voiceEnabled]);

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

    // Stop Shubhu from talking while the user speaks into the microphone
    stopShubhuSpeech();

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
  };

  const pushBotMessage = (msg: Omit<ChatMessage, "id" | "sender">) => {
    stopActiveStream(true);
    const fullText = msg.text;
    const msgId = makeId();
    setIsTyping(true);
    playStageAnimation("Think");

    window.setTimeout(() => {
      setIsTyping(false);
      const talkDurationMs = Math.min(18000, Math.max(1500, fullText.length * 55));
      playStageAnimation("Talk", talkDurationMs);
      speakShubhuText(fullText);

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
    stopShubhuSpeech();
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
                onClick={() => setVoiceEnabled((prev) => !prev)}
                title={voiceEnabled ? "Mute Mr. Shubhu voice" : "Unmute Mr. Shubhu voice"}
                aria-label={voiceEnabled ? "Mute Mr. Shubhu voice" : "Unmute Mr. Shubhu voice"}
                className="p-1.5 rounded-full hover:bg-white/15 text-white/85 hover:text-white transition-colors"
              >
                {voiceEnabled ? (
                  <Volume2 className="h-4 w-4 text-[#facc15]" />
                ) : (
                  <VolumeX className="h-4 w-4 text-white/60" />
                )}
              </button>
              <button
                type="button"
                onClick={resetChat}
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
              aria-label={isListening ? "Stop voice input" : "Speak to Mr. Shubhu"}
              title={isListening ? "Stop listening" : "Speak your message (voice-to-text)"}
              className={cn(
                "h-9 w-9 shrink-0",
                !isListening && "border-[#1d4ed8]/40 text-[#102a6b] hover:bg-[#eff6ff]",
                isListening && "animate-pulse"
              )}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </Button>
            <Button
              type="submit"
              size="icon"
              className="h-9 w-9 shrink-0 bg-[#facc15] hover:bg-yellow-400 text-[#102a6b]"
              disabled={!input.trim() || isSubmitting}
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </Button>
          </form>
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
