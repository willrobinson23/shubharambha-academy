import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { GraduationCap } from "lucide-react";

export const StickyAdmissionCTA = () => (
  <div className="fixed bottom-4 left-3 z-40 md:hidden">
    <Link to="/admission">
      <Button size="default" className="rounded-full shadow-xl bg-primary hover:bg-primary/90 gap-1.5 text-xs px-4 h-10">
        <GraduationCap className="h-4 w-4" />
        Apply Now
      </Button>
    </Link>
  </div>
);
