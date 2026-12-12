"use client";

import { useEffect, useRef, useState } from "react";
import { RoomScene, type RoomRig } from "@/components/three/room/RoomScene";

/**
 * Development page for the room. `?poster` hides the slider and the Next.js
 * dev badge, so tools/room_poster.mjs can photograph the opening shot.
 */
export default function RoomDev() {
  const rig = useRef<RoomRig>({ p: 0 });
  const [p, setP] = useState(0);
  const [poster, setPoster] = useState(false);
  useEffect(() => {
    setPoster(new URLSearchParams(window.location.search).has("poster"));
  }, []);
  return (
    <main className="fixed inset-0 bg-black text-white">
      {poster && <style>{"nextjs-portal{display:none!important}"}</style>}
      <RoomScene rig={rig} drift={!poster} />
      {!poster && (
        <label className="absolute right-4 bottom-4 left-4 flex items-center gap-3 text-xs">
          zoom
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={p}
            onChange={(e) => {
              const v = Number(e.target.value);
              rig.current.p = v;
              setP(v);
            }}
            className="flex-1"
          />
          {p.toFixed(2)}
        </label>
      )}
    </main>
  );
}
