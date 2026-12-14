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

/**
 * Subscribes to all INSERT/UPDATE changes on `public.orders` for Kitchen KDS.
 * Falls back cleanly to a no-op cleanup when Realtime env vars are absent.
 */
export function subscribeToAllOrders(onChange: () => void): () => void {
  const client = getRealtimeClient();
  if (!client) return () => {};

  const channel = client
    .channel(`staff-orders-${Math.random().toString(36).slice(2, 8)}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "orders" },
      () => {
        onChange();
      }
    )
    .subscribe();

  return () => {
    void client.removeChannel(channel);
  };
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
