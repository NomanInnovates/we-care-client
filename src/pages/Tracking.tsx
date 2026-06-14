import { useEffect, useState } from "react";
import { useNavigate, useParams, useLocation } from "react-router-dom";
import { api } from "../api/client";
import { useApp } from "../context/AppContext";

const STATUS_STEPS = [
  {
    key: "pending",
    label: "Ready",
    desc: "Your booking is confirmed and ready.",
  },
  { key: "accepted", label: "Ready", desc: "Provider accepted your booking." },
  {
    key: "assigned",
    label: "On the Way",
    desc: "A professional has been assigned.",
  },
  {
    key: "in_progress",
    label: "Reached",
    desc: "The professional has arrived.",
  },
  { key: "completed", label: "Done", desc: "Service completed successfully." },
];

// Statuses where the client is allowed to cancel
const CANCELLABLE_STATUSES = ["pending", "accepted"];

function stepIndex(status: string) {
  const idx = STATUS_STEPS.findIndex((s) => s.key === status);
  return idx >= 0 ? idx : 0;
}

function estimatedArrival(scheduledAt?: string) {
  if (!scheduledAt) return "—";
  const d = new Date(scheduledAt);
  const h = d.getHours(),
    m = d.getMinutes();
  const fmt = (hh: number, mm: number) => {
    const ap = hh < 12 ? "AM" : "PM";
    return `${hh % 12 || 12}:${String(mm).padStart(2, "0")} ${ap}`;
  };
  return `${fmt(h, m)} - ${fmt(h, m + 20)}`;
}

