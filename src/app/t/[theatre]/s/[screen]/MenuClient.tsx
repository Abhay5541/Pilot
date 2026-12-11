"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import * as Select from "@radix-ui/react-select";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
  type PanInfo,
} from "motion/react";
import {
  formatRupees,
  type MenuCategory,
  type MenuItem,
  type MenuResponse,
} from "@/lib/types";
import {
  Button,
  Card,
  ComboCarousel,
  FoodArt,
  Header,
  Stepper,
  useCart,
} from "@/components";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";
import { RollingRupees } from "@/components/RollingRupees";
import { OrderingCountdown } from "@/components/OrderingCountdown";

const ORDERED_CATEGORIES: readonly ("popular" | MenuCategory | "all")[] = [
  "popular",
  "combos",
  "popcorn",
  "drinks",
  "snacks",
  "all",
];

const CATEGORY_LABELS: Record<MenuCategory, string> = {
  popcorn: "Popcorn",
  drinks: "Drinks",
  snacks: "Snacks",
  combos: "Combos",
};

function CategoryIcon({ cat }: { cat: "popular" | MenuCategory | "all" }) {
  switch (cat) {
    case "popular":
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 2c.5 3.5-2 5.5-2 8.5a4 4 0 0 0 8 0c0-2.5-1.5-4.5-2-6.5 2.5 1.5 4 4.5 4 7.5a8 8 0 1 1-16 0c0-3.5 2-6.5 5-8.5.3 1.5 1 2.5 3 1Z" />
        </svg>
      );
    case "combos":
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3l2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 15.3 7.2 17.9l.9-5.4L4.2 8.7l5.4-.8L12 3z" />
        </svg>
      );
    case "popcorn":
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 10h12l-1.5 10h-9L6 10z" />
          <path d="M8 10a3 3 0 0 1 2-4.8A3 3 0 0 1 14 5.2 3 3 0 0 1 16 10" />
        </svg>
      );
    case "drinks":
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M7 8h10l-1.2 12H8.2L7 8z" />
          <path d="M12 8V3l3-1" />
        </svg>
      );
    case "snacks":
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 4L4 19h16L12 4z" />
        </svg>
      );
    case "all":
      return (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      );
  }
}

