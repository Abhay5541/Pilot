"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import * as Dialog from "@radix-ui/react-dialog";
import {
  AnimatePresence,
  motion,
  useScroll,
  useTransform,
  type PanInfo,
} from "motion/react";
import {
  formatRupees,
  MENU_CATEGORIES,
  type MenuCategory,
  type MenuResponse,
} from "@/lib/types";
import { Button, Card, FoodArt, Header, Stepper, useCart } from "@/components";
import { RollingRupees } from "@/components/RollingRupees";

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

const QUICK_SEAT_ROWS = ["A-", "D-", "G-", "J-"] as const;

export function MenuClient({ menu }: { menu: MenuResponse }) {
  const router = useRouter();
  const { screen, availableScreens, items, featuredCombo } = menu;
  const {
    items: cart,
    customerDetails,
    setCustomerDetails,
    increment,
    decrement,
    totalCount,
  } = useCart();

  const [activeTab, setActiveTab] = React.useState<
    "popular" | MenuCategory | "all"
  >("popular");
  const [editingDetails, setEditingDetails] = React.useState(false);
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const [comboSheetOpen, setComboSheetOpen] = React.useState(false);
  const [comboPopcorn, setComboPopcorn] = React.useState<"Salted" | "Caramel">(
    "Salted"
  );
  const [comboDrink, setComboDrink] = React.useState<"Cola" | "Masala Soda">(
    "Cola"
  );

  const { scrollY } = useScroll();
  const heroScale = useTransform(scrollY, [0, 140], [1, 0.96]);
  const heroOpacity = useTransform(scrollY, [0, 160], [1, 0.72]);

  const [nameInput, setNameInput] = React.useState(customerDetails.name);
  const [phoneInput, setPhoneInput] = React.useState(customerDetails.phone);
  const [seatInput, setSeatInput] = React.useState(customerDetails.seatNumber);
  const [detailsError, setDetailsError] = React.useState<string | null>(null);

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

  const filteredItems = React.useMemo(() => {
    if (activeTab === "all") return items;
    if (activeTab === "popular") {
      return items.filter((item) => item.inStock).slice(0, 4);
    }
    return items.filter((item) => item.category === activeTab);
  }, [items, activeTab]);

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

    if (cleanName.length < 2) {
      setDetailsError("Please enter your name.");
      return;
    }
    if (!/^[+]?[0-9\s-]{10,15}$/.test(cleanPhone)) {
      setDetailsError("Please enter a valid 10-digit phone number.");
      return;
    }
    if (cleanSeat.length < 1) {
      setDetailsError("Please enter your seat number (e.g. J-12).");
      return;
    }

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

  if (showDetailsGate) {
    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col bg-bg text-ink">
        <Header
          brandIcon
          title={screen.theatreName}
          subtitle={`Screen ${screen.screenNumber} · ${screen.movieName}`}
        />

        <main className="flex-1 px-5 pb-10 pt-4">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", bounce: 0, duration: 0.35 }}
            className="relative overflow-hidden rounded-[20px] border border-line bg-surface p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-gold">
                  Now showing · {screen.showTime}
                </p>
                <h2 className="mt-0.5 font-display text-2xl font-bold text-ink">
                  {screen.movieName}
                </h2>
              </div>
              <span className="shrink-0 rounded-full bg-surface-elevated px-3 py-1 text-xs font-semibold text-gold">
                {screen.intervalInMinutes}m to interval
              </span>
            </div>

            <div className="mt-4">
              <p className="mb-2 text-xs font-semibold text-muted">
                Confirm your screen
              </p>
              <div className="flex flex-wrap gap-2">
                {availableScreens.map((num) => (
                  <motion.button
                    key={num}
                    type="button"
                    whileTap={{ scale: 0.95 }}
                    onClick={() => {
                      if (num !== screen.screenNumber) {
                        router.push(`/t/${screen.theatreSlug}/s/${num}`);
                      }
                    }}
                    className={[
                      "min-h-[44px] rounded-[12px] px-4 text-sm font-bold cursor-pointer transition-colors",
                      num === screen.screenNumber
                        ? "bg-gold text-bg"
                        : "border border-line bg-surface-elevated text-ink",
                    ].join(" ")}
                  >
                    Screen {num}
                  </motion.button>
                ))}
              </div>
            </div>

            <div
              aria-hidden="true"
              className="my-5 border-t border-dashed border-line"
            />

            <form onSubmit={handleDetailsSubmit} className="space-y-4">
              <div>
                <h3 className="font-display text-xl font-bold">
                  Seat check-in
                </h3>
                <p className="text-xs text-muted">
                  Saved on this device so you only enter this once.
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

              <div>
                <label
                  htmlFor="cust-name"
                  className="block text-sm font-semibold text-ink"
                >
                  Your name
                </label>
                <input
                  id="cust-name"
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g. Rahul Sharma"
                  className="mt-1.5 h-[50px] w-full rounded-[12px] border border-line bg-bg px-4 text-base text-ink outline-none focus:border-gold"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="cust-phone"
                    className="block text-sm font-semibold text-ink"
                  >
                    Phone number
                  </label>
                  <input
                    id="cust-phone"
                    type="tel"
                    inputMode="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="mt-1.5 h-[50px] w-full rounded-[12px] border border-line bg-bg px-4 text-base text-ink outline-none focus:border-gold"
                  />
                </div>

                <div>
                  <label
                    htmlFor="cust-seat"
                    className="block text-sm font-semibold text-ink"
                  >
                    Seat number
                  </label>
                  <input
                    id="cust-seat"
                    type="text"
                    value={seatInput}
                    onChange={(e) => setSeatInput(e.target.value)}
                    placeholder="e.g. J-12"
                    className="mt-1.5 h-[50px] w-full rounded-[12px] border border-line bg-bg px-4 text-base uppercase text-ink outline-none focus:border-gold"
                  />
                  <div className="mt-2 flex gap-1.5">
                    {QUICK_SEAT_ROWS.map((row) => (
                      <button
                        key={row}
                        type="button"
                        onClick={() => setSeatInput(row)}
                        className="min-h-[44px] min-w-[44px] rounded-lg border border-line bg-surface-elevated px-3 text-xs font-semibold text-muted hover:border-gold/60 hover:text-ink cursor-pointer"
                      >
                        {row}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <Button type="submit" fullWidth>
                  Open Snack Menu ›
                </Button>
              </div>
            </form>
          </motion.div>
        </main>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col bg-bg text-ink">
      <Header
        brandIcon
        title={screen.theatreName}
        subtitle={`${screen.movieName} · ${screen.intervalInMinutes}m to interval`}
        rightSlot={
          <div className="flex items-center gap-2">
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => setEditingDetails(true)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs font-semibold text-gold cursor-pointer"
            >
              <span>Seat {customerDetails.seatNumber}</span>
              <span aria-hidden="true">✎</span>
            </motion.button>
            <Link
              href="/find"
              className="inline-flex min-h-[44px] items-center rounded-full border border-line bg-surface px-3 text-xs font-semibold text-muted hover:text-ink"
            >
              Orders
            </Link>
          </div>
        }
      />

      <motion.main
        animate={{
          scale: sheetOpen || comboSheetOpen ? 0.975 : 1,
          opacity: sheetOpen || comboSheetOpen ? 0.7 : 1,
        }}
        transition={{ type: "spring", bounce: 0, duration: 0.3 }}
        className="flex-1 pb-24 origin-top"
      >
        {featuredCombo && (
          <motion.section
            style={{ scale: heroScale, opacity: heroOpacity }}
            className="px-5 pt-4 origin-top"
          >
            <motion.button
              type="button"
              whileTap={{ scale: 0.985 }}
              transition={{ type: "spring", bounce: 0, duration: 0.2 }}
              onClick={() => setComboSheetOpen(true)}
              className="flex w-full items-center justify-between rounded-[20px] border border-line bg-surface-elevated px-5 py-4 text-left text-ink cursor-pointer transition-colors hover:border-gold/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
            >
              <div>
                <span className="inline-block rounded-full bg-gold/15 px-2.5 py-0.5 text-[11px] font-bold text-gold">
                  Best value
                </span>
                <h2 className="mt-1 font-display text-[24px] font-bold leading-tight tracking-wide uppercase text-ink">
                  {featuredCombo.name}
                </h2>
                <p className="mt-0.5 text-[13px] font-medium text-muted">
                  {featuredCombo.savingsPaise
                    ? `Save ${formatRupees(featuredCombo.savingsPaise)} · Customise & add`
                    : featuredCombo.description}
                </p>
              </div>
              <FoodArt icon="combo" className="h-16 w-16 shrink-0" />
            </motion.button>
          </motion.section>
        )}

        {/* Gliding pill category tabs */}
        <nav
          aria-label="Food categories"
          className="mt-4 flex gap-2 overflow-x-auto px-5 pb-1"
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
                onClick={() => setActiveTab(cat)}
                className={[
                  "relative shrink-0 rounded-full px-4 py-2 text-sm font-semibold cursor-pointer transition-colors",
                  active ? "text-bg" : "text-muted hover:text-ink",
                ].join(" ")}
              >
                {active && (
                  <motion.span
                    layoutId="menu-category-pill"
                    transition={{ type: "spring", bounce: 0.15, duration: 0.35 }}
                    className="absolute inset-0 rounded-full bg-gold"
                  />
                )}
                <span className="relative z-10">{label}</span>
              </button>
            );
          })}
        </nav>

        <section className="grid grid-cols-2 gap-3 px-5 pt-3.5 sm:grid-cols-4">
          {filteredItems.map((item) => {
            const qty = cart[item.id] ?? 0;
            return (
              <article
                key={item.id}
                className={[
                  "flex flex-col rounded-[18px] border border-line bg-surface p-2.5",
                  !item.inStock ? "opacity-55" : "",
                ].join(" ")}
              >
                <div className="food-stage relative h-28 w-full overflow-hidden rounded-[14px]">
                  <span
                    aria-label="Vegetarian"
                    className="absolute left-2 top-2 z-10 grid h-4 w-4 place-items-center rounded-[3px] border border-ok bg-bg/85"
                  >
                    <span className="h-2 w-2 rounded-full bg-ok" />
                  </span>
                  <FoodArt icon={item.icon} className="h-full w-full" />
                </div>

                <h3 className="mt-2.5 px-1 text-[15px] font-semibold text-ink">
                  {item.name}
                </h3>
                {item.description && (
                  <p className="mt-0.5 line-clamp-1 px-1 text-xs text-muted">
                    {item.description}
                  </p>
                )}

                <div className="mt-auto flex min-h-11 items-center justify-between gap-2 px-1 pt-2.5">
                  <span className="text-sm font-semibold text-ink">
                    {formatRupees(item.pricePaise)}
                  </span>

                  {!item.inStock ? (
                    <span className="text-xs font-semibold text-muted">
                      Sold out
                    </span>
                  ) : qty > 0 ? (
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
                      whileTap={{ scale: 0.88 }}
                      transition={{ type: "spring", bounce: 0, duration: 0.2 }}
                      onClick={() => increment(item.id)}
                      aria-label={`Add ${item.name}`}
                      className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gold text-2xl font-bold text-bg shadow-sm cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold"
                    >
                      +
                    </motion.button>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      </motion.main>

      {/* Spring-up sticky cart bar */}
      <AnimatePresence>
        {totalCount > 0 && (
          <motion.div
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", bounce: 0, duration: 0.3 }}
            className="glass-chrome fixed inset-x-0 bottom-0 z-30 mx-auto max-w-5xl border-t border-white/10 px-5 pb-[22px] pt-3"
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSheetOpen(true)}
                className="min-h-[52px] rounded-[14px] border border-line bg-surface-elevated px-4 text-xs font-semibold text-ink cursor-pointer"
              >
                Quick view
              </button>
              <Link
                href={cartHref}
                className="flex min-h-[52px] flex-1 items-center justify-between rounded-[14px] bg-gold px-5 font-bold text-bg shadow-[0_6px_20px_-6px_color-mix(in_srgb,var(--color-gold)_50%,transparent)] transition-transform duration-150 active:scale-[0.98]"
              >
                <span>
                  {totalCount} {totalCount === 1 ? "item" : "items"} ·{" "}
                  <RollingRupees paise={estimatedSubtotalPaise} />{" "}
                  <span className="text-xs font-semibold opacity-75">
                    + taxes
                  </span>
                </span>
                <span>View cart ›</span>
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
                      transition: { type: "spring", bounce: 0.04, duration: 0.32 },
                    }}
                    exit={{
                      y: "100%",
                      transition: { duration: 0.24, ease: "easeIn" },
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

                    <div className="mt-4 max-h-[45vh] space-y-2.5 overflow-y-auto">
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

      {/* Accessible Radix + Motion combo customisation sheet */}
      <Dialog.Root open={comboSheetOpen} onOpenChange={setComboSheetOpen}>
        <AnimatePresence>
          {comboSheetOpen && featuredCombo && (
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
                      transition: { type: "spring", bounce: 0.04, duration: 0.32 },
                    }}
                    exit={{
                      y: "100%",
                      transition: { duration: 0.24, ease: "easeIn" },
                    }}
                    className="glass-chrome pointer-events-auto w-full max-w-xl rounded-t-[24px] border-t border-white/15 px-5 pb-7 pt-4 shadow-2xl outline-none"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-xs font-bold text-gold">
                          Customise combo
                        </span>
                        <Dialog.Title className="font-display text-2xl font-bold">
                          {featuredCombo.name}
                        </Dialog.Title>
                      </div>
                      <Dialog.Close asChild>
                        <button
                          type="button"
                          aria-label="Close"
                          className="grid h-11 w-11 place-items-center rounded-full border border-line bg-surface text-ink cursor-pointer"
                        >
                          ×
                        </button>
                      </Dialog.Close>
                    </div>

                    <div className="mt-4 space-y-4">
                      <div>
                        <p className="mb-2 text-xs font-semibold text-muted">
                          1. Choose Popcorn flavour
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          {(["Salted", "Caramel"] as const).map((choice) => (
                            <button
                              key={choice}
                              type="button"
                              onClick={() => setComboPopcorn(choice)}
                              className={[
                                "min-h-[44px] rounded-[12px] border text-sm font-semibold cursor-pointer",
                                comboPopcorn === choice
                                  ? "border-gold bg-gold/15 text-gold"
                                  : "border-line bg-surface text-ink",
                              ].join(" ")}
                            >
                              {choice} Large
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <p className="mb-2 text-xs font-semibold text-muted">
                          2. Choose Drink (500 ml)
                        </p>
                        <div className="grid grid-cols-2 gap-2">
                          {(["Cola", "Masala Soda"] as const).map((choice) => (
                            <button
                              key={choice}
                              type="button"
                              onClick={() => setComboDrink(choice)}
                              className={[
                                "min-h-[44px] rounded-[12px] border text-sm font-semibold cursor-pointer",
                                comboDrink === choice
                                  ? "border-gold bg-gold/15 text-gold"
                                  : "border-line bg-surface text-ink",
                              ].join(" ")}
                            >
                              {choice}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="mt-6">
                      <Button
                        fullWidth
                        onClick={() => {
                          increment(featuredCombo.id);
                          setComboSheetOpen(false);
                        }}
                      >
                        Add {comboPopcorn} + {comboDrink} ·{" "}
                        {formatRupees(featuredCombo.pricePaise)}
                      </Button>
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
