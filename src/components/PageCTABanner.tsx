import { Link } from "react-router-dom";
import { ArrowRight, Bot } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScrollReveal } from "@/components/ScrollReveal";

interface PageCTABannerProps {
  title?: string;
  subtitle?: string;
  primaryLabel?: string;
  primaryTo?: string;
  secondaryLabel?: string;
  secondaryTo?: string;
  showAskShubhu?: boolean;
}

export function openShubhuChat() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("open-shubhu-chat"));
  }
}

export const PageCTABanner = ({
  title = "Ready to Join Shubharambha Academy?",
  subtitle = "Admissions are open for 2083 B.S. Start your application online or chat with Mr. Shubhu for instant answers.",
  primaryLabel = "Apply for Admission",
  primaryTo = "/admission",
  secondaryLabel = "Contact School",
  secondaryTo = "/contact",
  showAskShubhu = true,
}: PageCTABannerProps) => (
  <section className="py-12 sm:py-16 bg-[#102a6b] text-white border-t-4 border-[#facc15]">
    <div className="container mx-auto px-4 max-w-4xl text-center">
      <ScrollReveal>
        <h2 className="text-2xl sm:text-3xl font-display font-bold tracking-tight">
          {title}
        </h2>
        <p className="text-slate-200 mt-3 max-w-2xl mx-auto text-sm sm:text-base leading-relaxed">
          {subtitle}
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          <Link to={primaryTo}>
            <Button
              size="lg"
              className="bg-[#facc15] hover:bg-yellow-400 text-[#102a6b] font-semibold gap-2 shadow-md"
            >
              {primaryLabel} <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link to={secondaryTo}>
            <Button
              size="lg"
              variant="outline"
              className="border-white/30 bg-white/10 hover:bg-white/20 text-white hover:text-white"
            >
              {secondaryLabel}
            </Button>
          </Link>
          {showAskShubhu && (
            <Button
              type="button"
              size="lg"
              variant="ghost"
              onClick={openShubhuChat}
              className="text-[#facc15] hover:text-yellow-300 hover:bg-white/10 gap-2"
            >
              <Bot className="h-4 w-4" /> Ask Mr. Shubhu
            </Button>
          )}
        </div>
      </ScrollReveal>
    </div>
  </section>
);
