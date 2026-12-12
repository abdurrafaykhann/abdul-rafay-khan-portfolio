"use client";

import { useEffect, useRef, useState } from "react";
import { useMotionEnabled } from "@/lib/motion/use-motion";
import { AskChatLazy } from "./AskChatLazy";
import { RobotArt } from "./RobotArt";
import { useRobotEyes } from "./useRobotEyes";
import "./robot.css";

/**
 * The Ask robot: it sits in the bottom-right corner holding an "Ask my AI"
 * banner, and opens the chat in a dialog. It only floats very gently and its
 * eyes follow the pointer; it does not move around while you scroll. Plain mode
 * and reduced motion get a completely still robot.
 */
export function AskLauncher() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const motion = useMotionEnabled();

  useRobotEyes(button, motion);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        button.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="ask-dialog"
        className="ask-robot"
      >
        <span className="sr-only">{open ? "Close" : "Ask my AI"}</span>
        <RobotArt />
      </button>

      {open && (
        <div
          id="ask-dialog"
          ref={panel}
          role="dialog"
          aria-label="Ask my AI"
          className="fixed right-4 bottom-44 z-40 max-h-[70svh] w-[min(92vw,34rem)] overflow-y-auto rounded-[28px] border-2 border-[#D7E2EA]/40 bg-[#0C0C0C]/95 p-5 shadow-2xl backdrop-blur sm:right-6 sm:bottom-48 sm:p-6"
        >
          <p className="mb-4 text-xs tracking-widest text-[#D7E2EA]/70 uppercase">
            Ask my AI · answers come only from Rafay&rsquo;s own content
          </p>
          <AskChatLazy autoFocus />
        </div>
      )}
    </>
  );
}
