import { Card, Header } from "@/components";
import { SupportPhoneText, TheatreNameText } from "@/components/CartContext";

export default function RefundPolicyPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col bg-bg text-ink">
      <Header title="Refund & Cancellation Policy" showBack backHref="/" />
      <main className="flex-1 px-5 pb-10 pt-6">
        <Card className="space-y-4 p-6 text-sm leading-relaxed text-muted">
          <p>
            1. <strong className="text-ink">Failed or timed-out payments:</strong>{" "}
            If money was debited from your UPI app without an order token being
            issued, it is automatically refunded to your source account within
            3–5 working days.
          </p>
          <p>
            2. <strong className="text-ink">Out-of-stock items:</strong> Stock
            is checked and reserved at checkout before payment. If an item sells
            out just before you pay, you can remove it from your cart without
            being charged.
          </p>
          <p>
            3. <strong className="text-ink">Uncollected orders:</strong> Orders
            not picked up after the interval may be handed over late at the
            counter or submitted by kitchen staff for manager refund approval at{" "}
            <strong className="text-ink">
              <TheatreNameText />
            </strong>
            . Approved refunds return to your UPI account in 3–5 working days.
          </p>
          <p>
            4. <strong className="text-ink">Need help?</strong> Contact the
            theatre snack counter support desk at{" "}
            <strong className="text-ink">
              <SupportPhoneText />
            </strong>
            .
          </p>
        </Card>
      </main>
    </div>
  );
}
