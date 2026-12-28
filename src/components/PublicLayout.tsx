import { ReactNode } from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { StickyAdmissionCTA } from "./StickyAdmissionCTA";
import { UpdateMarquee } from "./UpdateMarquee";
import { MrShubhuChatbot } from "./MrShubhuChatbot";
import { useMarqueeData } from "@/hooks/useMarqueeData";
import { cn } from "@/lib/utils";

export const PublicLayout = ({ children }: { children: ReactNode }) => {
  const { isVisible } = useMarqueeData();

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <UpdateMarquee />
      <main
        className={cn(
          "flex-1",
          isVisible && "pt-[7.75rem] md:pt-[8.75rem] [&>section:first-of-type]:!mt-0"
        )}
      >
        {children}
      </main>
      <Footer />
      <StickyAdmissionCTA />
      <MrShubhuChatbot />
    </div>
  );
};
