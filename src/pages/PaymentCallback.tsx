import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api/client";

type Stage = "verifying" | "success" | "failed" | "error";

export default function PaymentCallback() {
  const [searchParams] = useSearchParams();
  const nav = useNavigate();
  const [stage, setStage] = useState<Stage>("verifying");
  const [message, setMessage] = useState("");

  useEffect(() => {
    // Moyasar appends: ?id=pay_xxx&status=paid&message=...&bookingId=xxx
    const moyasarPaymentId = searchParams.get("id");
    const status = searchParams.get("status");
    const moyasarMessage = searchParams.get("message");
    const bookingId = searchParams.get("bookingId");

    if (!moyasarPaymentId || !bookingId) {
      setStage("error");
      setMessage("Invalid payment callback — missing payment info.");
      return;
    }

    // Moyasar signals failure via ?status=failed
    if (status === "failed") {
      setStage("failed");
      setMessage(moyasarMessage ?? "Payment was declined. Please try again.");
      return;
    }

    // For any other status (paid / initiated) — let the backend verify
    api
      .post<{ status: string }>(
        `/bookings/${bookingId}/payment/mobile-confirm`,
        {
          moyasar_payment_id: moyasarPaymentId,
        },
      )
      .then((res) => {
        if (res.status === "success") {
          setStage("success");
          setTimeout(() => nav("/bookings", { replace: true }), 1800);
        } else {
          setStage("failed");
          setMessage(
            "Payment is still pending. You will be notified once confirmed.",
          );
        }
      })
      .catch((e) => {
        setStage("error");
        setMessage(e.message ?? "Verification failed. Contact support.");
      });
  }, []);

  return (
    <div
      className="screen"
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        minHeight: "80vh",
        gap: 16,
        padding: 24,
      }}
    >
      {stage === "verifying" && (
        <>
          <div style={{ fontSize: 40 }}>⏳</div>
          <h2 style={{ margin: 0 }}>Verifying payment…</h2>
          <p style={{ color: "#888", textAlign: "center" }}>
            Please wait while we confirm your payment.
          </p>
        </>
      )}

      {stage === "success" && (
        <>
          <div style={{ fontSize: 48 }}>✅</div>
          <h2 style={{ margin: 0, color: "#22c55e" }}>Payment Successful</h2>
          <p style={{ color: "#888", textAlign: "center" }}>
            Your booking is confirmed. Redirecting…
          </p>
        </>
      )}

      {(stage === "failed" || stage === "error") && (
        <>
          <div style={{ fontSize: 48 }}>{stage === "failed" ? "❌" : "⚠️"}</div>
          <h2 style={{ margin: 0, color: "#ef4444" }}>
            {stage === "failed" ? "Payment Failed" : "Something went wrong"}
          </h2>
          <p style={{ color: "#888", textAlign: "center" }}>{message}</p>
          <button
            className="btn-primary"
            style={{ marginTop: 8 }}
            onClick={() => nav("/bookings", { replace: true })}
          >
            Go to My Bookings
          </button>
        </>
      )}
    </div>
  );
}
