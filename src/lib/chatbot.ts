export interface ChatbotCustomFaq {
  id: string;
  question: string;
  keywords: string;
  answer: string;
}

export interface ChatbotSettings {
  enabled: boolean;
  botName: string;
  tagline: string;
  headerSubtext: string;
  welcomeMessage: string;
  admissionsOpen: boolean;
  admissionsAcademicYear: string;
  admissionsClosedMessage: string;
  openClasses: string[];
  reviewsEnabled: boolean;
  roamingMascotEnabled: boolean;
  geminiApiKey: string;
  customFaqs: ChatbotCustomFaq[];
}

export const CHATBOT_SETTINGS_KEY = "chatbot_settings";

export const ALL_ADMISSION_CLASSES = [
  "Nursery",
  "LKG",
  "UKG",
  "Class 1",
  "Class 2",
  "Class 3",
  "Class 4",
  "Class 5",
  "Class 6",
  "Class 7",
  "Class 8",
  "Class 9",
  "Class 11 (+2)",
];

export const DEFAULT_CHATBOT_SETTINGS: ChatbotSettings = {
  enabled: true,
  botName: "Mr. Shubhu",
  tagline: "Shubharambha Academy AI Assistant",
  headerSubtext: "Admission Opens 2083",
  welcomeMessage:
    "Namaste! I'm Mr. Shubhu, your virtual guide for Shubharambha Academy. Ask me about our programs, events, news, teachers, or achievers — or I can help you register for admission or leave a review right here!",
  admissionsOpen: true,
  admissionsAcademicYear: "2083",
  admissionsClosedMessage:
    "Admissions are currently closed at the moment. Please check back soon or reach out to our office at +977 9855066668 / academyshubharambha52@gmail.com for inquiries.",
  openClasses: [
    "Nursery",
    "LKG",
    "UKG",
    "Class 1",
    "Class 2",
    "Class 3",
    "Class 4",
    "Class 5",
    "Class 6",
    "Class 7",
    "Class 8",
    "Class 9",
  ],
  reviewsEnabled: true,
  roamingMascotEnabled: true,
  geminiApiKey: "",
  customFaqs: [],
};

export function parseChatbotSettings(raw?: string | null): ChatbotSettings {
  if (!raw) return DEFAULT_CHATBOT_SETTINGS;
  try {
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_CHATBOT_SETTINGS,
      ...parsed,
      botName:
        typeof parsed?.botName === "string" && parsed.botName.trim()
          ? parsed.botName.trim()
          : DEFAULT_CHATBOT_SETTINGS.botName,
      openClasses: Array.isArray(parsed?.openClasses)
        ? parsed.openClasses.filter((c: unknown): c is string => typeof c === "string")
        : DEFAULT_CHATBOT_SETTINGS.openClasses,
      customFaqs: Array.isArray(parsed?.customFaqs)
        ? parsed.customFaqs.filter(
            (f: unknown): f is ChatbotCustomFaq =>
              Boolean(
                f &&
                  typeof (f as ChatbotCustomFaq).id === "string" &&
                  typeof (f as ChatbotCustomFaq).question === "string" &&
                  typeof (f as ChatbotCustomFaq).answer === "string"
              )
          )
        : [],
    };
  } catch {
    return DEFAULT_CHATBOT_SETTINGS;
  }
}
