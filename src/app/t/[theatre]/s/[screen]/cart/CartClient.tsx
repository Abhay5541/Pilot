"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  formatRupees,
  getErrorRoute,
  type DataResult,
  type MenuResponse,
  type Order,
  type PickupTiming,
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

export function CartClient({ menu }: { menu: MenuResponse }) {
  const router = useRouter();
  const { screen, items: menuItems } = menu;
  const {
    items: cart,
    idempotencyKey,
    customerDetails,
    setCustomerDetails,
    increment,
    decrement,
    removeItem,
    setQty,
  } = useCart();

  const [pickupTiming, setPickupTiming] =
    React.useState<PickupTiming>("before_interval");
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

  const undoTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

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
  const previewTaxPaise = Math.round(previewSubtotalPaise * 0.05);
  const previewTotalPaise = previewSubtotalPaise + previewTaxPaise;

  const menuHref = `/t/${screen.theatreSlug}/s/${screen.screenNumber}`;

  const handleDecrement = (itemId: string, itemName: string) => {
    const currentQty = cart[itemId] ?? 0;
    if (currentQty === 1) {
      setUndoItem({ id: itemId, name: itemName, qty: 1 });
      if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
      undoTimerRef.current = setTimeout(() => setUndoItem(null), 5000);
    }
    decrement(itemId);
  };

  const handleUndo = () => {
    if (!undoItem) return;
    setQty(undoItem.id, undoItem.qty);
    setUndoItem(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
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
          customerName,
          seatNumber,
          phone,
          pickupTiming,
          items: selectedItems.map((item) => ({
            itemId: item.id,
            quantity: cart[item.id],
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
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col bg-bg text-ink">
      <Header
        title="Your cart"
        subtitle={`Screen ${screen.screenNumber} · Seat ${seatNumber || "—"}`}
        showBack
        backHref={menuHref}
      />

      <main className="flex-1 px-5 pb-28 pt-4">
        <div className="mb-4 flex items-center gap-2 text-xs font-semibold">
          <span className="shrink-0 text-ok">Menu ✓</span>
          <span aria-hidden="true" className="h-px flex-1 bg-ok/50" />
          <span className="shrink-0 rounded-full bg-gold/15 px-2.5 py-0.5 text-gold">
            Cart
          </span>
          <span aria-hidden="true" className="h-px flex-1 bg-line" />
          <span className="shrink-0 text-muted">Pay</span>
        </div>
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
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ type: "spring", bounce: 0, duration: 0.25 }}
              className="mb-3 flex items-center justify-between rounded-[14px] border border-line bg-surface-elevated px-4 py-2.5 text-sm"
            >
              <span>Removed {undoItem.name}</span>
              <button
                type="button"
                onClick={handleUndo}
                className="min-h-[36px] px-2 font-bold text-gold cursor-pointer"
              >
                Undo
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {selectedItems.length === 0 ? (
          <Card className="py-12 text-center">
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
                          <FoodArt icon={item.icon} className="h-14 w-14" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <h2 className="truncate font-semibold text-ink">
                            {item.name}
                          </h2>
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
                              setSoldOutIds((prev) =>
                                prev.filter((id) => id !== item.id)
                              );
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

            <div className="mt-5">
              <p className="mb-2 text-sm font-semibold text-ink">Pickup</p>
              <div className="grid grid-cols-2 gap-2 rounded-[14px] border border-line bg-surface p-1">
                {(
                  [
                    { key: "before_interval", label: "Before interval" },
                    { key: "during_interval", label: "During interval" },
                  ] as const
                ).map((opt) => {
                  const active = pickupTiming === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setPickupTiming(opt.key)}
                      className={[
                        "relative min-h-[44px] rounded-[11px] px-3 py-2 text-sm font-semibold cursor-pointer transition-colors",
                        active ? "text-bg" : "text-muted hover:text-ink",
                      ].join(" ")}
                    >
                      {active && (
                        <motion.span
                          layoutId="pickup-pill"
                          transition={{
                            type: "spring",
                            bounce: 0.15,
                            duration: 0.32,
                          }}
                          className="absolute inset-0 rounded-[11px] bg-gold"
                        />
                      )}
                      <span className="relative z-10">{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="customer-name"
                  className="block text-sm font-semibold text-ink"
                >
                  Name
                </label>
                <input
                  id="customer-name"
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Rahul Sharma"
                  className="mt-1.5 h-[50px] w-full rounded-[12px] border border-line bg-surface px-3.5 text-base text-ink outline-none focus:border-gold"
                />
              </div>

              <div>
                <label
                  htmlFor="customer-seat"
                  className="block text-sm font-semibold text-ink"
                >
                  Seat number
                </label>
                <input
                  id="customer-seat"
                  type="text"
                  value={seatNumber}
                  onChange={(e) => setSeatNumber(e.target.value)}
                  placeholder="J-12"
                  className="mt-1.5 h-[50px] w-full rounded-[12px] border border-line bg-surface px-3.5 text-base uppercase text-ink outline-none focus:border-gold"
                />
              </div>
            </div>

            <div className="mt-3">
              <label
                htmlFor="customer-phone"
                className="block text-sm font-semibold text-ink"
              >
                Phone number for your e-bill
              </label>
              <input
                id="customer-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="mt-1.5 h-[50px] w-full rounded-[12px] border border-line bg-surface px-3.5 text-base text-ink outline-none focus:border-gold"
              />
            </div>

            <Card className="mt-4">
              <div className="flex justify-between py-1 text-[15px] text-muted">
                <span>Subtotal</span>
                <span>{formatRupees(previewSubtotalPaise)}</span>
              </div>
              <div className="flex justify-between py-1 text-[15px] text-muted">
                <span>Taxes (5%)</span>
                <span>{formatRupees(previewTaxPaise)}</span>
              </div>
              <div className="mt-2 flex justify-between border-t border-dashed border-line pt-3 text-[17px] font-bold text-ink">
                <span>Total</span>
                <RollingRupees paise={previewTotalPaise} />
              </div>
            </Card>
          </>
        )}
      </main>

      {selectedItems.length > 0 && (
        <div className="glass-chrome fixed inset-x-0 bottom-0 z-30 mx-auto max-w-5xl border-t border-white/10 px-5 pb-[22px] pt-3.5">
          <Button
            fullWidth
            disabled={submitting || soldOutIds.length > 0}
            onClick={handleCheckout}
          >
            {submitting
              ? "Creating order..."
              : `Pay ${formatRupees(previewTotalPaise)} with UPI`}
          </Button>
        </div>
      )}
    </div>
  );
}
