import { Card, Header } from "@/components";
import { THEATRE_CONFIG } from "@/lib/data";

export default function TermsPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col bg-bg text-ink">
      <Header title="Terms & Conditions" showBack backHref="/" />
      <main className="flex-1 px-5 pb-10">
        <Card className="space-y-4 text-sm leading-relaxed text-muted">
          <p>
            By placing a snack order with{" "}
            <strong className="text-ink">{THEATRE_CONFIG.name}</strong>, you
            agree to the following terms:
          </p>
          <p>
            1. <strong className="text-ink">Order acceptance:</strong> Orders are
            confirmed only after UPI payment is verified and a pickup token is
            issued on your e-bill.
          </p>
          <p>
            2. <strong className="text-ink">Pickup window:</strong> Pre-packed
            orders must be collected at the QR pickup counter during the
            selected window (before or during the interval).
          </p>
          <p>
            3. <strong className="text-ink">Pricing &amp; Taxes:</strong> All
            prices are in Indian Rupees (INR) and subject to applicable GST
            (5%).
          </p>
        </Card>
      </main>
    </div>
  );
}
