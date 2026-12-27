import type { Metadata } from "next";
import { WhereList } from "@/components/where-list";

export const metadata: Metadata = {
  title: "Hvor-liste",
  description:
    "Fælles Hvor-liste — gem egne kategorier og GPS-koordinater på gåturen, så I nemt finder tilbage senere.",
};

type Props = {
  params: Promise<{ code: string }>;
};

export default async function WhereListPage({ params }: Props) {
  const { code } = await params;
  return (
    <main className="relative z-10 flex-1">
      <WhereList code={code.toUpperCase()} />
    </main>
  );
}
