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
      <div className="relative mx-auto flex min-h-dvh w-full max-w-[430px] flex-col overflow-x-hidden bg-[#0c0b08] text-[#f8f8f8]">
        {/* Subtle cinema ambient glow + top-right 35mm filmstrip roll */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(ellipse_at_top,rgba(203,255,10,0.12)_0%,transparent_68%)]"
        />
        <svg
          aria-hidden="true"
          viewBox="0 0 260 110"
          fill="none"
          className="pointer-events-none absolute -right-10 -top-4 h-[110px] w-[260px] -rotate-12 opacity-25"
        >
          <rect x="2" y="10" width="256" height="84" rx="4" stroke="#d7ff00" strokeWidth="2" fill="#18160c" />
          <line x1="2" y1="26" x2="258" y2="26" stroke="#d7ff00" strokeOpacity="0.45" strokeWidth="1.2" />
          <line x1="2" y1="78" x2="258" y2="78" stroke="#d7ff00" strokeOpacity="0.45" strokeWidth="1.2" />
          {[14, 38, 62, 86, 110, 134, 158, 182, 206, 230].map((x) => (
            <g key={x}>
              <rect x={x} y="14" width="12" height="8" rx="1.5" fill="#d7ff00" fillOpacity="0.65" />
              <rect x={x} y="82" width="12" height="8" rx="1.5" fill="#d7ff00" fillOpacity="0.65" />
            </g>
          ))}
          {[18, 78, 138, 198].map((x) => (
            <rect key={x} x={x} y="32" width="48" height="40" rx="2" stroke="#d7ff00" strokeOpacity="0.3" strokeWidth="1.2" />
          ))}
        </svg>

        {/* Cinema Header */}
        <header className="relative z-10 flex items-center gap-3 px-5 pb-2 pt-5">
          <div className="grid h-[41px] w-[40px] shrink-0 place-items-center rounded-[11px] bg-gradient-to-b from-[#ddff00] to-[#c3fa00] text-[#08080a] shadow-[0_0_14px_0_rgba(188,242,0,0.25)]">
            <svg
              width="21"
              height="21"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 11v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8H4Z" />
              <path d="m4 11 1-4 14-3 1 4" />
              <path d="m10 14 4 2.5-4 2.5v-5Z" fill="currentColor" />
            </svg>
          </div>
          <span aria-hidden="true" className="h-[34px] w-px bg-[#e4e4e4]/30" />
          <div className="min-w-0">
            <h1 className="font-display text-[18px] font-bold leading-[21px] tracking-[0.2px] text-[#f8f8f8]">
              {screen.theatreName}
            </h1>
            <p className="text-[12.5px] leading-[15px] text-[#a1a1aa]">
              Express interval ordering
            </p>
          </div>
        </header>

        <main className="relative z-10 flex-1 px-3.5 pb-8 pt-3">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", bounce: 0, duration: 0.32 }}
            className="space-y-4"
          >
            {/* Now Showing Ticket Card (gradient specular rim border) */}
            <div className="rounded-[21px] bg-gradient-to-br from-[#fff3b0]/75 via-[#d7ff00]/35 to-white/10 p-[1px] shadow-[0_0_28px_-6px_rgba(215,255,0,0.25),0_14px_34px_-14px_rgba(0,0,0,0.85)]">
              <div className="relative overflow-hidden rounded-[20px] bg-gradient-to-br from-[#191915] via-[#121210] to-[#0f0f0d] px-4 py-4">
              {/* Popcorn bucket, clapperboard & filmstrip artwork */}
              <img
                src="/images/checkin-popcorn.webp"
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute right-0 top-0 h-full w-[62%] object-cover object-right mix-blend-screen opacity-90"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#141411] via-[#141411]/65 to-transparent"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -left-8 -top-8 h-28 w-28 rounded-full bg-[#d7ff00]/15 blur-2xl"
              />

              <div className="relative z-10 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[9.5px] font-bold uppercase tracking-[1.8px] text-[#d7ff00]">
                  <span
                    className="h-2 w-2 rounded-full bg-[#d7ff00] shadow-[0_0_8px_#d7ff00]"
                    aria-hidden="true"
                  />
                  Now Showing
                </span>
                <OrderingCountdown
                  variant="pill"
                  closesAtMs={screen.orderingClosesAtMs}
                  closesAtLabel={screen.orderingClosesAt}
                  fallbackMinutes={
                    screen.orderingClosesInMinutes ?? screen.intervalInMinutes
                  }
                />
              </div>

              <h2 className="relative z-10 mt-3 font-display text-[28px] font-bold leading-[1.15] tracking-[0.13px] text-[#f8f8f8]">
                {screen.movieName}
              </h2>

              <div className="relative z-10 my-3.5 h-px w-full bg-gradient-to-r from-[#aeaaa4]/45 via-[#aeaaa4]/40 to-transparent" />

              <div className="relative z-10 flex flex-nowrap items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2 text-[10.5px] whitespace-nowrap">
                  <span className="inline-flex items-center gap-1 text-[#f8f8f8]">
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="shrink-0 text-[#a1a1aa]"
                      aria-hidden="true"
                    >
                      <rect x="3" y="4" width="18" height="17" rx="2" />
                      <path d="M16 2v4M8 2v4M3 10h18" />
                    </svg>
                    <span>Show at {screen.showTime}</span>
                  </span>
                  <span aria-hidden="true" className="h-3.5 w-px shrink-0 bg-[#5e5b58]" />
                  <span className="inline-flex items-center gap-1 font-bold text-[#d7ff00]">
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="shrink-0"
                      aria-hidden="true"
                    >
                      <rect x="2" y="4" width="20" height="14" rx="2" />
                      <path d="M8 21h8" strokeLinecap="round" />
                    </svg>
                    <span>Screen {screen.screenNumber}</span>
                  </span>
                </div>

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
                    className="inline-flex h-[29px] shrink-0 items-center gap-1.5 rounded-[10px] border border-[#777268] bg-[#0c0a07]/90 px-2.5 text-[10px] font-medium text-[#f8f8f8] outline-none transition-colors hover:border-[#d7ff00] focus:border-[#d7ff00] cursor-pointer"
                  >
                    <svg
                      width="12"
                      height="12"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      className="text-[#a1a1aa]"
                      aria-hidden="true"
                    >
                      <path d="m17 2 4 4-4 4" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M3 11v-1a4 4 0 0 1 4-4h14" strokeLinecap="round" />
                      <path d="m7 22-4-4 4-4" strokeLinecap="round" strokeLinejoin="round" />
                      <path d="M21 13v1a4 4 0 0 1-4 4H3" strokeLinecap="round" />
                    </svg>
                    <span>
                      Switch: <Select.Value />
                    </span>
                    <Select.Icon className="text-[#a1a1aa]">
                      <svg
                        width="10"
                        height="10"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.4"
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
                    <Select.Content position="popper" sideOffset={6} align="end" asChild>
                      <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: -4 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        transition={{ duration: 0.18, ease: "easeOut" }}
                        className="glass-chrome z-50 min-w-[148px] overflow-hidden rounded-[14px] border border-line p-1.5 shadow-2xl"
                      >
                        <Select.Viewport className="space-y-1">
                          {availableScreens.map((num) => (
                            <Select.Item
                              key={num}
                              value={String(num)}
                              className="flex min-h-[40px] cursor-pointer items-center justify-between rounded-[10px] px-3 text-xs font-semibold text-ink outline-none data-[highlighted]:bg-surface-elevated data-[state=checked]:text-gold"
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
            </div>

            {/* 3-Step Order Progress */}
            <div className="relative grid grid-cols-3 items-start px-2 py-1">
              {/* Connector lines behind step circles */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[22%] right-[52%] top-[15px] h-[1.5px]"
                style={{
                  backgroundImage:
                    "linear-gradient(90deg, #cfff00 0%, #cfff00 45%, #898989 65%, #a2a2a2 100%)",
                }}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-[52%] right-[22%] top-[15px] h-[1.5px] bg-[#434343]"
              />

              <div className="relative z-10 flex flex-col items-center gap-1">
                <span className="grid h-[23px] w-[23px] place-items-center rounded-full bg-[#cbff0a] text-[13px] font-bold text-[#101100] shadow-[0_0_16px_2px_rgba(201,255,0,0.63)]">
                  1
                </span>
                <span className="text-[11px] font-bold text-[#d7ff00]">
                  1. Seat Check-in
                </span>
              </div>

              <div className="relative z-10 flex flex-col items-center gap-1">
                <span className="grid h-[23px] w-[23px] place-items-center rounded-full border border-[#686868] bg-gradient-to-b from-[#303030] to-[#151515] text-[13px] font-bold text-[#f8f8f8]">
                  2
                </span>
                <span className="text-[11px] font-normal text-[#f8f8f8]">
                  2. Pick Snacks
                </span>
              </div>

              <div className="relative z-10 flex flex-col items-center gap-1">
                <span className="grid h-[23px] w-[23px] place-items-center rounded-full border border-[#686868] bg-gradient-to-b from-[#303030] to-[#151515] text-[13px] font-bold text-[#f8f8f8]">
                  3
                </span>
                <span className="text-[11px] font-normal text-[#f8f8f8]">
                  3. Express Pickup
                </span>
              </div>
            </div>

            {/* Seat Check-in Panel (top-left lime gradient border) */}
            <div className="rounded-[23px] bg-gradient-to-br from-[#cbff0a]/65 via-white/12 to-white/5 p-[1px] shadow-[0_14px_36px_-12px_rgba(0,0,0,0.85)]">
              <form
                onSubmit={handleDetailsSubmit}
                className="relative overflow-hidden rounded-[22px] p-5"
                style={{
                  backgroundImage:
                    "radial-gradient(circle at 88% 85%, rgba(170,204,0,0.12) 0%, transparent 48%), linear-gradient(180deg, rgb(30,30,29) 0%, rgb(22,22,21) 28%, rgb(18,18,17) 75%, rgb(21,21,17) 100%)",
                }}
              >
                <div className="relative z-10 space-y-4">
                  <div>
                    <div className="flex items-center gap-3">
                      <svg
                        width="26"
                        height="26"
                        viewBox="0 0 24 24"
                        fill="#cbff0a"
                        aria-hidden="true"
                      >
                        <path d="M5 11V6.5C5 4.57 6.57 3 8.5 3h7C17.43 3 19 4.57 19 6.5V11a3 3 0 0 1 2 2.83V17a1 1 0 0 1-1 1h-1v3a1 1 0 1 1-2 0v-3H7v3a1 1 0 1 1-2 0v-3H4a1 1 0 0 1-1-1v-3.17A3 3 0 0 1 5 11Zm2 0h10V6.5c0-.83-.67-1.5-1.5-1.5h-7C7.67 5 7 5.67 7 6.5V11Zm-2 2.83V16h14v-2.17a1 1 0 0 0-2 0V14H7v-.17a1 1 0 0 0-2 0Z" />
                      </svg>
                      <h3 className="font-display text-[24px] font-bold leading-[28px] tracking-[0.04px] text-[#f8f8f8]">
                        Seat check-in
                      </h3>
                    </div>
                  <p className="mt-1.5 text-[12.5px] leading-[17px] text-[#eeeeef]/90">
                    Enter your seat &amp; details to receive your free pickup token.
                  </p>
                </div>

                {detailsError && (
                  <div
                    role="alert"
                    className="rounded-[12px] border border-danger bg-danger/15 p-3 text-sm text-ink"
                  >
                    {detailsError}
                  </div>
                )}

                <div className="space-y-3.5">
                  <div>
                    <label
                      htmlFor="cust-seat"
                      className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[1.1px] text-[#eeeeef]"
                    >
                      <span>Seat number</span>
                      <span
                        className="h-1 w-1 rounded-full bg-[#d7ff00]"
                        aria-hidden="true"
                      />
                    </label>
                    <div className="group relative mt-1.5">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a1a1aa] transition-colors group-focus-within:text-[#d7ff00]"
                      >
                        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3" />
                          <path d="M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v2H7v-2a2 2 0 0 0-4 0v5Z" />
                          <path d="M5 18v2M19 18v2" />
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
                        placeholder="A-12"
                        className="h-[44px] w-full rounded-[12px] border border-[#646464] bg-gradient-to-br from-[#0a0a09] via-[#0c0c0b] to-[#090909] pl-11 pr-3 text-[16px] uppercase text-[#f8f8f8] outline-none transition-all focus:border-[#d7ff00] focus:ring-2 focus:ring-[#d7ff00]/20"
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
                      className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[1.1px] text-[#eeeeef]"
                    >
                      <span>Your name</span>
                      <span
                        className="h-1 w-1 rounded-full bg-[#d7ff00]"
                        aria-hidden="true"
                      />
                    </label>
                    <div className="group relative mt-1.5">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a1a1aa] transition-colors group-focus-within:text-[#d7ff00]"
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
                        placeholder="Kishore"
                        className="h-[44px] w-full rounded-[12px] border border-[#646464] bg-gradient-to-br from-[#0a0a09] via-[#0c0c0b] to-[#090909] pl-11 pr-3 text-[16px] text-[#f8f8f8] outline-none transition-all focus:border-[#d7ff00] focus:ring-2 focus:ring-[#d7ff00]/20"
                      />
                    </div>
                    {fieldErrors.name && (
                      <p className="mt-1 text-xs font-medium text-danger">
                        {fieldErrors.name}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="cust-phone"
                      className="inline-flex items-center gap-1.5 text-[10px] font-medium uppercase tracking-[1.1px] text-[#eeeeef]"
                    >
                      <span>Phone number</span>
                      <span
                        className="h-1 w-1 rounded-full bg-[#d7ff00]"
                        aria-hidden="true"
                      />
                    </label>
                    <div className="group relative mt-1.5">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#a1a1aa] transition-colors group-focus-within:text-[#d7ff00]"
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
                        className="h-[44px] w-full rounded-[12px] border border-[#646464] bg-gradient-to-br from-[#0a0a09] via-[#0c0c0b] to-[#090909] pl-11 pr-4 text-[16px] text-[#f8f8f8] outline-none transition-all focus:border-[#d7ff00] focus:ring-2 focus:ring-[#d7ff00]/20"
                      />
                    </div>
                    {fieldErrors.phone && (
                      <p className="mt-1 text-xs font-medium text-danger">
                        {fieldErrors.phone}
                      </p>
                    )}
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    className="flex h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-[19px] bg-gradient-to-b from-[#ddff00] via-[#bdeb00] to-[#d3ff00] text-[16px] font-bold text-[#101100] shadow-[0_0_10px_1px_rgba(207,255,0,0.55),inset_0_1.5px_5px_0_rgba(231,255,69,0.48)] transition-transform active:scale-[0.98]"
                  >
                    <span>Browse Snack Menu</span>
                    <span aria-hidden="true">→</span>
                  </button>

                  <div className="mt-3 flex items-center justify-between gap-2">
                    <span aria-hidden="true" className="h-px flex-1 bg-[#81817d]/60" />
                    <span className="inline-flex shrink-0 items-center gap-1.5 text-[10px] text-[#d4d4d8]">
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#d7ff00"
                        strokeWidth="2.1"
                        aria-hidden="true"
                      >
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        <path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                      <span>No app download · Pay via UPI, Cards or Netbanking</span>
                    </span>
                    <span aria-hidden="true" className="h-px flex-1 bg-[#81817d]/60" />
                  </div>
                </div>
                </div>
              </form>
            </div>

            <div className="pt-0.5 text-center">
              <Link
                href="/find"
                className="inline-flex min-h-[36px] items-center justify-center gap-2 text-[12px] font-medium text-[#f8f8f8] underline underline-offset-4 hover:text-[#d7ff00]"
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                  <path d="M3 3v5h5" />
                  <path d="M12 7v5l3 2" strokeLinecap="round" />
                </svg>
                <span>Already ordered? Track your pickup token</span>
              </Link>
            </div>
          </motion.div>
        </main>

        {/* Bottom cinema filmstrip rolls */}
        <svg
          aria-hidden="true"
          viewBox="0 0 220 90"
          fill="none"
          className="pointer-events-none absolute -bottom-5 -left-10 h-[90px] w-[220px] rotate-12 opacity-20"
        >
          <rect x="2" y="8" width="216" height="72" rx="4" stroke="#d7ff00" strokeWidth="2" fill="#18160c" />
          <line x1="2" y1="22" x2="218" y2="22" stroke="#d7ff00" strokeOpacity="0.45" strokeWidth="1.2" />
          <line x1="2" y1="66" x2="218" y2="66" stroke="#d7ff00" strokeOpacity="0.45" strokeWidth="1.2" />
          {[12, 34, 56, 78, 100, 122, 144, 166, 188].map((x) => (
            <g key={x}>
              <rect x={x} y="12" width="11" height="7" rx="1.5" fill="#d7ff00" fillOpacity="0.65" />
              <rect x={x} y="69" width="11" height="7" rx="1.5" fill="#d7ff00" fillOpacity="0.65" />
            </g>
          ))}
          {[16, 70, 124, 178].map((x) => (
            <rect key={x} x={x} y="27" width="42" height="34" rx="2" stroke="#d7ff00" strokeOpacity="0.3" strokeWidth="1.2" />
          ))}
        </svg>
        <svg
          aria-hidden="true"
          viewBox="0 0 220 90"
          fill="none"
          className="pointer-events-none absolute -bottom-5 -right-10 h-[90px] w-[220px] -rotate-12 opacity-20"
        >
          <rect x="2" y="8" width="216" height="72" rx="4" stroke="#d7ff00" strokeWidth="2" fill="#18160c" />
          <line x1="2" y1="22" x2="218" y2="22" stroke="#d7ff00" strokeOpacity="0.45" strokeWidth="1.2" />
          <line x1="2" y1="66" x2="218" y2="66" stroke="#d7ff00" strokeOpacity="0.45" strokeWidth="1.2" />
          {[12, 34, 56, 78, 100, 122, 144, 166, 188].map((x) => (
            <g key={x}>
              <rect x={x} y="12" width="11" height="7" rx="1.5" fill="#d7ff00" fillOpacity="0.65" />
              <rect x={x} y="69" width="11" height="7" rx="1.5" fill="#d7ff00" fillOpacity="0.65" />
            </g>
          ))}
          {[16, 70, 124, 178].map((x) => (
            <rect key={x} x={x} y="27" width="42" height="34" rx="2" stroke="#d7ff00" strokeOpacity="0.3" strokeWidth="1.2" />
          ))}
        </svg>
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
