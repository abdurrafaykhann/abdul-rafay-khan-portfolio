import type { Metadata } from "next";
import RoomDev from "@/components/dev/RoomDev";

export const metadata: Metadata = {
  title: "Room (dev)",
  robots: { index: false },
};

/** Development only: the 3D room hero in progress. */
export default function RoomDevPage() {
  return <RoomDev />;
}
