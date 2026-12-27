"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getLastHousehold, setLastHousehold } from "@/lib/last-household";
import { useT } from "@/lib/i18n";
import { SettingsGear } from "@/components/settings-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function subscribeNoop() {
  return () => {};
}

export function WhereEntry() {
  const t = useT();
  const router = useRouter();
  const entry = useSyncExternalStore(
    subscribeNoop,
    () => getLastHousehold() ?? "",
    () => "pending",
  );
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (entry && entry !== "pending") {
      router.replace(`/hvor/${entry}`);
    }
  }, [entry, router]);

  async function onJoin(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const normalized = code.trim().toUpperCase();
    if (normalized.length < 4) {
      setError(t.joinCodeTooShort);
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(
        `/api/households/${encodeURIComponent(normalized)}`,
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? t.householdMissing);
      setLastHousehold(normalized);
      router.push(`/hvor/${normalized}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.joinFailed);
      setBusy(false);
    }
  }

  if (entry === "pending" || entry) {
    return (
      <div className="relative z-10 mx-auto mt-16 w-full max-w-md px-5 text-center text-sm text-muted-foreground">
        {entry === "pending" ? t.loadingHome : t.loadingWhereList}
      </div>
    );
  }

  return (
    <div className="relative z-10 mx-auto w-full max-w-md px-5 pb-12 pt-[12vh]">
      <div className="mb-6 flex justify-end">
        <SettingsGear />
      </div>
      <h1 className="font-heading text-center text-5xl font-extrabold tracking-tight text-pine">
        {t.whereBrand}
      </h1>
      <p className="mx-auto mt-4 max-w-sm text-center text-base leading-relaxed text-muted-foreground">
        {t.whereJoinBody}
      </p>

      <form onSubmit={(event) => void onJoin(event)} className="mt-8 space-y-3">
        <div className="space-y-2">
          <Label htmlFor="where-household-code">{t.householdCode}</Label>
          <Input
            id="where-household-code"
            name="code"
            inputMode="text"
            autoCapitalize="characters"
            autoCorrect="off"
            spellCheck={false}
            placeholder={t.codePlaceholder}
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            className="h-12 tracking-[0.2em]"
            disabled={busy}
          />
        </div>
        <Button
          type="submit"
          size="lg"
          className="h-12 w-full text-base"
          disabled={busy}
        >
          {busy ? t.opening : t.openWherePlan}
        </Button>
      </form>

      {error ? (
        <p
          role="alert"
          className="mt-4 rounded-lg bg-overdue px-3 py-2 text-sm text-overdue-fg"
        >
          {error}
        </p>
      ) : null}

      <p className="mt-6 text-center text-sm text-muted-foreground">
        {t.whereNeedList}{" "}
        <Link
          href="/"
          className="font-medium text-pine underline decoration-pine/30 underline-offset-4"
        >
          {t.toHome}
        </Link>
      </p>
    </div>
  );
}
