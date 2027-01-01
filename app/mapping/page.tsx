import type { Metadata } from "next";
import { getSiteMap } from "@/lib/map";
import { Explorer } from "./Explorer";

export const metadata: Metadata = {
  title: "Mapping",
  description: "Everything on this site as a map you can turn and fly through, drawn in nothing but characters.",
};

export default function MappingPage() {
  return <Explorer map={getSiteMap()} />;
}
