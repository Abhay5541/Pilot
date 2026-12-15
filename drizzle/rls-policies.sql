-- Run this in Supabase SQL Editor to lock down Data API (PostgREST) access
-- while keeping server-side Drizzle (postgres role) and public Realtime working.

-- 1. Private internal tables: enable RLS with NO anon/authenticated policies
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- 2. Public catalog & schedule tables: read-only for anon (required for Realtime)
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read menu_items" ON public.menu_items;
CREATE POLICY "Public read menu_items"
  ON public.menu_items FOR SELECT TO anon USING (true);

ALTER TABLE public.screens ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read screens" ON public.screens;
CREATE POLICY "Public read screens"
  ON public.screens FOR SELECT TO anon USING (true);

ALTER TABLE public.shows ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public read shows" ON public.shows;
CREATE POLICY "Public read shows"
  ON public.shows FOR SELECT TO anon USING (true);

-- 3. Orders table:
-- All reads/writes go through Next.js server APIs (which use the postgres role and bypass RLS).
-- Keep SELECT allowed ONLY if you rely on anon postgres_changes Realtime on `orders`;
-- otherwise remove the policy below to block direct REST reads of customer orders.
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Realtime read orders" ON public.orders;
CREATE POLICY "Realtime read orders"
  ON public.orders FOR SELECT TO anon USING (true);
