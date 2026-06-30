"use client";

import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";

const BattlePlayer = dynamic(() => import("@/components/battles/battleplayer"), {
  ssr: false,
  loading: () => (
    <main className="flex min-h-screen items-center justify-center bg-[#F9F5EF] text-[#18120E]">
      <p className="text-sm tracking-[0.18em] text-[#C07B1A]">战役地图正在加载...</p>
    </main>
  ),
});

export default function BattlesPage() {
  const searchParams = useSearchParams();

  return (
    <BattlePlayer slug={searchParams.get("battle") ?? "pingxingguan"} />
  );
}
