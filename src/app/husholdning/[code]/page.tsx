import type { Metadata } from "next";
import { HouseholdPlan } from "@/components/household-plan";

export const metadata: Metadata = {
  title: "Husholdning",
  description:
    "Fælles rengøringsplan. Ugens pligter kommer frem, når intervallet er gået.",
};

type Props = {
  params: Promise<{ code: string }>;
};

export default async function HouseholdPlanPage({ params }: Props) {
  const { code } = await params;
  return (
    <main className="relative z-10 flex-1">
      <HouseholdPlan code={code.toUpperCase()} />
    </main>
  );
}