export default function Tracking() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const location = useLocation();
  const { state, dispatch } = useApp();
  const nav = useNavigate();
  const { draft } = state;

  const [booking, setBooking] = useState<any>(null);
  // Show success modal only when navigating here right after booking (Checkout sets justBooked: true)
  const [showSuccess, setShowSuccess] = useState(
    (location.state as any)?.justBooked ?? false,
  );

  // Cancel flow state
  const [showCancelSheet, setShowCancelSheet] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [cancelDone, setCancelDone] = useState(false);
  const [cancelRefundNote, setCancelRefundNote] = useState("");

  useEffect(() => {
    if (!bookingId) return;
    // API: GET /bookings/:id — booking details + status (polled every 10 s)
    const load = () =>
      api
        .get<any>(`/bookings/${bookingId}`)
        .then((res) => setBooking(res.data ?? res))
        .catch(console.error);

    load();
    const interval = setInterval(load, 10000);
    return () => clearInterval(interval);
  }, [bookingId]);

  async function handleCancel() {
    if (!bookingId) return;
    setCancelling(true);
    setCancelError("");
    try {
      // API: PATCH /bookings/:id/client-cancel — cancel booking, may trigger refund
      const res = await api.patch<any>(`/bookings/${bookingId}/client-cancel`, {
        reason: cancelReason.trim() || undefined,
      });
      const b = res?.data ?? res;
      setBooking(b);
      setShowCancelSheet(false);
      setCancelDone(true);

      // Show refund note if booking was paid by card
      if (b?.payment_status === "refunded") {
        setCancelRefundNote(
          "A refund has been initiated to your card (3–5 business days).",
        );
      } else if (b?.payment_method === "cash") {
        setCancelRefundNote("");
      }
    } catch (e: any) {
      setCancelError(
        e?.message ?? "Could not cancel booking. Please try again.",
      );
    } finally {
      setCancelling(false);
    }
  }

  const status = booking?.status ?? "pending";
  const step = stepIndex(status);
  const arrival = estimatedArrival(booking?.scheduled_at);
  const canCancel = CANCELLABLE_STATUSES.includes(status);

  return (
    <div className="screen">
      {/* Success overlay — shown right after booking */}
      {showSuccess && !cancelDone && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div className="success-icon">✓</div>
            <h3 className="modal-title">Booking Successful</h3>
            <p className="modal-sub">You have Successfully Booked Now</p>
            <div className="modal-btns">
              <button
                className="btn-outline"
                onClick={() => setShowSuccess(false)}
              >
                Track
              </button>
              <button
                className="btn-primary"
                onClick={() => {
                  dispatch({ type: "RESET_DRAFT" });
                  nav("/");
                }}
              >
                Back to home
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancellation success overlay */}
      {cancelDone && (
        <div className="modal-overlay">
          <div className="modal-card">
            <div
              className="success-icon"
              style={{ background: "#fee2e2", color: "#ef4444" }}
            >
              ✕
            </div>
            <h3 className="modal-title">Booking Cancelled</h3>
            <p className="modal-sub">
              Your booking #{booking?.booking_number} has been cancelled.
              {cancelRefundNote ? ` ${cancelRefundNote}` : ""}
            </p>
            <div className="modal-btns">
              <button
                className="btn-primary"
                onClick={() => {
                  dispatch({ type: "RESET_DRAFT" });
                  nav("/bookings");
                }}
              >
                My Bookings
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="nav-header">
        <button className="back-btn" onClick={() => nav(-1 as any)}>
          ←
        </button>
        <h2 className="nav-title">Your Booking</h2>
        <button className="link-btn help-btn">💬 Help</button>
      </div>

      {/* Arrival */}
      <div className="tracking-card">
        <p className="arrival-label">Estimate arrival</p>
        <h2 className="arrival-time">{arrival}</h2>
        <span
          className={`arrival-badge ${status === "cancelled" ? "arrival-badge--red" : "arrival-badge--green"}`}
        >
          {status === "cancelled" ? "Cancelled" : "On Time"}
        </span>
      </div>

      {/* Progress bar */}
      <div className="progress-row">
        {["client", "provider", "pin"].map((icon, i) => (
          <div key={i} className="progress-node">
            <div
              className={`progress-avatar ${i <= step ? "progress-avatar--active" : ""}`}
            >
              {icon === "pin" ? "📍" : "👤"}
            </div>
            {i < 2 && (
              <div
                className={`progress-line ${i < step ? "progress-line--active" : ""}`}
              />
            )}
          </div>
        ))}
      </div>

      <div className="tracking-status-label">
        <strong>
          {status === "cancelled"
            ? "Cancelled"
            : (STATUS_STEPS[step]?.label ?? "Pending")}
        </strong>
        <p>
          {status === "cancelled"
            ? "This booking has been cancelled."
            : STATUS_STEPS[step]?.desc}
        </p>
      </div>

      {/* Steps */}
      <div className="steps-card">
        {STATUS_STEPS.slice(0, 3).map((s, i) => (
          <div
            key={s.key}
            className={`step-item ${i <= step ? "step-item--active" : ""}`}
          >
            <div
              className={`step-dot ${i <= step ? "step-dot--active" : ""}`}
            />
            {i < 2 && (
              <div
                className={`step-connector ${i < step ? "step-connector--active" : ""}`}
              />
            )}
            <div className="step-content">
              <strong className="step-label">{s.label}</strong>
              <p className="step-desc">{s.desc}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Payment status */}
      <div className="section">
        <div className="payment-badge-row">
          <span className="payment-badge-label">Payment</span>
          <span
            className={`payment-badge ${booking?.payment_status === "paid" ? "payment-badge--paid" : booking?.payment_status === "refunded" ? "payment-badge--refunded" : "payment-badge--unpaid"}`}
          >
            {booking?.payment_status === "paid"
              ? "✓ Paid"
              : booking?.payment_status === "refunded"
                ? "↩ Refunded"
                : booking?.payment_method === "cash"
                  ? "💵 Cash on service"
                  : "⏳ Pending"}
          </span>
        </div>
        <div className="booking-detail-row">
          <span>Booking #</span>
          <span className="booking-num">{booking?.booking_number ?? "—"}</span>
        </div>
      </div>

      {/* Cancel button — only for pending/accepted bookings */}
      {canCancel && (
        <div style={{ padding: "0 20px 16px" }}>
          <button
            className="btn-cancel"
            onClick={() => {
              setShowCancelSheet(true);
              setCancelError("");
            }}
          >
            Cancel Booking
          </button>
        </div>
      )}

      <div className="bottom-bar">
        <button
          className="btn-primary"
          onClick={() => {
            dispatch({ type: "RESET_DRAFT" });
            nav("/");
          }}
        >
          Go to Homepage
        </button>
      </div>

      {/* Cancel bottom sheet */}
      {showCancelSheet && (
        <div
          className="modal-overlay"
          onClick={() => !cancelling && setShowCancelSheet(false)}
        >
          <div className="bottom-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <h3 className="sheet-title">Cancel Booking</h3>
            <p className="sheet-sub">
              Are you sure you want to cancel booking #{booking?.booking_number}
              ?
              {booking?.payment_status === "paid" &&
                booking?.payment_method === "card" && (
                  <span
                    style={{
                      display: "block",
                      marginTop: 6,
                      color: "#0d9488",
                      fontSize: 13,
                    }}
                  >
                    A full refund will be initiated to your card.
                  </span>
                )}
            </p>

            <div className="form-group" style={{ marginTop: 16 }}>
              <label className="form-label">Reason (optional)</label>
              <textarea
                className="form-input"
                style={{ minHeight: 80, resize: "none" }}
                placeholder="Tell us why you're cancelling…"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                disabled={cancelling}
              />
            </div>

            {cancelError && (
              <p style={{ color: "#ef4444", fontSize: 13, margin: "8px 0 0" }}>
                {cancelError}
              </p>
            )}

            <div className="modal-btns" style={{ marginTop: 20 }}>
              <button
                className="btn-outline"
                onClick={() => setShowCancelSheet(false)}
                disabled={cancelling}
              >
                Keep Booking
              </button>
              <button
                className="btn-cancel"
                onClick={handleCancel}
                disabled={cancelling}
                style={{ opacity: cancelling ? 0.6 : 1 }}
              >
                {cancelling ? "Cancelling…" : "Yes, Cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
