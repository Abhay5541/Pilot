import { Card, Header } from "@/components";
import { THEATRE_CONFIG } from "@/lib/data";

export default function RefundPolicyPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col bg-bg text-ink">
      <Header title="Refund & Cancellation Policy" showBack backHref="/" />
      <main className="flex-1 px-5 pb-10">
        <Card className="space-y-4 text-sm leading-relaxed text-muted">
          <p>
            1. <strong className="text-ink">Failed or pending payments:</strong>{" "}
            If money was debited from your UPI app without an order token being
            issued, it is automatically refunded to your source account within
            3–5 working days.
          </p>
          <p>
            2. <strong className="text-ink">Item unavailable after payment:</strong>{" "}
            If an item sells out before packing, counter staff at{" "}
            <strong className="text-ink">{THEATRE_CONFIG.name}</strong> will
            offer a replacement or trigger a full refund.
          </p>
          <p>
            3. <strong className="text-ink">Uncollected orders:</strong> Orders
            not collected by the end of the show may be refunded at the counter
            subject to theatre policy.
          </p>
        </Card>
      </main>
    </div>
  );
}
