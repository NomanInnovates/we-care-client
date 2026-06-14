import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, unwrapList } from "../api/client";

interface Booking {
  _id: string;
  booking_number: string;
  status: string;
  payment_status: string;
  payment_method: string;
  total_amount: number;
  scheduled_at: string;
  service_offering_id?: { title_en?: string };
  provider_id?: { business_name?: string };
}

const STATUS_COLOR: Record<string, string> = {
  pending: "#f59e0b",
  accepted: "#3b82f6",
  assigned: "#8b5cf6",
  in_progress: "#06b6d4",
  completed: "#10b981",
  cancelled: "#ef4444",
};

const PAYMENT_BADGE: Record<string, { label: string; cls: string }> = {
  paid: { label: "✓ Paid", cls: "payment-badge--paid" },
  refunded: { label: "↩ Refunded", cls: "payment-badge--refunded" },
  unpaid: { label: "⏳ Unpaid", cls: "payment-badge--unpaid" },
};

export default function MyBookings() {
  const nav = useNavigate();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // API: GET /bookings/me — all bookings for the logged-in user
    api
      .get<unknown>("/bookings/me?limit=50")
      .then((data) => setBookings(unwrapList<Booking>(data)))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  function openBooking(b: Booking) {
    // bookingId is in the URL — Tracking page fetches everything it needs from /bookings/:id
    nav(`/bookings/${b._id}`);
  }

  const active = bookings.filter(
    (b) => !["completed", "cancelled"].includes(b.status),
  );
  const past = bookings.filter((b) =>
    ["completed", "cancelled"].includes(b.status),
  );

  function BookingCard({ b }: { b: Booking }) {
    const color = STATUS_COLOR[b.status] ?? "#6b7280";
    const pmBadge = PAYMENT_BADGE[b.payment_status] ?? PAYMENT_BADGE.unpaid;
    return (
      <button
        key={b._id}
        className="booking-item"
        onClick={() => openBooking(b)}
      >
        <div className="booking-item-top">
          <span className="booking-number">#{b.booking_number}</span>
          <span
            className="booking-status-badge"
            style={{ background: color + "20", color }}
          >
            {b.status.replace(/_/g, " ")}
          </span>
        </div>
        <p className="booking-service">
          {(b.service_offering_id as any)?.title_en ?? "Service"}
        </p>
        <p className="booking-provider">
          {(b.provider_id as any)?.business_name ?? "—"}
        </p>
        <div className="booking-item-bottom">
          <span className="booking-date">
            📅{" "}
            {new Date(b.scheduled_at).toLocaleDateString("en-KW", {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}
          </span>
          <span className="booking-amount">
            KWD {Number(b.total_amount).toFixed(3)}
          </span>
        </div>
        <div className="booking-payment-row">
          <span className={`payment-badge ${pmBadge.cls}`}>
            {pmBadge.label}
          </span>
          {["pending", "accepted"].includes(b.status) && (
            <span style={{ fontSize: 11, color: "#f59e0b", fontWeight: 600 }}>
              Tap to manage →
            </span>
          )}
        </div>
      </button>
    );
  }

  return (
    <div className="screen">
      <div className="nav-header">
        <h2 className="nav-title">My Bookings</h2>
      </div>

      {loading && <p className="loading-text">Loading…</p>}

      {!loading && bookings.length === 0 && (
        <div className="empty-state">
          <p className="empty-icon">📋</p>
          <p className="empty-text">No bookings yet.</p>
          <button
            className="btn-primary"
            style={{ margin: "0 20px" }}
            onClick={() => nav("/")}
          >
            Browse Services
          </button>
        </div>
      )}

      {/* Active bookings */}
      {active.length > 0 && (
        <>
          <p
            style={{
              padding: "12px 20px 4px",
              fontSize: 12,
              fontWeight: 700,
              color: "#6b7280",
              textTransform: "uppercase",
              letterSpacing: 1,
            }}
          >
            Active
          </p>
          <div className="bookings-list">
            {active.map((b) => (
              <BookingCard key={b._id} b={b} />
            ))}
          </div>
        </>
      )}

      {/* Past bookings */}
      {past.length > 0 && (
        <>
          <p
            style={{
              padding: "16px 20px 4px",
              fontSize: 12,
              fontWeight: 700,
              color: "#6b7280",
              textTransform: "uppercase",
              letterSpacing: 1,
            }}
          >
            Past
          </p>
          <div className="bookings-list">
            {past.map((b) => (
              <BookingCard key={b._id} b={b} />
            ))}
          </div>
        </>
      )}

      <div style={{ height: 80 }} />
    </div>
  );
}
