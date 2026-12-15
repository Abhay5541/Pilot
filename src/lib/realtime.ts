"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "";
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() || "";

let browserClient: SupabaseClient | null = null;

function getRealtimeClient(): SupabaseClient | null {
  if (
    typeof window === "undefined" ||
    !SUPABASE_URL ||
    !SUPABASE_ANON_KEY
  ) {
    return null;
  }
  if (!browserClient) {
    browserClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    });
  }
  return browserClient;
}

export function isRealtimeConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export type RealtimeTable = "orders" | "menu_items" | "screens" | "shows";

/**
 * Subscribes to all INSERT/UPDATE/DELETE changes on one or more public tables,
 * coalescing rapid burst updates within a transaction into a single callback.
 */
export function subscribeToTables(
  tables: readonly RealtimeTable[],
  onChange: () => void,
  debounceMs = 120
): () => void {
  const client = getRealtimeClient();
  if (!client || tables.length === 0) return () => {};

  let timerId: ReturnType<typeof setTimeout> | null = null;
  const trigger = () => {
    if (timerId) clearTimeout(timerId);
    timerId = setTimeout(() => {
      timerId = null;
      onChange();
    }, debounceMs);
  };

  let channel = client.channel(
    `tables-${tables.join("-")}-${Math.random().toString(36).slice(2, 8)}`
  );
  for (const table of tables) {
    channel = channel.on(
      "postgres_changes",
      { event: "*", schema: "public", table },
      trigger
    );
  }
  channel.subscribe();

  return () => {
    if (timerId) clearTimeout(timerId);
    void client.removeChannel(channel);
  };
}

/**
 * Subscribes to all INSERT/UPDATE changes on `public.orders` for Kitchen KDS.
 * Falls back cleanly to a no-op cleanup when Realtime env vars are absent.
 */
export function subscribeToAllOrders(onChange: () => void): () => void {
  return subscribeToTables(["orders"], onChange, 80);
}

/**
 * Subscribes to UPDATE events on a single order row for instant customer tracking.
 */
export function subscribeToSingleOrder(
  orderId: string,
  onChange: () => void
): () => void {
  const client = getRealtimeClient();
  if (!client || !orderId) return () => {};

  const channel = client
    .channel(`order-track-${orderId}`)
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "orders",
        filter: `id=eq.${orderId}`,
      },
      () => {
        onChange();
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
}
