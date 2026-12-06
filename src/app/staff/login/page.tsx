"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { StaffHeader } from "@/components/StaffHeader";

const KEYS = [1, 2, 3, 4, 5, 6, 7, 8, 9, "⌫", 0, "OK"] as const;

export default function StaffLoginPage() {
  const router = useRouter();
  const [pin, setPin] = React.useState("123");

  const handleKey = (key: (typeof KEYS)[number]) => {
    if (key === "OK") {
      if (pin.length === 4) router.push("/staff");
      return;
    }
    if (key === "⌫") {
      setPin((p) => p.slice(0, -1));
      return;
    }
    setPin((p) => (p.length < 4 ? `${p}${key}` : p));
  };

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <StaffHeader active="login" right="Not signed in" />
      <main className="mx-auto w-full max-w-xs px-5 py-16 text-center">
        <h1 className="font-display text-2xl font-bold tracking-wide">
          ENTER STAFF PIN
        </h1>
        <div className="my-5 flex justify-center gap-3" aria-label="PIN progress">
          {[0, 1, 2, 3].map((idx) => (
            <span
              key={idx}
              className={[
                "h-3.5 w-3.5 rounded-full",
                idx < pin.length ? "bg-gold" : "border border-line",
              ].join(" ")}
            />
          ))}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {KEYS.map((key) => (
            <button
              key={String(key)}
              type="button"
              onClick={() => handleKey(key)}
              className={[
                "min-h-[52px] rounded-lg border border-line font-semibold cursor-pointer",
                key === "OK"
                  ? "bg-gold text-bg border-transparent font-bold"
                  : "bg-surface text-ink hover:bg-surface-elevated",
              ].join(" ")}
            >
              {key}
            </button>
          ))}
        </div>
      </main>
    </div>
  );
}
