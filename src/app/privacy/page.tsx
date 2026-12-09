import { Card, Header } from "@/components";
import { TheatreNameText } from "@/components/CartContext";

export default function PrivacyPage() {
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col bg-bg text-ink">
      <Header title="Privacy Policy" showBack backHref="/" />
      <main className="flex-1 px-5 pb-10 pt-6">
        <Card className="space-y-4 p-6 text-sm leading-relaxed text-muted">
          <p>
            <strong className="text-ink">
              <TheatreNameText />
            </strong>{" "}
            collects only the minimum details required to prepare and hand over
            your snack order.
          </p>
          <p>
            1. <strong className="text-ink">Name, seat &amp; phone:</strong>{" "}
            Your name and seat number identify your order for the active show,
            and your phone number lets you look up your e-bill and order status
            on the Find Order page if you close the tab.
          </p>
          <p>
            2. <strong className="text-ink">Payment details:</strong> UPI
            payments are processed directly by our PCI-DSS compliant payment
            partner. We never store your UPI PIN or bank credentials.
          </p>
          <p>
            3. <strong className="text-ink">Show-scoped local storage:</strong>{" "}
            Your cart and seat check-in details are stored locally on your
            device only for the active show and clear automatically once the
            show ends.
          </p>
        </Card>
      </main>
    </div>
  );
}
