import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";

interface PaymentIntent {
  booking_id: string;
  booking_number: string;
  amount: number; // smallest unit (fils)
  amount_display: number; // human readable
  currency: string;
  publishable_key: string;
  callback_url: string; // backend callback (used only as Moyasar metadata)
  description: string;
  metadata: Record<string, string>;
}

interface CardForm {
  name: string;
  number: string;
  month: string;
  year: string;
  cvc: string;
}

export default function PaymentPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const nav = useNavigate();

  const [intent, setIntent] = useState<PaymentIntent | null>(null);
  const [card, setCard] = useState<CardForm>({
    name: "",
    number: "",
    month: "",
    year: "",
    cvc: "",
  });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!bookingId) return;
    api
      .get<PaymentIntent>(`/bookings/${bookingId}/payment-intent`)
      .then(setIntent)
      .catch((e) => setErr(e.message ?? "Failed to load payment details"));
  }, [bookingId]);

  function patch(field: keyof CardForm) {
    return (e: React.ChangeEvent<HTMLInputElement>) =>
      setCard((prev) => ({ ...prev, [field]: e.target.value }));
  }

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    if (!intent) return;
    setErr("");
    setLoading(true);

    try {
      // Card data goes directly to Moyasar using publishable key — never hits our backend
      const credentials = btoa(`${intent.publishable_key}:`);

      const res = await fetch("https://api.moyasar.com/v1/payments", {
        method: "POST",
        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: intent.amount,
          currency: intent.currency,
          description: intent.description,
          // After 3DS, Moyasar redirects here — React callback handles it
          callback_url: `${window.location.origin}/payment/callback?bookingId=${bookingId}`,
          metadata: intent.metadata,
          source: {
            type: "creditcard",
            name: card.name,
            number: card.number.replace(/\s/g, ""),
            month: card.month,
            year: card.year,
            cvc: card.cvc,
          },
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        // Build readable error from Moyasar field-level errors
        const fieldErrors = data?.errors
          ? Object.entries(data.errors as Record<string, string[]>)
              .map(([f, msgs]) => `${f}: ${msgs.join(", ")}`)
              .join(" | ")
          : null;
        throw new Error(fieldErrors ?? data?.message ?? "Payment failed");
      }

      if (data.status === "failed") {
        throw new Error(data.message ?? "Payment was declined");
      }

      if (data.status === "initiated") {
        // 3DS required — redirect to Moyasar's authentication page
        const transactionUrl = data.source?.transaction_url;
        if (!transactionUrl)
          throw new Error("3DS required but no redirect URL returned");
        window.location.href = transactionUrl;
        return;
      }

      // status === 'paid' — no 3DS needed, confirm directly
      await api.post(`/bookings/${bookingId}/payment/mobile-confirm`, {
        moyasar_payment_id: data.id,
      });
      nav("/bookings", { replace: true });
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Payment failed");
    } finally {
      setLoading(false);
    }
  }

  if (err && !intent) {
    return (
      <div className="screen">
        <div className="nav-header">
          <button className="back-btn" onClick={() => nav(-1)}>
            ←
          </button>
          <h2 className="nav-title">Payment</h2>
        </div>
        <p className="error-msg" style={{ margin: "32px 20px" }}>
          {err}
        </p>
      </div>
    );
  }

  if (!intent) {
    return (
      <div className="screen">
        <div className="nav-header">
          <button className="back-btn" onClick={() => nav(-1)}>
            ←
          </button>
          <h2 className="nav-title">Payment</h2>
        </div>
        <p style={{ textAlign: "center", marginTop: 40, color: "#888" }}>
          Loading…
        </p>
      </div>
    );
  }

  const decimals = intent.currency === "KWD" ? 3 : 2;

  return (
    <div className="screen">
      <div className="nav-header">
        <button className="back-btn" onClick={() => nav(-1)}>
          ←
        </button>
        <h2 className="nav-title">Card Payment</h2>
      </div>

      <div className="section" style={{ marginTop: 16 }}>
        {/* ── Order summary ── */}
        <div className="receipt-card" style={{ marginBottom: 20 }}>
          <div className="receipt-row">
            <span className="receipt-label-muted">Booking</span>
            <span>{intent.booking_number}</span>
          </div>
          <div className="receipt-row">
            <span className="receipt-label-muted">Amount</span>
            <span style={{ fontWeight: 600 }}>
              {intent.currency}{" "}
              {Number(intent.amount_display).toFixed(decimals)}
            </span>
          </div>
        </div>

        {/* ── Card form — data goes directly to Moyasar API, not our backend ── */}
        <form onSubmit={handlePay}>
          <p style={{ fontSize: 12, color: "#888", marginBottom: 12 }}>
            🔒 Your card details are sent directly to Moyasar's secure servers.
          </p>

          <input
            className="field-input"
            placeholder="Cardholder name"
            required
            value={card.name}
            onChange={patch("name")}
          />
          <input
            className="field-input"
            placeholder="Card number"
            required
            maxLength={19}
            inputMode="numeric"
            value={card.number}
            onChange={(e) =>
              setCard((p) => ({
                ...p,
                number: e.target.value
                  .replace(/[^\d]/g, "")
                  .replace(/(.{4})/g, "$1 ")
                  .trim(),
              }))
            }
          />
          <div className="card-row">
            <input
              className="field-input card-half"
              placeholder="MM"
              required
              maxLength={2}
              inputMode="numeric"
              value={card.month}
              onChange={patch("month")}
            />
            <input
              className="field-input card-half"
              placeholder="YYYY"
              required
              maxLength={4}
              inputMode="numeric"
              value={card.year}
              onChange={patch("year")}
            />
            <input
              className="field-input card-half"
              placeholder="CVC"
              required
              maxLength={4}
              inputMode="numeric"
              type="password"
              value={card.cvc}
              onChange={patch("cvc")}
            />
          </div>

          {err && <p className="error-msg">{err}</p>}

          <button
            type="submit"
            className="btn-primary"
            style={{ width: "100%", marginTop: 16 }}
            disabled={loading}
          >
            {loading
              ? "Processing…"
              : `Pay ${intent.currency} ${Number(intent.amount_display).toFixed(decimals)}`}
          </button>
        </form>
      </div>
    </div>
  );
}
