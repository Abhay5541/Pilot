"use client";

import * as React from "react";
import { AdminShell } from "@/components/AdminShell";
import { THEATRE_CONFIG } from "@/lib/data";

const SETTINGS_FIELDS = [
  { label: "Theatre name", defaultValue: THEATRE_CONFIG.name },
  { label: "GST number", defaultValue: "29ABCDE1234F1Z5" },
  { label: "Tax rate (%)", defaultValue: "5" },
  { label: "E-bill footer note", defaultValue: "Thank you for visiting!" },
  { label: "Stop orders before show end (min)", defaultValue: "20" },
  { label: "Pickup counter label", defaultValue: "QR pickup counter" },
  { label: "Token prefix", defaultValue: "A" },
  { label: "Hold uncollected orders until", defaultValue: "Show end + 30 min" },
];

export default function AdminSettingsPage() {
  const [saved, setSaved] = React.useState(false);

  return (
    <AdminShell active="settings">
      <div className="flex items-center justify-between">
        <h1 className="font-display text-3xl font-bold">Settings</h1>
        <button
          type="button"
          onClick={() => {
            setSaved(true);
            setTimeout(() => setSaved(false), 2500);
          }}
          className="min-h-[44px] rounded-lg bg-gold px-5 py-2 font-bold text-bg cursor-pointer"
        >
          {saved ? "Saved" : "Save"}
        </button>
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {SETTINGS_FIELDS.map((field) => (
          <label
            key={field.label}
            className="rounded-xl border border-line bg-surface p-4 text-sm"
          >
            {field.label}
            <input
              defaultValue={field.defaultValue}
              className="mt-2 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
            />
          </label>
        ))}
      </div>
    </AdminShell>
  );
}