export function MenuClient({ menu }: { menu: MenuResponse }) {
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();
  const { screen, availableScreens, items } = menu;
  const {
    items: cart,
    customerDetails,
    setCustomerDetails,
    syncShowSession,
    increment,
    decrement,
    totalCount,
  } = useCart();

  const [activeTab, setActiveTab] = React.useState<
    "popular" | MenuCategory | "all"
  >("popular");
  const [tabDirection, setTabDirection] = React.useState<1 | -1>(1);
  const [dietFilter, setDietFilter] = React.useState<"all" | "veg" | "non_veg">(
    "all"
  );
  const [editingDetails, setEditingDetails] = React.useState(false);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const cartSheetFade = useScrollFade();
  const [selectedItem, setSelectedItem] = React.useState<MenuItem | null>(null);
  const [hoveredItemId, setHoveredItemId] = React.useState<string | null>(null);
  const [comboPopcorn, setComboPopcorn] = React.useState<"Salted" | "Caramel">(
    "Salted"
  );
  const [comboDrink, setComboDrink] = React.useState<"Cola" | "Masala Soda">(
    "Cola"
  );
  const [hasRecentOrder, setHasRecentOrder] = React.useState(false);

  React.useEffect(() => {
    try {
      setHasRecentOrder(
        Boolean(window.localStorage.getItem("theatre_snacks_last_order_v1"))
      );
    } catch {
      // Ignore storage read errors
    }
  }, []);

  React.useEffect(() => {
    syncShowSession(screen);
  }, [syncShowSession, screen]);

  const { scrollY } = useScroll();
  const heroScale = useTransform(scrollY, [0, 140], [1, 0.96]);
  const heroOpacity = useTransform(scrollY, [0, 160], [1, 0.72]);

  const [nameInput, setNameInput] = React.useState(customerDetails.name);
  const [phoneInput, setPhoneInput] = React.useState(customerDetails.phone);
  const [seatInput, setSeatInput] = React.useState(customerDetails.seatNumber);
  const [canHover, setCanHover] = React.useState(false);

  React.useEffect(() => {
    const mq = window.matchMedia("(hover: hover) and (pointer: fine)");
    const update = () => {
      setCanHover(mq.matches);
      if (!mq.matches) setHoveredItemId(null);
    };
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  const [detailsError, setDetailsError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<{
    seat?: string;
    name?: string;
    phone?: string;
  }>({});

  const validateField = (field: "seat" | "name" | "phone") => {
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (field === "seat") {
        next.seat =
          seatInput.trim().length < 1
            ? "Enter your seat (e.g. J-12)."
            : undefined;
      } else if (field === "name") {
        next.name =
          nameInput.trim().length < 2
            ? "Enter at least 2 characters."
            : undefined;
      } else if (field === "phone") {
        const cleanPhone = phoneInput.trim();
        const digits = cleanPhone.replace(/\D/g, "");
        next.phone =
          !/^[+]?[0-9\s-]{10,15}$/.test(cleanPhone) || digits.length < 10
            ? "Enter a valid 10-digit phone number."
            : undefined;
      }
      return next;
    });
  };

  React.useEffect(() => {
    setNameInput(customerDetails.name);
    setPhoneInput(customerDetails.phone);
    setSeatInput(customerDetails.seatNumber);
  }, [customerDetails]);

  React.useEffect(() => {
    if (totalCount === 0 && sheetOpen) {
      setSheetOpen(false);
    }
  }, [totalCount, sheetOpen]);

  const showDetailsGate = !customerDetails.confirmed || editingDetails;

  const combos = React.useMemo(
    () => items.filter((item) => (item.isCombo || item.isFeatured) && item.inStock),
    [items]
  );

  const filteredItems = React.useMemo(() => {
    const byDiet = items.filter((item) => {
      if (dietFilter === "veg") return item.isVeg !== false;
      if (dietFilter === "non_veg") return item.isVeg === false;
      return true;
    });

    if (activeTab === "all") return byDiet;
    if (activeTab === "popular") {
      const rank = new Map(menu.topPickIds.map((id, idx) => [id, idx]));
      return byDiet
        .filter((item) => item.inStock && rank.has(item.id))
        .sort((a, b) => (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99));
    }
    return byDiet.filter((item) => item.category === activeTab);
  }, [items, activeTab, dietFilter, menu.topPickIds]);

  const cartItems = React.useMemo(
    () => items.filter((item) => (cart[item.id] ?? 0) > 0),
    [items, cart]
  );

  const estimatedSubtotalPaise = React.useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + (cart[item.id] ?? 0) * item.pricePaise,
        0
      ),
    [items, cart]
  );

  const cartHref = `/t/${screen.theatreSlug}/s/${screen.screenNumber}/cart`;

  const handleDetailsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = nameInput.trim();
    const cleanPhone = phoneInput.trim();
    const cleanSeat = seatInput.trim().toUpperCase();
    const phoneDigits = cleanPhone.replace(/\D/g, "");

    const seatErr =
      cleanSeat.length < 1 ? "Enter your seat (e.g. J-12)." : undefined;
    const nameErr =
      cleanName.length < 2 ? "Enter at least 2 characters." : undefined;
    const phoneErr =
      !/^[+]?[0-9\s-]{10,15}$/.test(cleanPhone) || phoneDigits.length < 10
        ? "Enter a valid 10-digit phone number."
        : undefined;

    if (seatErr || nameErr || phoneErr) {
      setFieldErrors({ seat: seatErr, name: nameErr, phone: phoneErr });
      setDetailsError("Please fill in all required details to continue.");
      return;
    }

    setFieldErrors({});
    setDetailsError(null);
    setCustomerDetails({
      name: cleanName,
      phone: cleanPhone,
      seatNumber: cleanSeat,
      confirmed: true,
    });
    setEditingDetails(false);
  };

  const handleSheetDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y > 90 || info.velocity.y > 420) {
      setSheetOpen(false);
    }
  };

  const handleItemSheetDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo
  ) => {
    if (info.offset.y > 90 || info.velocity.y > 420) {
      setSelectedItem(null);
    }
  };

  if (showDetailsGate) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col bg-bg text-ink">
        <Header brandIcon title={screen.theatreName} />

        <main className="flex-1 px-5 pb-10 pt-4">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", bounce: 0, duration: 0.32 }}
            className="space-y-6"
          >
            <div className="relative overflow-hidden rounded-[20px] border border-line bg-surface p-5">
              <div className="relative z-10 flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl font-bold leading-[1.1] tracking-[-0.02em] text-ink">
                    {screen.movieName}
                  </h2>
                  <p className="mt-1 text-xs font-semibold text-gold">
                    Screen {screen.screenNumber} · Show {screen.showTime}
                  </p>
                </div>
                <OrderingCountdown
                  variant="pill"
                  closesAtMs={screen.orderingClosesAtMs}
                  closesAtLabel={screen.orderingClosesAt}
                  fallbackMinutes={
                    screen.orderingClosesInMinutes ?? screen.intervalInMinutes
                  }
                />
              </div>

              <div className="relative z-10 mt-4 border-t border-line/70 pt-3.5">
                <label
                  htmlFor="screen-select"
                  className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-muted"
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <rect x="2" y="4" width="20" height="14" rx="2" />
                    <path d="M8 21h8" strokeLinecap="round" />
                  </svg>
                  Wrong screen? Switch screen
                </label>
                <Select.Root
                  value={String(screen.screenNumber)}
                  onValueChange={(val) => {
                    const num = Number.parseInt(val, 10);
                    if (num !== screen.screenNumber) {
                      router.push(`/t/${screen.theatreSlug}/s/${num}`);
                    }
                  }}
                >
                  <Select.Trigger
                    id="screen-select"
                    aria-label="Switch screen"
                    className="flex h-[48px] w-full items-center justify-between rounded-[12px] border border-line bg-bg px-3.5 text-sm font-semibold text-ink outline-none transition-colors hover:border-gold/60 focus:border-gold cursor-pointer"
                  >
                    <Select.Value />
                    <Select.Icon className="text-muted">
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        aria-hidden="true"
                      >
                        <path
                          d="m6 9 6 6 6-6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </Select.Icon>
                  </Select.Trigger>

                  <Select.Portal>
                    <Select.Content position="popper" sideOffset={6} asChild>
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: -4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={{ duration: 0.18, ease: "easeOut" }}
                        className="glass-chrome z-50 w-[var(--radix-select-trigger-width)] overflow-hidden rounded-[14px] border border-line p-1.5 shadow-2xl"
                      >
                        <Select.Viewport className="space-y-1">
                          {availableScreens.map((num) => (
                            <Select.Item
                              key={num}
                              value={String(num)}
                              className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-[10px] px-3 text-sm font-semibold text-ink outline-none data-[highlighted]:bg-surface-elevated data-[state=checked]:text-gold"
                            >
                              <Select.ItemText>Screen {num}</Select.ItemText>
                              <Select.ItemIndicator className="text-gold">
                                ✓
                              </Select.ItemIndicator>
                            </Select.Item>
                          ))}
                        </Select.Viewport>
                      </motion.div>
                    </Select.Content>
                  </Select.Portal>
                </Select.Root>
              </div>
            </div>

            <form
              onSubmit={handleDetailsSubmit}
              className="glass-chrome relative overflow-hidden rounded-[20px] border border-white/10 p-5 shadow-[0_14px_34px_-14px_rgba(0,0,0,0.75)]"
            >
              <div className="relative z-10 space-y-4">
                <h3 className="font-display text-xl font-bold tracking-[-0.015em]">
                  Seat check-in
                </h3>

              {detailsError && (
                <div
                  role="alert"
                  className="rounded-[12px] border border-danger bg-danger/15 p-3 text-sm text-ink"
                >
                  {detailsError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3.5">
                <div>
                  <label
                    htmlFor="cust-seat"
                    className="block text-sm font-semibold text-ink"
                  >
                    Seat number <span className="text-danger" aria-hidden="true">*</span>
                  </label>
                  <div className="group relative mt-1.5">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted transition-colors group-focus-within:text-gold"
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 10V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4" />
                        <path d="M4 11a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5H4v-5z" />
                        <path d="M6 16v3M18 16v3" />
                      </svg>
                    </span>
                    <input
                      id="cust-seat"
                      type="text"
                      required
                      aria-required="true"
                      autoCapitalize="characters"
                      value={seatInput}
                      onChange={(e) => {
                        setSeatInput(e.target.value);
                        if (fieldErrors.seat) validateField("seat");
                      }}
                      onBlur={() => validateField("seat")}
                      aria-invalid={Boolean(fieldErrors.seat)}
                      placeholder="J-12"
                      className="h-[50px] w-full rounded-[12px] border border-line bg-bg/85 pl-10 pr-3 text-base uppercase text-ink outline-none focus:border-gold"
                    />
                  </div>
                  {fieldErrors.seat && (
                    <p className="mt-1 text-xs font-medium text-danger">
                      {fieldErrors.seat}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="cust-name"
                    className="block text-sm font-semibold text-ink"
                  >
                    Your name <span className="text-danger" aria-hidden="true">*</span>
                  </label>
                  <div className="group relative mt-1.5">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted transition-colors group-focus-within:text-gold"
                    >
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="8" r="4" />
                        <path d="M4 20a8 8 0 0 1 16 0" />
                      </svg>
                    </span>
                    <input
                      id="cust-name"
                      type="text"
                      required
                      minLength={2}
                      aria-required="true"
                      autoComplete="name"
                      value={nameInput}
                      onChange={(e) => {
                        setNameInput(e.target.value);
                        if (fieldErrors.name) validateField("name");
                      }}
                      onBlur={() => validateField("name")}
                      aria-invalid={Boolean(fieldErrors.name)}
                      placeholder="Rahul"
                      className="h-[50px] w-full rounded-[12px] border border-line bg-bg/85 pl-10 pr-3 text-base text-ink outline-none focus:border-gold"
                    />
                  </div>
                  {fieldErrors.name && (
                    <p className="mt-1 text-xs font-medium text-danger">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="cust-phone"
                  className="block text-sm font-semibold text-ink"
                >
                  Phone number <span className="text-danger" aria-hidden="true">*</span>
                </label>
                <div className="group relative mt-1.5">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted transition-colors group-focus-within:text-gold"
                  >
                    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7A2 2 0 0 1 22 16.9z" />
                    </svg>
                  </span>
                  <input
                    id="cust-phone"
                    type="tel"
                    inputMode="tel"
                    required
                    aria-required="true"
                    autoComplete="tel"
                    value={phoneInput}
                    onChange={(e) => {
                      setPhoneInput(e.target.value);
                      if (fieldErrors.phone) validateField("phone");
                    }}
                    onBlur={() => validateField("phone")}
                    aria-invalid={Boolean(fieldErrors.phone)}
                    placeholder="+91 98765 43210"
                    className="h-[50px] w-full rounded-[12px] border border-line bg-bg/85 pl-10 pr-4 text-base text-ink outline-none focus:border-gold"
                  />
                </div>
                {fieldErrors.phone && (
                  <p className="mt-1 text-xs font-medium text-danger">
                    {fieldErrors.phone}
                  </p>
                )}
              </div>

              <div className="pt-2">
                <Button type="submit" fullWidth>
                  Open Snack Menu ›
                </Button>
              </div>
              </div>
            </form>
          </motion.div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh w-full flex-col bg-bg text-ink">
      <Header
        brandIcon
        title={screen.theatreName}
        rightSlot={
          <div className="flex items-center gap-2">
            {hasRecentOrder && (
              <Link
                href="/find"
                className="inline-flex min-h-[44px] items-center rounded-full border border-line bg-surface px-3 text-xs font-semibold text-ink transition-transform hover:border-gold/50 active:scale-[0.97]"
              >
                Track
              </Link>
            )}
            <motion.button
              type="button"
              whileTap={prefersReducedMotion ? undefined : { scale: 0.94 }}
              onClick={() => setEditingDetails(true)}
              aria-label="Wrong seat number? Change seat or details"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-gold/40 bg-surface px-3.5 text-xs font-semibold text-gold cursor-pointer hover:border-gold"
            >
              <span>Seat {customerDetails.seatNumber}</span>
              <span className="text-muted">·</span>
              <span className="underline underline-offset-2">Edit</span>
            </motion.button>
          </div>
        }
      />

      <motion.main
        animate={{
          scale: sheetOpen || Boolean(selectedItem) ? 0.975 : 1,
          opacity: sheetOpen || Boolean(selectedItem) ? 0.7 : 1,
        }}
        transition={{ type: "spring", bounce: 0, duration: 0.3 }}
        className="mx-auto w-full max-w-5xl flex-1 pb-24 origin-top"
      >
        {/* Show & live closing countdown strip */}
        <div className="px-4 pt-3">
          <OrderingCountdown
            variant="banner"
            closesAtMs={screen.orderingClosesAtMs}
            closesAtLabel={screen.orderingClosesAt}
            fallbackMinutes={
              screen.orderingClosesInMinutes ?? screen.intervalInMinutes
            }
            screenLabel={`Screen ${screen.screenNumber} · ${screen.movieName} (${screen.showTime})`}
          />
        </div>

        {combos.length > 0 && (
          <motion.section
            style={{ scale: heroScale, opacity: heroOpacity }}
            className="relative pt-3.5 origin-top"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-8 top-2 h-40 rounded-full bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--color-gold)_16%,transparent)_0%,transparent_72%)] blur-2xl"
            />
            <ComboCarousel
              combos={combos}
              onSelectCombo={(item) => {
                setSelectedItem(item);
              }}
            />
          </motion.section>
        )}

        {/* Rounded glassy category pill bar + Veg/Non-Veg toggle */}
        <div className="mt-4 flex flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between">
          <nav
            aria-label="Food categories"
            className="glass-chrome flex w-full items-center gap-1 overflow-x-auto rounded-full border border-white/10 p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:w-auto"
          >
            {ORDERED_CATEGORIES.map((cat) => {
              const active = activeTab === cat;
              const label =
                cat === "popular"
                  ? "Top picks"
                  : cat === "all"
                  ? `All (${items.length})`
                  : CATEGORY_LABELS[cat];
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    const prevIdx = ORDERED_CATEGORIES.indexOf(activeTab);
                    const nextIdx = ORDERED_CATEGORIES.indexOf(cat);
                    setTabDirection(nextIdx >= prevIdx ? 1 : -1);
                    setActiveTab(cat);
                  }}
                  className={[
                    "relative shrink-0 rounded-full px-4 py-2 text-sm font-semibold cursor-pointer transition-colors",
                    active ? "text-bg" : "text-muted hover:text-ink",
                  ].join(" ")}
                >
                  {active && (
                    <motion.span
                      layoutId="menu-category-pill"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0.01 }
                          : { type: "spring", bounce: 0.12, duration: 0.32 }
                      }
                      className="absolute inset-0 rounded-full bg-gold shadow-[0_4px_14px_-2px_color-mix(in_srgb,var(--color-gold)_50%,transparent)]"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1.5">
                    <CategoryIcon cat={cat} />
                    {label}
                  </span>
                </button>
              );
            })}
          </nav>

          <div
            role="group"
            aria-label="Dietary preference"
            className="glass-chrome inline-flex self-start items-center gap-1 rounded-full border border-white/10 p-1 shadow-[0_10px_28px_-10px_rgba(0,0,0,0.6)] sm:self-auto"
          >
            {(
              [
                { id: "all", label: "All" },
                { id: "veg", label: "Veg" },
                { id: "non_veg", label: "Non-veg" },
              ] as const
            ).map((opt) => {
              const active = dietFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDietFilter(opt.id)}
                  className={[
                    "relative inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold cursor-pointer transition-colors",
                    active ? "text-ink" : "text-muted hover:text-ink",
                  ].join(" ")}
                >
                  {active && (
                    <motion.span
                      layoutId="menu-diet-pill"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0.01 }
                          : { type: "spring", bounce: 0.12, duration: 0.32 }
                      }
                      className="absolute inset-0 rounded-full border border-white/15 bg-surface-elevated shadow-sm"
                    />
                  )}
                  {opt.id === "veg" && (
                    <span
                      aria-hidden="true"
                      className="relative z-10 grid h-3.5 w-3.5 place-items-center rounded-[3px] border border-ok/80"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-ok" />
                    </span>
                  )}
                  {opt.id === "non_veg" && (
                    <span
                      aria-hidden="true"
                      className="relative z-10 grid h-3.5 w-3.5 place-items-center rounded-[3px] border border-danger/80"
                    >
                      <span className="h-1.5 w-1.5 rounded-full bg-danger" />
                    </span>
                  )}
                  <span className="relative z-10">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false} custom={tabDirection}>
          <motion.section
            key={activeTab}
            custom={tabDirection}
            variants={{
              enter: (dir: number) =>
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, x: dir * 18 },
              center: { opacity: 1, x: 0 },
              exit: (dir: number) =>
                prefersReducedMotion
                  ? { opacity: 0 }
                  : { opacity: 0, x: dir * -18 },
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={
              prefersReducedMotion
                ? { duration: 0.01 }
                : { type: "spring", bounce: 0, duration: 0.24 }
            }
            onMouseLeave={() => setHoveredItemId(null)}
            className="grid grid-cols-2 gap-3 px-4 pt-4 sm:grid-cols-4"
          >
          {filteredItems.length === 0 ? (
            <div className="col-span-full flex flex-col items-center justify-center rounded-[18px] border border-line bg-surface px-4 py-8 text-center">
              <p className="text-sm font-semibold text-ink">
                No {dietFilter === "veg" ? "veg" : "non-veg"} items in this
                section
              </p>
              <button
                type="button"
                onClick={() => setDietFilter("all")}
                className="mt-3 min-h-[44px] rounded-full border border-line bg-surface-elevated px-4 text-xs font-semibold text-gold cursor-pointer"
              >
                Show all items
              </button>
            </div>
          ) : (
            filteredItems.map((item) => {
              const qty = cart[item.id] ?? 0;
              const isVeg = item.isVeg !== false;
              const isHovered = canHover && hoveredItemId === item.id;
              const isDimmed = canHover && hoveredItemId !== null && !isHovered;
              return (
                <motion.article
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`View ${item.name} details`}
                  onClick={() => setSelectedItem(item)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedItem(item);
                    }
                  }}
                  onMouseEnter={() => {
                    if (canHover) setHoveredItemId(item.id);
                  }}
                  onFocus={() => {
                    if (canHover) setHoveredItemId(item.id);
                  }}
                  onBlur={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) {
                      setHoveredItemId(null);
                    }
                  }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.975 }}
                  animate={{
                    scale: isHovered
                      ? prefersReducedMotion
                        ? 1
                        : 1.035
                      : isDimmed
                      ? prefersReducedMotion
                        ? 1
                        : 0.985
                      : 1,
                    y: isHovered && !prefersReducedMotion ? -4 : 0,
                    opacity: isDimmed ? 0.62 : item.inStock ? 1 : 0.55,
                    filter:
                      isDimmed && !prefersReducedMotion
                        ? "blur(2.5px)"
                        : "blur(0px)",
                  }}
                  transition={{ type: "spring", bounce: 0, duration: 0.28 }}
                  style={{ zIndex: isHovered ? 20 : 1 }}
                  className={[
                    "relative flex flex-col rounded-2xl border bg-surface p-2 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold",
                    isHovered
                      ? "depth-elevated border-gold/55 bg-surface-elevated"
                      : "depth-card border-line",
                  ].join(" ")}
                >
                  <div className="food-stage relative h-28 w-full overflow-hidden rounded-lg">
                    <span
                      aria-label={isVeg ? "Vegetarian" : "Non-vegetarian"}
                      className={[
                        "absolute left-2 top-2 z-10 grid h-5 w-5 place-items-center rounded border bg-bg/75 backdrop-blur-md",
                        isVeg ? "border-ok/60" : "border-danger/60",
                      ].join(" ")}
                    >
                      <span
                        className={[
                          "h-2 w-2 rounded-full",
                          isVeg ? "bg-ok" : "bg-danger",
                        ].join(" ")}
                      />
                    </span>
                    {!item.inStock && (
                      <span className="absolute right-2 top-2 z-10 rounded-full border border-white/15 bg-bg/75 px-2.5 py-0.5 text-[11px] font-semibold text-ink backdrop-blur-md">
                        Sold out
                      </span>
                    )}
                    <FoodArt icon={item.icon} imageUrl={item.imageUrl} className="h-full w-full" />
                  </div>

                  <div className="mt-3 flex items-start justify-between gap-2 px-1">
                    <h3 className="text-[15px] font-semibold leading-snug text-ink">
                      {item.name}
                    </h3>
                    {activeTab === "all" && (
                      <span
                        className={[
                          "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold",
                          isVeg
                            ? "bg-ok/15 text-ok"
                            : "bg-danger/15 text-danger",
                        ].join(" ")}
                      >
                        {isVeg ? "Veg" : "Non-veg"}
                      </span>
                    )}
                  </div>

                  <div className="mt-auto flex min-h-11 flex-wrap items-center justify-between gap-1.5 px-1 pt-3">
                    <span className="text-sm font-semibold tabular-nums text-ink">
                      {formatRupees(item.pricePaise)}
                    </span>

                    {!item.inStock ? (
                      <span className="text-xs font-semibold text-muted">
                        Sold out
                      </span>
                    ) : (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        onKeyDown={(e) => e.stopPropagation()}
                      >
                        {qty > 0 ? (
                          <Stepper
                            compact
                            value={qty}
                            itemName={item.name}
                            onDecrement={() => decrement(item.id)}
                            onIncrement={() => increment(item.id)}
                          />
                        ) : (
                          <motion.button
                            type="button"
                            whileTap={
                              prefersReducedMotion ? undefined : { scale: 0.88 }
                            }
                            transition={{ type: "spring", bounce: 0, duration: 0.2 }}
                            onClick={() => increment(item.id)}
                            aria-label={`Add ${item.name}`}
                            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gold text-2xl font-bold text-bg shadow-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                          >
                            +
                          </motion.button>
                        )}
                      </div>
                    )}
                  </div>
                </motion.article>
              );
            })
          )}
          </motion.section>
        </AnimatePresence>
      </motion.main>

      {/* Spring-up sticky cart bar */}
      <AnimatePresence>
        {totalCount > 0 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", bounce: 0, duration: 0.3 }}
            className="pointer-events-none fixed inset-x-0 bottom-0 z-30 w-full px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
          >
            <div className="glass-chrome pointer-events-auto mx-auto flex w-full max-w-5xl items-center gap-2 rounded-3xl border border-white/10 p-2.5 sm:gap-3 sm:p-3">
              <button
                type="button"
                onClick={() => setSheetOpen(true)}
                className="min-h-[52px] shrink-0 whitespace-nowrap rounded-xl border border-line bg-surface-elevated px-3 text-xs font-semibold text-ink cursor-pointer sm:px-4"
              >
                Quick view
              </button>
              <Link
                href={cartHref}
                className="flex min-h-[52px] min-w-0 flex-1 items-center justify-between gap-2 rounded-xl bg-gold px-3.5 font-bold text-bg shadow-[0_6px_20px_-6px_color-mix(in_srgb,var(--color-gold)_50%,transparent)] transition-transform duration-150 active:scale-[0.98] sm:px-5"
              >
                <span className="flex min-w-0 flex-col leading-tight sm:flex-row sm:items-baseline sm:gap-1.5">
                  <span className="truncate text-sm tabular-nums sm:text-base">
                    {totalCount} {totalCount === 1 ? "item" : "items"} ·{" "}
                    <RollingRupees paise={estimatedSubtotalPaise} />
                  </span>
                  <span className="text-[11px] font-semibold opacity-75 sm:text-xs">
                    + taxes
                  </span>
                </span>
                <span className="shrink-0 whitespace-nowrap text-sm sm:text-base">
                  View cart ›
                </span>
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Accessible Radix + Motion draggable quick-cart sheet */}
      <Dialog.Root open={sheetOpen} onOpenChange={setSheetOpen}>
        <AnimatePresence>
          {sheetOpen && (
            <Dialog.Portal forceMount>
              <Dialog.Overlay asChild>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="fixed inset-0 z-40 bg-bg/85 backdrop-blur-sm"
                />
              </Dialog.Overlay>
              <div className="fixed inset-0 z-40 flex items-end justify-center pointer-events-none">
                <Dialog.Content asChild>
                  <motion.div
                    initial={{ y: "100%" }}
                    animate={{
                      y: 0,
                      transition: prefersReducedMotion
                        ? { duration: 0.01 }
                        : { type: "spring", bounce: 0.04, duration: 0.32 },
                    }}
                    exit={{
                      y: "100%",
                      transition: prefersReducedMotion
                        ? { duration: 0.01 }
                        : { duration: 0.24, ease: "easeIn" },
                    }}
                    drag="y"
                    dragConstraints={{ top: 0 }}
                    dragElastic={{ top: 0.08, bottom: 0.45 }}
                    onDragEnd={handleSheetDragEnd}
                    className="glass-chrome pointer-events-auto w-full max-w-xl rounded-t-[24px] border-t border-white/15 px-5 pb-7 pt-3 shadow-2xl outline-none"
                  >
                    <div
                      aria-hidden="true"
                      className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-line"
                    />
                    <div className="flex items-center justify-between">
                      <Dialog.Title className="font-display text-xl font-bold">
                        Your bag ({totalCount})
                      </Dialog.Title>
                      <span className="text-xs text-muted">
                        Screen {screen.screenNumber} · Seat{" "}
                        {customerDetails.seatNumber}
                      </span>
                    </div>

                    <div className="relative mt-4">
                      <ScrollFade
                        progress={cartSheetFade.progress}
                        surfaceClassName="from-surface"
                      />
                      <div
                        onScroll={cartSheetFade.onScroll}
                        className="max-h-[45vh] space-y-2.5 overflow-y-auto pr-1"
                      >
                        {cartItems.map((item) => (
                          <Card
                            key={item.id}
                            tone="elevated"
                            padding="sm"
                            className="flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold">
                                {item.name}
                              </p>
                              <p className="text-xs text-muted">
                                {formatRupees(item.pricePaise)}
                              </p>
                            </div>
                            <Stepper
                              compact
                              value={cart[item.id] ?? 0}
                              itemName={item.name}
                              onDecrement={() => decrement(item.id)}
                              onIncrement={() => increment(item.id)}
                            />
                          </Card>
                        ))}
                      </div>
                    </div>

                    <div className="mt-5">
                      <Link
                        href={cartHref}
                        className="flex min-h-[52px] w-full items-center justify-between rounded-[14px] bg-gold px-5 font-bold text-bg"
                      >
                        <span>
                          Checkout · <RollingRupees paise={estimatedSubtotalPaise} />
                        </span>
                        <span>Continue ›</span>
                      </Link>
                    </div>
                  </motion.div>
                </Dialog.Content>
              </div>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>

      {/* Accessible Radix + Motion item detail & combo customisation bottom sheet */}
      <Dialog.Root
        open={Boolean(selectedItem)}
        onOpenChange={(open) => {
          if (!open) setSelectedItem(null);
        }}
      >
        <AnimatePresence>
          {selectedItem && (
            <Dialog.Portal forceMount>
              <Dialog.Overlay asChild>
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: prefersReducedMotion ? 0.12 : 0.22,
                  }}
                  className="fixed inset-0 z-40 bg-bg/85 backdrop-blur-sm"
                />
              </Dialog.Overlay>
              <div className="fixed inset-0 z-40 flex items-end justify-center pointer-events-none">
                <Dialog.Content asChild>
                  <motion.div
                    initial={{ y: "100%" }}
                    animate={{
                      y: 0,
                      transition: prefersReducedMotion
                        ? { duration: 0.15 }
                        : { type: "spring", bounce: 0, duration: 0.36 },
                    }}
                    exit={{
                      y: "100%",
                      transition: prefersReducedMotion
                        ? { duration: 0.12 }
                        : { duration: 0.24, ease: [0.32, 0.72, 0, 1] },
                    }}
                    drag="y"
                    dragConstraints={{ top: 0 }}
                    dragElastic={{ top: 0.06, bottom: 0.45 }}
                    onDragEnd={handleItemSheetDragEnd}
                    className="pointer-events-auto relative w-full max-w-xl outline-none"
                  >
                    {/* Floating circular close button centered above sheet */}
                    <Dialog.Close asChild>
                      <motion.button
                        type="button"
                        aria-label="Close item details"
                        whileTap={
                          prefersReducedMotion ? undefined : { scale: 0.9 }
                        }
                        className="glass-chrome absolute -top-14 left-1/2 z-20 grid h-11 w-11 -translate-x-1/2 place-items-center rounded-full border border-white/20 bg-surface/95 text-xl font-semibold text-ink shadow-2xl cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                      >
                        ×
                      </motion.button>
                    </Dialog.Close>

                    <div className="glass-chrome overflow-hidden rounded-t-[28px] border-t border-white/15 bg-surface pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl">
                      {/* Hero food image */}
                      <div
                        className={[
                          "food-stage relative w-full overflow-hidden rounded-t-[28px]",
                          selectedItem.isCombo ? "h-28 sm:h-40" : "h-36 sm:h-48",
                        ].join(" ")}
                      >
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute top-2.5 left-1/2 z-20 h-1.5 w-11 -translate-x-1/2 rounded-full bg-white/45 backdrop-blur-md"
                        />
                        {!selectedItem.inStock && (
                          <span className="absolute right-3 top-3 z-20 rounded-full border border-white/15 bg-bg/80 px-3 py-1 text-xs font-semibold text-ink backdrop-blur-md">
                            Sold out
                          </span>
                        )}
                        <FoodArt
                          icon={selectedItem.icon}
                          imageUrl={selectedItem.imageUrl}
                          className="h-full w-full"
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface/95 to-transparent"
                        />
                      </div>

                      <div className="px-4 pt-2.5">
                        {/* Veg/Non-veg + Name + Rate + Add/Stepper */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                aria-label={
                                  selectedItem.isVeg !== false
                                    ? "Vegetarian"
                                    : "Non-vegetarian"
                                }
                                className={[
                                  "grid h-5 w-5 shrink-0 place-items-center rounded border bg-bg/75",
                                  selectedItem.isVeg !== false
                                    ? "border-ok/60"
                                    : "border-danger/60",
                                ].join(" ")}
                              >
                                <span
                                  className={[
                                    "h-2 w-2 rounded-full",
                                    selectedItem.isVeg !== false
                                      ? "bg-ok"
                                      : "bg-danger",
                                  ].join(" ")}
                                />
                              </span>
                              {selectedItem.savingsPaise ? (
                                <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] font-bold text-gold">
                                  Save {formatRupees(selectedItem.savingsPaise)}
                                </span>
                              ) : selectedItem.isCombo ? (
                                <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] font-bold text-gold">
                                  Combo deal
                                </span>
                              ) : selectedItem.isFeatured ? (
                                <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] font-bold text-gold">
                                  Featured special
                                </span>
                              ) : null}
                            </div>

                            <Dialog.Title className="mt-1.5 font-display text-xl font-bold leading-tight text-ink sm:text-2xl">
                              {selectedItem.name}
                            </Dialog.Title>

                            <p className="mt-0.5 text-base font-bold tabular-nums text-gold">
                              {formatRupees(selectedItem.pricePaise)}
                            </p>
                          </div>

                          <div className="shrink-0 pt-1">
                            {!selectedItem.inStock ? (
                              <span className="inline-flex min-h-[44px] items-center rounded-full border border-line bg-surface-elevated px-3.5 text-xs font-semibold text-muted">
                                Sold out
                              </span>
                            ) : (cart[selectedItem.id] ?? 0) > 0 ? (
                              <Stepper
                                value={cart[selectedItem.id] ?? 0}
                                itemName={selectedItem.name}
                                onDecrement={() => decrement(selectedItem.id)}
                                onIncrement={() => increment(selectedItem.id)}
                              />
                            ) : !selectedItem.isCombo ? (
                              <motion.button
                                type="button"
                                whileTap={
                                  prefersReducedMotion
                                    ? undefined
                                    : { scale: 0.94 }
                                }
                                transition={{
                                  type: "spring",
                                  bounce: 0,
                                  duration: 0.2,
                                }}
                                onClick={() => increment(selectedItem.id)}
                                aria-label={`Add ${selectedItem.name}`}
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-gold px-5 text-sm font-bold text-bg shadow-md cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                              >
                                <span>Add</span>
                                <span className="text-base leading-none">+</span>
                              </motion.button>
                            ) : null}
                          </div>
                        </div>

                        {selectedItem.description && (
                          <p className="mt-2 text-xs leading-relaxed text-muted sm:text-sm">
                            {selectedItem.description}
                          </p>
                        )}

                        {selectedItem.isCombo && selectedItem.inStock && (
                          <div className="mt-3 space-y-2.5 border-t border-line/70 pt-3">
                            <div>
                              <p className="mb-1.5 text-xs font-semibold text-muted">
                                1. Choose Popcorn flavour
                              </p>
                              <div className="grid grid-cols-2 gap-2">
                                {(["Salted", "Caramel"] as const).map(
                                  (choice) => {
                                    const isActive = comboPopcorn === choice;
                                    return (
                                      <motion.button
                                        key={choice}
                                        type="button"
                                        whileTap={
                                          prefersReducedMotion
                                            ? undefined
                                            : { scale: 0.97 }
                                        }
                                        onClick={() => setComboPopcorn(choice)}
                                        className={[
                                          "relative flex min-h-[44px] items-center gap-2 rounded-[12px] border px-2.5 text-left text-xs font-semibold cursor-pointer transition-colors sm:text-sm",
                                          isActive
                                            ? "border-transparent text-gold"
                                            : "border-line bg-surface-elevated text-ink",
                                        ].join(" ")}
                                      >
                                        {isActive && (
                                          <motion.span
                                            layoutId="combo-popcorn-pill"
                                            transition={
                                              prefersReducedMotion
                                                ? { duration: 0.01 }
                                                : {
                                                    type: "spring",
                                                    bounce: 0.12,
                                                    duration: 0.32,
                                                  }
                                            }
                                            className="absolute inset-0 rounded-[12px] border border-gold bg-gold/15"
                                          />
                                        )}
                                        <div className="relative z-10 h-8 w-8 shrink-0 overflow-hidden rounded-[8px] border border-line/60">
                                          <FoodArt
                                            icon={
                                              choice === "Caramel"
                                                ? "caramel_popcorn"
                                                : "popcorn"
                                            }
                                          />
                                        </div>
                                        <span className="relative z-10">
                                          {choice} Large
                                        </span>
                                      </motion.button>
                                    );
                                  }
                                )}
                              </div>
                            </div>

                            <div>
                              <p className="mb-1.5 text-xs font-semibold text-muted">
                                2. Choose Drink (500 ml)
                              </p>
                              <div className="grid grid-cols-2 gap-2">
                                {(["Cola", "Masala Soda"] as const).map(
                                  (choice) => {
                                    const isActive = comboDrink === choice;
                                    return (
                                      <motion.button
                                        key={choice}
                                        type="button"
                                        whileTap={
                                          prefersReducedMotion
                                            ? undefined
                                            : { scale: 0.97 }
                                        }
                                        onClick={() => setComboDrink(choice)}
                                        className={[
                                          "relative flex min-h-[44px] items-center gap-2 rounded-[12px] border px-2.5 text-left text-xs font-semibold cursor-pointer transition-colors sm:text-sm",
                                          isActive
                                            ? "border-transparent text-gold"
                                            : "border-line bg-surface-elevated text-ink",
                                        ].join(" ")}
                                      >
                                        {isActive && (
                                          <motion.span
                                            layoutId="combo-drink-pill"
                                            transition={
                                              prefersReducedMotion
                                                ? { duration: 0.01 }
                                                : {
                                                    type: "spring",
                                                    bounce: 0.12,
                                                    duration: 0.32,
                                                  }
                                            }
                                            className="absolute inset-0 rounded-[12px] border border-gold bg-gold/15"
                                          />
                                        )}
                                        <div className="relative z-10 h-9 w-9 shrink-0 overflow-hidden rounded-[8px] border border-line/60">
                                          <FoodArt
                                            icon={
                                              choice === "Masala Soda"
                                                ? "masala_soda"
                                                : "cola"
                                            }
                                          />
                                        </div>
                                        <span className="relative z-10">
                                          {choice}
                                        </span>
                                      </motion.button>
                                    );
                                  }
                                )}
                              </div>
                            </div>

                            <div className="pt-1">
                              <Button
                                fullWidth
                                onClick={() => {
                                  increment(selectedItem.id);
                                  setSelectedItem(null);
                                }}
                              >
                                Add {comboPopcorn} + {comboDrink} ·{" "}
                                {formatRupees(selectedItem.pricePaise)}
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                </Dialog.Content>
              </div>
            </Dialog.Portal>
          )}
        </AnimatePresence>
      </Dialog.Root>
    </div>
  );
}
