import type { Metadata } from "next";
import { HouseholdEntry } from "@/components/household-entry";

export const metadata: Metadata = {
  title: "Husholdning",
  description:
    "Fælles rengøringsplan. Ugens pligter kommer frem, når intervallet er gået.",
};

export default function HouseholdEntryPage() {
  return (
    <main className="relative z-10 flex-1">
      <HouseholdEntry />
    </main>
  );
}
