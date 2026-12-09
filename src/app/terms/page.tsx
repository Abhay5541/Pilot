import { Card, Header } from "@/components";
import { TheatreNameText } from "@/components/CartContext";

export default function TermsPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col bg-bg text-ink">
      <Header title="Terms & Conditions" showBack backHref="/" />
      <main className="flex-1 px-5 pb-10 pt-6">
        <Card className="space-y-4 p-6 text-sm leading-relaxed text-muted">
          <p>
            By placing a snack order with{" "}
            <strong className="text-ink">
              <TheatreNameText />
            </strong>
            , you agree to the following terms:
          </p>
          <p>
            1. <strong className="text-ink">Order acceptance:</strong> Orders are
            confirmed only after UPI payment is verified within the 5-minute
            payment window and a pickup token is issued on your e-bill.
          </p>
          <p>
            2. <strong className="text-ink">Interval pickup:</strong> Pre-packed
            orders are prepared for collection at the pickup counter during the
            interval once your token status turns ready.
          </p>
          <p>
            3. <strong className="text-ink">Pricing, Taxes &amp; Fees:</strong>{" "}
            All prices are in Indian Rupees (INR). Applicable GST and any
            platform fee are calculated and shown clearly before payment.
          </p>
        </Card>
      </main>
    </div>
  );
}
