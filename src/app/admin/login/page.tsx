"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

export default function AdminLoginPage() {
  const router = useRouter();

  return (
    <div className="grid min-h-dvh place-items-center bg-bg p-5 text-ink">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          router.push("/admin/menu");
        }}
        className="w-full max-w-sm rounded-xl border border-line bg-surface p-6"
      >
        <h1 className="font-display text-2xl font-bold">ADMIN SIGN IN</h1>
        <label className="mt-5 block text-sm">
          Email
          <input
            type="email"
            defaultValue="admin@cinema.com"
            className="mt-2 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
          />
        </label>
        <label className="mt-4 block text-sm">
          Password
          <input
            type="password"
            defaultValue="password"
            className="mt-2 h-11 w-full rounded-lg border border-line bg-bg px-3 text-ink outline-none focus:border-gold"
          />
        </label>
        <button
          type="submit"
          className="mt-5 min-h-[48px] w-full rounded-lg bg-gold py-3 font-bold text-bg cursor-pointer"
        >
          Sign in
        </button>
      </form>
    </div>
  );
}
