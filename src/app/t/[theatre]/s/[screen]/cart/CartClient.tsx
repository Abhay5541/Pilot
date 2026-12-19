"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RiCheckLine } from "@remixicon/react";
import {
  formatRupees,
  getErrorRoute,
  type DataResult,
  type MenuResponse,
  type Order,
} from "@/lib/types";
import {
  Button,
  Card,
  FoodArt,
  Header,
  Stepper,
  useCart,
} from "@/components";
import { RollingRupees } from "@/components/RollingRupees";
import { OrderingCountdown } from "@/components/OrderingCountdown";
import { subscribeToTables } from "@/lib/realtime";

export function CartClient({ menu }: { menu: MenuResponse }) {
  const router = useRouter();
  const pathname = usePathname();
  const prefersReducedMotion = useReducedMotion();
  const { screen, items: menuItems } = menu;
  const {
    items: cart,
    comboNotes,
    idempotencyKey,
    customerDetails,
    setCustomerDetails,
    syncShowSession,
    increment,
    decrement,
    removeItem,
    setQty,
  } = useCart();

  const [customerName, setCustomerName] = React.useState(
    customerDetails.name || ""
  );
  const [seatNumber, setSeatNumber] = React.useState(
    customerDetails.seatNumber || ""
  );
  const [phone, setPhone] = React.useState(customerDetails.phone || "");
  const [submitting, setSubmitting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const [soldOutIds, setSoldOutIds] = React.useState<string[]>([]);
  const [undoItem, setUndoItem] = React.useState<{
    id: string;
    name: string;
    qty: number;
  } | null>(null);
  const [taxRate, setTaxRate] = React.useState(0.05);
  const [platformFeeRate, setPlatformFeeRate] = React.useState(0.02);
  const [undoRemainingMs, setUndoRemainingMs] = React.useState(5000);
  const [undoPaused, setUndoPaused] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<{
    name?: string;
    seat?: string;
    phone?: string;
  }>({});

  const isCartNameValid =
    customerName.trim().length >= 2 && customerName.trim().length <= 100;
  const isCartSeatValid =
    seatNumber.trim().length >= 1 && seatNumber.trim().length <= 20;
  const isCartPhoneValid =
    /^[+]?[0-9\s-]{10,15}$/.test(phone.trim()) &&
    phone.replace(/\D/g, "").length >= 10;

  const validateField = (field: "name" | "seat" | "phone") => {
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (field === "name") {
        next.name =
          customerName.trim().length > 100
            ? "Name is too long (max 100 characters)."
            : undefined;
      } else if (field === "seat") {
        next.seat = seatNumber.trim().length < 1 ? "Enter your seat (e.g. J-12)." : undefined;
      } else if (field === "phone") {
        next.phone = !/^[+]?[0-9\s-]{10,15}$/.test(phone.trim())
          ? "Enter a valid 10-digit phone number."
          : undefined;
      }
      return next;
    });
  };

  React.useEffect(() => {
    setSubmitting(false);
    setErrorMessage(null);
    setSoldOutIds([]);
    const onPageShow = () => {
      setSubmitting(false);
      setErrorMessage(null);
      setSoldOutIds([]);
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, [pathname]);

  React.useEffect(() => {
    void (async () => {
      try {
        const res = await fetch("/api/settings", { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as {
            settings?: { taxRate?: number; platformFeeRate?: number };
          };
          if (typeof data.settings?.taxRate === "number") {
            setTaxRate(data.settings.taxRate);
          }
          if (typeof data.settings?.platformFeeRate === "number") {
            setPlatformFeeRate(data.settings.platformFeeRate);
          }
        }
      } catch {
        // Keep defaults
      }
    })();
  }, []);

  React.useEffect(() => {
    syncShowSession(screen);
  }, [syncShowSession, screen]);

  React.useEffect(() => {
    return subscribeToTables(
      ["menu_items", "screens", "shows"],
      () => {
        if (!document.hidden) router.refresh();
      },
      250
    );
  }, [router]);

  React.useEffect(() => {
    if (customerDetails.name) setCustomerName(customerDetails.name);
    if (customerDetails.seatNumber) setSeatNumber(customerDetails.seatNumber);
    if (customerDetails.phone) setPhone(customerDetails.phone);
  }, [customerDetails]);

  const selectedItems = React.useMemo(
    () => menuItems.filter((item) => (cart[item.id] ?? 0) > 0),
    [menuItems, cart]
  );

  // Display-only preview; authoritative subtotal, tax & total are computed on server in createOrder()
  const previewSubtotalPaise = React.useMemo(
    () =>
      selectedItems.reduce(
        (sum, item) => sum + (cart[item.id] ?? 0) * item.pricePaise,
        0
      ),
    [selectedItems, cart]
  );
  const previewTaxPaise = Math.round(previewSubtotalPaise * taxRate);
  const previewPlatformFeePaise =
    selectedItems.length > 0
      ? Math.round(previewSubtotalPaise * platformFeeRate)
      : 0;
  const previewTotalPaise =
    previewSubtotalPaise + previewTaxPaise + previewPlatformFeePaise;

  const menuHref = `/t/${screen.theatreSlug}/s/${screen.screenNumber}`;

  React.useEffect(() => {
    if (!undoItem || undoPaused) return;
    let lastTick = performance.now();
    const interval = window.setInterval(() => {
      const now = performance.now();
      const delta = now - lastTick;
      lastTick = now;
      setUndoRemainingMs((prev) => {
        const next = prev - delta;
        if (next <= 0) {
          setUndoItem(null);
          return 0;
        }
        return next;
      });
    }, 50);
    return () => window.clearInterval(interval);
  }, [undoItem, undoPaused]);

  const handleDecrement = (itemId: string, itemName: string) => {
    const currentQty = cart[itemId] ?? 0;
    if (currentQty === 1) {
      setUndoPaused(false);
      setUndoRemainingMs(5000);
      setUndoItem({ id: itemId, name: itemName, qty: 1 });
    }
    decrement(itemId);
  };

  const handleUndo = () => {
    if (!undoItem) return;
    setQty(undoItem.id, undoItem.qty);
    setUndoItem(null);
    setUndoPaused(false);
    setUndoRemainingMs(5000);
  };

  const handleCheckout = async () => {
    if (submitting || selectedItems.length === 0) return;

    setSubmitting(true);
    setErrorMessage(null);
    setSoldOutIds([]);

    setCustomerDetails({
      name: customerName.trim(),
      seatNumber: seatNumber.trim().toUpperCase(),
      phone: phone.trim(),
      confirmed: true,
    });

    try {
      const response = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          theatreSlug: screen.theatreSlug,
          screenNumber: screen.screenNumber,
          customerName: customerName.trim() || "Guest",
          seatNumber,
          phone,
          pickupTiming: "during_interval",
          items: selectedItems.map((item) => ({
            itemId: item.id,
            quantity: cart[item.id],
            ...(comboNotes[item.id] ? { variant: comboNotes[item.id] } : {}),
          })),
          idempotencyKey,
        }),
      });

      const result = (await response.json()) as DataResult<Order>;

      if (!result.ok) {
        if (result.error === "SOLD_OUT" && result.unavailableItemIds) {
          setSoldOutIds(result.unavailableItemIds);
          setErrorMessage(result.message);
          setSubmitting(false);
          return;
        }
        if (
          result.error === "ORDERING_CLOSED" ||
          result.error === "INVALID_QR"
        ) {
          router.push(getErrorRoute(result.error));
          return;
        }
        setErrorMessage(result.message);
        setSubmitting(false);
        return;
      }

      router.push(`${menuHref}/pay?orderId=${encodeURIComponent(result.data.id)}`);
    } catch {
      setErrorMessage("Network issue. Please check your connection and retry.");
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-dvh w-full flex-col bg-bg text-ink">
      <Header
        title="Your cart"
        subtitle={`Screen ${screen.screenNumber} · Seat ${seatNumber || "—"}`}
        showBack
        backHref={menuHref}
      />

      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-28 pt-4">
        <div className="mb-4 flex items-center gap-2 text-xs font-semibold">
          <span className="shrink-0 text-ok">Menu ✓</span>
          <span aria-hidden="true" className="h-px flex-1 bg-ok/50" />
          <span className="shrink-0 rounded-full bg-gold/15 px-2.5 py-0.5 text-gold">
            Cart
          </span>
          <span aria-hidden="true" className="h-px flex-1 bg-line" />
          <span className="shrink-0 text-muted">Pay</span>
        </div>

        {(screen.orderingClosesAtMs || screen.orderingClosesAt) && (
          <div className="mb-3">
            <OrderingCountdown
              variant="banner"
              closesAtMs={screen.orderingClosesAtMs}
              closesAtLabel={screen.orderingClosesAt}
              fallbackMinutes={
                screen.orderingClosesInMinutes ?? screen.intervalInMinutes
              }
            />
          </div>
        )}
        {soldOutIds.length > 0 && (
          <div
            role="alert"
            className="mb-3 rounded-[14px] border border-danger bg-danger/15 p-3.5 text-sm text-ink"
          >
            <p className="font-semibold text-danger">
              Some items just sold out
            </p>
            <p className="mt-0.5 text-muted">
              Remove unavailable items below to continue with your order.
            </p>
          </div>
        )}

        {errorMessage && soldOutIds.length === 0 && (
          <div
            role="alert"
            className="mb-3 rounded-[14px] border border-danger bg-danger/15 p-3.5 text-sm font-medium text-ink"
          >
            {errorMessage}
          </div>
        )}

        <AnimatePresence>
          {undoItem && (
            <motion.div
              key={undoItem.id}
              role="status"
              aria-live="polite"
              aria-atomic="true"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
              animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.98 }}
              transition={{ type: "spring", bounce: 0, duration: 0.25 }}
              onMouseEnter={() => setUndoPaused(true)}
              onMouseLeave={() => setUndoPaused(false)}
              onFocusCapture={() => setUndoPaused(true)}
              onBlurCapture={() => setUndoPaused(false)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setUndoItem(null);
                  setUndoPaused(false);
                }
              }}
              className="relative mb-3 overflow-hidden rounded-[14px] border border-line bg-surface-elevated px-4 py-2.5 text-sm shadow-lg"
            >
              <div className="flex items-center justify-between gap-3">
                <span className="truncate text-ink">
                  Removed <span className="font-semibold">{undoItem.name}</span>
                </span>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="inline-flex min-w-[26px] items-center justify-center rounded-full bg-bg/80 px-2 py-0.5 text-xs font-bold tabular-nums text-muted"
                  >
                    {Math.max(1, Math.ceil(undoRemainingMs / 1000))}s
                  </span>
                  <button
                    type="button"
                    onClick={handleUndo}
                    className="inline-flex min-h-[44px] items-center rounded-lg px-2.5 font-bold text-gold transition-transform active:scale-[0.96] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                  >
                    Undo
                  </button>
                </div>
              </div>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 bg-white/10"
              >
                <div
                  className="h-full w-full origin-left bg-gold transition-transform duration-75 ease-linear"
                  style={{
                    transform: `scaleX(${Math.max(0, Math.min(1, undoRemainingMs / 5000))})`,
                  }}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {selectedItems.length === 0 ? (
          <Card className="py-10 text-center">
            <div className="mx-auto mb-4 h-28 w-28 overflow-hidden rounded-[22px] border border-gold/20 bg-bg shadow-lg">
              <Image
                src="/images/empty-bucket.jpg"
                alt=""
                width={112}
                height={112}
                className="h-full w-full object-cover"
              />
            </div>
            <p className="font-display text-2xl font-bold text-ink">
              Your cart is empty
            </p>
            <p className="mt-1 text-sm text-muted">
              Add popcorn, drinks, or snacks from the menu.
            </p>
            <div className="mt-5">
              <Link
                href={menuHref}
                className="inline-flex min-h-[44px] items-center justify-center rounded-[12px] bg-gold px-5 font-bold text-bg"
              >
                Browse menu
              </Link>
            </div>
          </Card>
        ) : (
          <>
            <div className="flex flex-col gap-3">
              <AnimatePresence initial={false}>
                {selectedItems.map((item) => {
                  const qty = cart[item.id] ?? 0;
                  const isSoldOut =
                    soldOutIds.includes(item.id) || !item.inStock;
                  return (
                    <motion.div
                      key={item.id}
                      layout
                      initial={{ opacity: 0, scale: 0.96 }}
                      animate={{
                        opacity: 1,
                        scale: 1,
                        transition: { duration: 0.25, ease: "easeOut" },
                      }}
                      exit={{
                        opacity: 0,
                        scale: 0.94,
                        height: 0,
                        transition: { duration: 0.19, ease: "easeIn" },
                      }}
                    >
                      <Card
                        padding="sm"
                        className={[
                          "flex items-center gap-3",
                          isSoldOut ? "border-danger" : "",
                        ].join(" ")}
                      >
                        <div className="food-stage grid h-16 w-16 shrink-0 place-items-center rounded-[12px]">
                          <FoodArt icon={item.icon} imageUrl={item.imageUrl} className="h-14 w-14" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h2 className="truncate font-semibold text-ink">
                            {item.name}
                          </h2>
                          {comboNotes[item.id] && (
                            <p className="truncate text-xs font-medium text-gold">
                              {comboNotes[item.id]}
                            </p>
                          )}
                          <p
                            className={[
                              "text-sm",
                              isSoldOut
                                ? "font-semibold text-danger"
                                : "text-muted",
                            ].join(" ")}
                          >
                            {isSoldOut
                              ? "Just sold out"
                              : formatRupees(item.pricePaise)}
                          </p>
                        </div>

                        {isSoldOut ? (
                          <Button
                            variant="secondary"
                            size="compact"
                            onClick={() => {
                              removeItem(item.id);
                              setSoldOutIds((prev) => {
                                const next = prev.filter((id) => id !== item.id);
                                if (next.length === 0) {
                                  setErrorMessage(null);
                                }
                                return next;
                              });
                            }}
                          >
                            Remove
                          </Button>
                        ) : (
                          <Stepper
                            compact
                            value={qty}
                            itemName={item.name}
                            onDecrement={() =>
                              handleDecrement(item.id, item.name)
                            }
                            onIncrement={() => increment(item.id)}
                          />
                        )}
                      </Card>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>

            <div className="mt-5 flex items-center justify-between rounded-[14px] border border-line bg-surface px-4 py-3 text-sm">
              <span className="inline-flex items-center gap-2 font-semibold text-ink">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-gold" aria-hidden="true">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" strokeLinecap="round" />
                </svg>
                Pickup
              </span>
              <span className="rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-gold">
                During interval
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3.5">
              <div>
                <label
                  htmlFor="customer-name"
                  className="block text-sm font-semibold text-ink"
                >
                  Name <span className="text-xs font-normal text-muted">(optional)</span>
                </label>
                <div className="group relative mt-1.5">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted transition-colors group-focus-within:text-gold"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="8" r="4" />
                      <path d="M4 20a8 8 0 0 1 16 0" />
                    </svg>
                  </span>
                  <input
                    id="customer-name"
                    type="text"
                    autoComplete="name"
                    value={customerName}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (fieldErrors.name) validateField("name");
                    }}
                    onBlur={() => validateField("name")}
                    aria-invalid={Boolean(fieldErrors.name)}
                    placeholder="Rahul Sharma"
                    className="h-[50px] w-full rounded-[12px] border border-line bg-surface pl-10 pr-10 text-base text-ink outline-none focus:border-gold"
                  />
                  <AnimatePresence>
                    {isCartNameValid && (
                      <motion.span
                        key="cart-name-tick"
                        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.7 }}
                        transition={{ type: "spring", bounce: 0, duration: 0.16 }}
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ok"
                      >
                        <RiCheckLine className="size-4" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                {fieldErrors.name && (
                  <p className="mt-1 text-xs font-medium text-danger">
                    {fieldErrors.name}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="customer-seat"
                  className="block text-sm font-semibold text-ink"
                >
                  Seat number
                </label>
                <div className="group relative mt-1.5">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted transition-colors group-focus-within:text-gold"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6 10V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v4" />
                      <path d="M4 11a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v5H4v-5z" />
                      <path d="M6 16v3M18 16v3" />
                    </svg>
                  </span>
                  <input
                    id="customer-seat"
                    type="text"
                    autoCapitalize="characters"
                    value={seatNumber}
                    onChange={(e) => {
                      setSeatNumber(e.target.value);
                      if (fieldErrors.seat) validateField("seat");
                    }}
                    onBlur={() => validateField("seat")}
                    aria-invalid={Boolean(fieldErrors.seat)}
                    placeholder="J-12"
                    className="h-[50px] w-full rounded-[12px] border border-line bg-surface pl-10 pr-10 text-base uppercase text-ink outline-none focus:border-gold"
                  />
                  <AnimatePresence>
                    {isCartSeatValid && (
                      <motion.span
                        key="cart-seat-tick"
                        initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.7 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.7 }}
                        transition={{ type: "spring", bounce: 0, duration: 0.16 }}
                        aria-hidden="true"
                        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ok"
                      >
                        <RiCheckLine className="size-4" />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </div>
                {fieldErrors.seat && (
                  <p className="mt-1 text-xs font-medium text-danger">
                    {fieldErrors.seat}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-3.5">
              <label
                htmlFor="customer-phone"
                className="block text-sm font-semibold text-ink"
              >
                Phone number for your e-bill
              </label>
              <div className="group relative mt-1.5">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted transition-colors group-focus-within:text-gold"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7A2 2 0 0 1 22 16.9z" />
                  </svg>
                </span>
                <input
                  id="customer-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (fieldErrors.phone) validateField("phone");
                  }}
                  onBlur={() => validateField("phone")}
                  aria-invalid={Boolean(fieldErrors.phone)}
                  placeholder="+91 XXXXX XXXXX"
                  className="h-[50px] w-full rounded-[12px] border border-line bg-surface pl-10 pr-10 text-base text-ink outline-none focus:border-gold"
                />
                <AnimatePresence>
                  {isCartPhoneValid && (
                    <motion.span
                      key="cart-phone-tick"
                      initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.7 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.7 }}
                      transition={{ type: "spring", bounce: 0, duration: 0.16 }}
                      aria-hidden="true"
                      className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-ok"
                    >
                      <RiCheckLine className="size-4" />
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
              {fieldErrors.phone && (
                <p className="mt-1 text-xs font-medium text-danger">
                  {fieldErrors.phone}
                </p>
              )}
            </div>

            <Card className="mt-4">
              <div className="flex justify-between py-1 text-[15px] text-muted">
                <span>Subtotal</span>
                <span>{formatRupees(previewSubtotalPaise)}</span>
              </div>
              <div className="flex justify-between py-1 text-[15px] text-muted">
                <span>Taxes ({Math.round(taxRate * 100)}%)</span>
                <span>{formatRupees(previewTaxPaise)}</span>
              </div>
              {previewPlatformFeePaise > 0 && (
                <div className="flex justify-between py-1 text-[15px] text-muted">
                  <span>
                    Platform fee ({Number((platformFeeRate * 100).toFixed(2))}%)
                  </span>
                  <span>{formatRupees(previewPlatformFeePaise)}</span>
                </div>
              )}
              <div className="mt-2 flex justify-between border-t border-dashed border-white/[0.08] pt-3 text-[17px] font-bold text-ink">
                <span>Total</span>
                <RollingRupees paise={previewTotalPaise} />
              </div>
              <p className="mt-2.5 flex items-center gap-1.5 text-xs text-muted">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" className="shrink-0 text-ok" aria-hidden="true">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  <path d="m9 12 2 2 4-4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Instant UPI checkout · Token issued immediately after payment
              </p>
            </Card>
          </>
        )}
      </main>

      {selectedItems.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 w-full px-4 pb-4">
          <div className="glass-chrome pointer-events-auto mx-auto w-full max-w-5xl rounded-[20px] border border-white/10 p-2.5 shadow-[0_16px_36px_-12px_rgba(0,0,0,0.75)]">
            <Button
              fullWidth
              disabled={submitting || soldOutIds.length > 0}
              onClick={handleCheckout}
            >
              {submitting ? (
                "Creating order..."
              ) : (
                <>
                  Pay <RollingRupees paise={previewTotalPaise} /> with UPI
                </>
              )}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
