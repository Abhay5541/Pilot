"use client";

import * as React from "react";
import { usePathname, useSearchParams } from "next/navigation";
import posthog from "posthog-js";
import { PostHogProvider as PHProvider, usePostHog } from "posthog-js/react";

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY?.trim() || "";
const POSTHOG_HOST =
  process.env.NEXT_PUBLIC_POSTHOG_HOST?.trim() || "https://us.i.posthog.com";

function ensurePostHogInitialized() {
  if (typeof window === "undefined" || !POSTHOG_KEY || posthog.__loaded) {
    return;
  }
  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_HOST,
    person_profiles: "identified_only",
    capture_pageview: false,
    capture_pageleave: true,
    autocapture: true,
    capture_exceptions: true,
    session_recording: {
      maskAllInputs: true,
    },
  });
}

function PostHogPageView() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const ph = usePostHog();

  React.useEffect(() => {
    if (!pathname || !ph || !POSTHOG_KEY) return;
    ensurePostHogInitialized();
    let url = window.origin + pathname;
    const qs = searchParams?.toString();
    if (qs) {
      url = `${url}?${qs}`;
    }
    ph.capture("$pageview", { $current_url: url });
  }, [pathname, searchParams, ph]);

  return null;
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  ensurePostHogInitialized();

  if (!POSTHOG_KEY) {
    return <>{children}</>;
  }

  return (
    <PHProvider client={posthog}>
      <React.Suspense fallback={null}>
        <PostHogPageView />
      </React.Suspense>
      {children}
    </PHProvider>
  );
}
