"use client";

import { usePrefs } from "@/lib/i18n";
import { Button } from "@/components/ui/button";

export function LargeTextToggle() {
  const { t, largeText, setLargeText } = usePrefs();

  return (
    <Button
      type="button"
      variant={largeText ? "default" : "ghost"}
      size="icon-sm"
      className={`size-10 ${
        largeText
          ? "text-primary-foreground"
          : "text-pine hover:bg-secondary/80"
      }`}
      aria-pressed={largeText}
      aria-label={largeText ? t.largeTextOn : t.largeTextOff}
      title={t.largeText}
      onClick={() => setLargeText(!largeText)}
    >
      <span className="font-heading text-[0.95rem] font-bold leading-none tracking-tight">
        Aa
      </span>
    </Button>
  );
}
