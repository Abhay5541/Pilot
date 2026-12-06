import { Card, Header } from "@/components";
import { THEATRE_CONFIG } from "@/lib/data";

export default function PrivacyPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col bg-bg text-ink">
      <Header title="Privacy Policy" showBack backHref="/" />
      <main className="flex-1 px-5 pb-10">
        <Card className="space-y-4 text-sm leading-relaxed text-muted">
          <p>
            <strong className="text-ink">{THEATRE_CONFIG.name}</strong> collects
            only the minimum details required to fulfill your snack order.
          </p>
          <p>
            1. <strong className="text-ink">Phone number:</strong> Used solely to
            let you look up your e-bill and order status if you close the page.
          </p>
          <p>
            2. <strong className="text-ink">Payment details:</strong> UPI
            payments are processed directly by our PCI-DSS compliant payment
            partner. We never store your UPI PIN or bank credentials.
          </p>
          <p>
            3. <strong className="text-ink">Local storage:</strong> Your current
            cart is saved locally on your device so refreshing does not clear it.
          </p>
        </Card>
      </main>
    </div>
  );
}
