import { ReactNode, Suspense, lazy } from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { StickyAdmissionCTA } from "./StickyAdmissionCTA";
import { UpdateMarquee } from "./UpdateMarquee";
import { useMarqueeData } from "@/hooks/useMarqueeData";
import { cn } from "@/lib/utils";

const MrShubhuChatbot = lazy(() =>
  import("./MrShubhuChatbot").then((m) => ({ default: m.MrShubhuChatbot }))
);

export const PublicLayout = ({ children }: { children: ReactNode }) => {
  const { isVisible } = useMarqueeData();

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip">
      <Navbar />
      <UpdateMarquee />
      <main
        className={cn(
          "flex-1",
          isVisible && "pt-[6.75rem] md:pt-[7.75rem] [&>section:first-of-type]:!mt-0"
        )}
      >
        {children}
      </main>
      <Footer />
      <StickyAdmissionCTA />
      <Suspense fallback={null}>
        <MrShubhuChatbot />
      </Suspense>
    </div>
  );
};
