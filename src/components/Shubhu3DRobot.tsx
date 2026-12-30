import { useEffect, useRef } from "react";
import "@google/model-viewer";
import { cn } from "@/lib/utils";

export type RobotAnimation = "Idle" | "Wave" | "Think" | "Talk" | "Walk";

interface Shubhu3DRobotProps {
  animation?: RobotAnimation;
  orbit?: string;
  jumpToOrbit?: boolean;
  className?: string;
}

interface ModelViewerElement extends HTMLElement {
  animationName?: string;
  cameraOrbit?: string;
  play?: (options?: { repetitions?: number }) => void;
  jumpCameraToGoal?: () => void;
}

export const Shubhu3DRobot = ({
  animation = "Idle",
  orbit = "15deg 82deg auto",
  jumpToOrbit = false,
  className,
}: Shubhu3DRobotProps) => {
  const viewerRef = useRef<ModelViewerElement | null>(null);

  useEffect(() => {
    const el = viewerRef.current;
    if (!el) return;

    const applyAnimation = () => {
      el.animationName = animation;
      el.play?.();
    };

    applyAnimation();
    el.addEventListener("load", applyAnimation);
    return () => {
      el.removeEventListener("load", applyAnimation);
    };
  }, [animation]);

  useEffect(() => {
    const el = viewerRef.current;
    if (!el) return;
    el.cameraOrbit = orbit;
    if (jumpToOrbit) {
      el.jumpCameraToGoal?.();
    }
  }, [orbit, jumpToOrbit]);

  return (
    <model-viewer
      ref={viewerRef as React.RefObject<HTMLElement>}
      src="/robot.glb"
      alt="Mr. Shubhu 3D robot assistant"
      loading="eager"
      reveal="auto"
      animation-name={animation}
      autoplay
      camera-orbit={orbit}
      environment-image="neutral"
      interaction-prompt="none"
      shadow-intensity="0.4"
      style={{
        display: "block",
        width: "100%",
        height: "100%",
        maxWidth: "100%",
        backgroundColor: "transparent",
      }}
      className={cn("pointer-events-none select-none", className)}
    />
  );
};
