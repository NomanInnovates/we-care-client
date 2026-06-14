import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, unwrapList } from "../api/client";
import { useApp } from "../context/AppContext";

interface Address {
  _id: string;
  label?: string;
  street?: string;
  city?: string;
  full_address?: string;
  receiver_first_name?: string;
  receiver_last_name?: string;
  receiver_dial_code?: string;
  receiver_phone?: string;
}

const defaultReceiver = (user: Record<string, string> | null) => ({
  receiver_first_name: user?.first_name ?? "",
  receiver_last_name: user?.last_name ?? "",
  receiver_dial_code: "+965",
  receiver_phone: user?.phone ?? "",
});

export default function Checkout() {
  const { offeringId } = useParams<{ offeringId: string }>();
  const { state, dispatch } = useApp();
  const nav = useNavigate();
  const { draft } = state;
  const user = state.user as Record<string, string> | null;

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newAddr, setNewAddr] = useState({
    label: "",
    street: "",
    city: "Kuwait City",
    latitude: 29.3759,
    longitude: 47.9774,
    ...defaultReceiver(user),
  });

  const [receiver, setReceiver] = useState(defaultReceiver(user));

  const [checkout, setCheckout] = useState<any>(draft.checkout ?? null);
  const [payMethod, setPayMethod] = useState<"cash" | "card">(
    draft.paymentMethod ?? "cash",
  );
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  // API: GET /addresses/me — user's saved addresses
  useEffect(() => {
    api
      .get<unknown>("/addresses/me")
      .then((res) => {
        setAddresses(unwrapList<Address>(res) as Address[]);
      })
      .catch(console.error);
  }, []);

  // Checkout preview for price breakdown
  useEffect(() => {
    if (!offeringId || !draft.scheduledAt) return;
    // API: POST /bookings/checkout-preview — price breakdown (base + delivery fee)
    api
      .post<any>("/bookings/checkout-preview", {
        service_offering_id: offeringId,
        scheduled_at: draft.scheduledAt,
        type: "one_time",
      })
      .then((res) => {
        const d = res.data ?? res;
        setCheckout(d);
        dispatch({ type: "PATCH_DRAFT", payload: { checkout: d } });
      })
      .catch(console.error);
  }, [draft.offeringId, draft.scheduledAt]);

  async function saveAddress() {
    if (
      !newAddr.receiver_first_name ||
      !newAddr.receiver_last_name ||
      !newAddr.receiver_phone
    ) {
      setErr("Please fill in all receiver fields");
      return;
    }
    try {
      setErr("");
      const res = await api.post<Address>("/addresses/me", newAddr);
      setAddresses((prev) => [...prev, res]);
      selectAddress(res);
      setShowAddForm(false);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to save address");
    }
  }

  function selectAddress(a: Address) {
    dispatch({
      type: "PATCH_DRAFT",
      payload: {
        addressId: a._id,
        addressLabel: a.label ?? a.street ?? a.full_address ?? "Address",
      },
    });
    setReceiver({
      receiver_first_name: a.receiver_first_name ?? user?.first_name ?? "",
      receiver_last_name: a.receiver_last_name ?? user?.last_name ?? "",
      receiver_dial_code: a.receiver_dial_code ?? "+965",
      receiver_phone: a.receiver_phone ?? "",
    });
  }

  async function handleBookNow() {
    if (!draft.addressId || !offeringId) {
      setErr("Please select an address first");
      return;
    }
    if (
      !receiver.receiver_first_name ||
      !receiver.receiver_last_name ||
      !receiver.receiver_phone
    ) {
      setErr("Please fill in receiver details");
      return;
    }
    setErr("");
    setLoading(true);

    try {
      // API: POST /bookings/me — create booking, returns bookingId
      const booking = await api.post<any>("/bookings/me", {
        service_offering_id: offeringId,
        address_id: draft.addressId,
        type: "one_time",
        payment_method: payMethod,
        scheduled_date: draft.selectedDate,
        slot_start_time: draft.selectedTime,
      });
      const bookingId = booking._id ?? booking.data?._id;
      dispatch({
        type: "PATCH_DRAFT",
        payload: { bookingId, paymentMethod: payMethod },
      });

      if (payMethod === "card") {
        // PCI compliant — redirect to Moyasar hosted form, card data never hits our backend
        nav(`/payment/${bookingId}`);
        return;
      }

      // Pass justBooked=true so Tracking shows the success modal
      nav(`/bookings/${bookingId}`, {
        replace: true,
        state: { justBooked: true },
      });
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Booking failed");
    } finally {
      setLoading(false);
    }
  }

  const total = checkout?.total_amount ?? draft.basePrice ?? 0;
  const base = checkout?.base_price ?? draft.basePrice ?? 0;
  const delivery = checkout?.delivery_fee ?? 0;
  const canBook =
    !!draft.addressId &&
    !!offeringId &&
    !!draft.selectedDate &&
    !!draft.selectedTime;

  return (
    <div className="screen">
      <div className="nav-header">
        <button className="back-btn" onClick={() => nav(-1)}>
          ←
        </button>
        <h2 className="nav-title">Checkout</h2>
      </div>

      {/* ── Address ── */}
      <div className="section">
        <h3 className="section-title">Service Address</h3>

        {addresses.length > 0 && (
          <div className="address-list">
            {addresses.map((a) => (
              <button
                key={a._id}
                className={`address-item ${draft.addressId === a._id ? "address-item--selected" : ""}`}
                onClick={() => selectAddress(a)}
              >
                📍 {a.label ?? a.street ?? a.full_address ?? "Address"}
              </button>
            ))}
          </div>
        )}

        <button
          className="add-address-btn"
          onClick={() => setShowAddForm((v) => !v)}
        >
          <span>＋</span>
          <span>{showAddForm ? "Cancel" : "Add New Address"}</span>
        </button>

        {showAddForm && (
          <div className="add-address-form">
            <input
              className="field-input"
              placeholder="Label (e.g. Home)"
              value={newAddr.label}
              onChange={(e) =>
                setNewAddr((p) => ({ ...p, label: e.target.value }))
              }
            />
            <input
              className="field-input"
              placeholder="Street / Area"
              value={newAddr.street}
              onChange={(e) =>
                setNewAddr((p) => ({ ...p, street: e.target.value }))
              }
            />
            <input
              className="field-input"
              placeholder="City"
              value={newAddr.city}
              onChange={(e) =>
                setNewAddr((p) => ({ ...p, city: e.target.value }))
              }
            />
            <div className="card-row">
              <input
                className="field-input card-half"
                placeholder="Receiver first name"
                value={newAddr.receiver_first_name}
                onChange={(e) =>
                  setNewAddr((p) => ({
                    ...p,
                    receiver_first_name: e.target.value,
                  }))
                }
              />
              <input
                className="field-input card-half"
                placeholder="Receiver last name"
                value={newAddr.receiver_last_name}
                onChange={(e) =>
                  setNewAddr((p) => ({
                    ...p,
                    receiver_last_name: e.target.value,
                  }))
                }
              />
            </div>
            <div className="card-row">
              <input
                className="field-input"
                style={{ width: "90px", flexShrink: 0 }}
                placeholder="+965"
                value={newAddr.receiver_dial_code}
                onChange={(e) =>
                  setNewAddr((p) => ({
                    ...p,
                    receiver_dial_code: e.target.value,
                  }))
                }
              />
              <input
                className="field-input"
                placeholder="Phone number"
                value={newAddr.receiver_phone}
                onChange={(e) =>
                  setNewAddr((p) => ({ ...p, receiver_phone: e.target.value }))
                }
              />
            </div>
            <button className="btn-primary" onClick={saveAddress}>
              Save Address
            </button>
          </div>
        )}
      </div>

      {/* ── Receiver ── */}
      {draft.addressId && (
        <div className="section">
          <h3 className="section-title">Receiver Details</h3>
          <div className="card-row">
            <input
              className="field-input card-half"
              placeholder="First name"
              value={receiver.receiver_first_name}
              onChange={(e) =>
                setReceiver((p) => ({
                  ...p,
                  receiver_first_name: e.target.value,
                }))
              }
            />
            <input
              className="field-input card-half"
              placeholder="Last name"
              value={receiver.receiver_last_name}
              onChange={(e) =>
                setReceiver((p) => ({
                  ...p,
                  receiver_last_name: e.target.value,
                }))
              }
            />
          </div>
          <div className="card-row">
            <input
              className="field-input"
              style={{ width: "90px", flexShrink: 0 }}
              placeholder="+965"
              value={receiver.receiver_dial_code}
              onChange={(e) =>
                setReceiver((p) => ({
                  ...p,
                  receiver_dial_code: e.target.value,
                }))
              }
            />
            <input
              className="field-input"
              placeholder="Phone number"
              value={receiver.receiver_phone}
              onChange={(e) =>
                setReceiver((p) => ({ ...p, receiver_phone: e.target.value }))
              }
            />
          </div>
        </div>
      )}

      {/* ── Price breakdown ── */}
      <div className="receipt-card">
        <div className="receipt-header">
          <span>🧾</span>
          <span className="receipt-title">
            {draft.serviceTypeName ?? "Service"}
          </span>
        </div>
        <div className="receipt-row receipt-row--service">
          <span>Base price</span>
          <span className="receipt-price-blue">
            KWD {Number(base).toFixed(3)}
          </span>
        </div>
        <div className="receipt-divider" />
        <div className="receipt-row">
          <span className="receipt-label-muted">Delivery</span>
          <span className="receipt-label-muted">
            KWD {Number(delivery).toFixed(3)}
          </span>
        </div>
        <p className="receipt-terms">
          By completing this order, I agree to all{" "}
          <span className="link-btn">terms &amp; conditions.</span>
        </p>
      </div>

      {/* ── Payment method ── */}
      <div className="section">
        <h3 className="section-title">Payment Method</h3>
        <div className="payment-methods">
          {(["cash", "card"] as const).map((m) => (
            <button
              key={m}
              className={`payment-method-btn ${payMethod === m ? "payment-method-btn--active" : ""}`}
              onClick={() => setPayMethod(m)}
            >
              {m === "cash" ? "💵 Cash" : "💳 Card (Moyasar)"}
            </button>
          ))}
        </div>
        {payMethod === "card" && (
          <p style={{ fontSize: 13, color: "#888", marginTop: 10 }}>
            You will be taken to a secure card form on the next step.
          </p>
        )}
      </div>

      {err && <p className="error-msg">{err}</p>}

      {!canBook && (
        <p
          style={{
            fontSize: 12,
            color: "#888",
            textAlign: "center",
            padding: "0 20px 8px",
          }}
        >
          {!offeringId
            ? "⚠ No service selected — go back and pick a service."
            : !draft.selectedDate || !draft.selectedTime
              ? "⚠ No date/time selected — go back to select a slot."
              : !draft.addressId
                ? "⚠ Select or add an address above."
                : ""}
        </p>
      )}

      {/* ── Bottom bar ── */}
      <div className="bottom-bar-checkout">
        <div>
          <p className="total-label">Total</p>
          <p className="total-amount">KWD {Number(total).toFixed(3)}</p>
        </div>
        <button
          className="btn-primary book-btn"
          onClick={handleBookNow}
          disabled={!canBook || loading}
        >
          {loading
            ? "Processing…"
            : payMethod === "card"
              ? "Continue to Payment"
              : "Book Now"}
        </button>
      </div>
    </div>
  );
}
