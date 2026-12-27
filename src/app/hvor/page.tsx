import type { Metadata } from "next";
import { WhereEntry } from "@/components/where-entry";

export const metadata: Metadata = {
  title: "Hvor-liste",
  description:
    "Fælles Hvor-liste — gem egne kategorier og GPS-koordinater på gåturen, så I nemt finder tilbage senere.",
};

export default function WhereEntryPage() {
  return (
    <main className="relative z-10 flex-1">
      <WhereEntry />
    </main>
  );
}
