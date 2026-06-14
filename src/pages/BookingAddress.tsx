import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api, unwrapList } from "../api/client";
import { useApp } from "../context/AppContext";
import BookingStepBar from "../components/BookingStepBar";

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

export default function BookingAddress() {
  const { offeringId } = useParams<{ offeringId: string }>();
  const { state, dispatch } = useApp();
  const nav = useNavigate();
  const user = state.user as Record<string, string> | null;

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [err, setErr] = useState("");
  const [newAddr, setNewAddr] = useState({
    label: "",
    street: "",
    city: "Kuwait City",
    latitude: 29.3759,
    longitude: 47.9774,
    receiver_first_name: user?.first_name ?? "",
    receiver_last_name: user?.last_name ?? "",
    receiver_dial_code: "+965",
    receiver_phone: user?.phone ?? "",
  });

  useEffect(() => {
    api
      .get<unknown>("/addresses/me")
      .then((res) => setAddresses(unwrapList<Address>(res) as Address[]))
      .catch(console.error);
  }, []);

  function selectAddress(a: Address) {
    dispatch({
      type: "PATCH_DRAFT",
      payload: {
        addressId: a._id,
        addressLabel: a.label ?? a.street ?? a.full_address ?? "Address",
      },
    });
  }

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
      setShowForm(false);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Failed to save address");
    }
  }

  const selectedId = state.draft.addressId;

  return (
    <div className="screen">
      <div className="nav-header">
        <button className="back-btn" onClick={() => nav(-1)}>
          ←
        </button>
        <h2 className="nav-title">Address</h2>
      </div>

      <BookingStepBar step={1} />

      <div className="section">
        <h3 className="section-title">Saved Addresses</h3>

        {addresses.length === 0 && !showForm && (
          <p className="empty-text" style={{ padding: "12px 0" }}>
            No saved addresses yet.
          </p>
        )}

        {addresses.map((a) => (
          <button
            key={a._id}
            className={`bf-address-card ${selectedId === a._id ? "bf-address-card--selected" : ""}`}
            onClick={() => selectAddress(a)}
          >
            <div className="bf-address-icon">📍</div>
            <div className="bf-address-info">
              <p className="bf-address-label">{a.label ?? "Address"}</p>
              <p className="bf-address-sub">
                {a.street ?? a.full_address ?? a.city ?? ""}
              </p>
            </div>
            {selectedId === a._id && <span className="bf-check">✓</span>}
          </button>
        ))}

        <button className="bf-add-btn" onClick={() => setShowForm((v) => !v)}>
          <span className="bf-add-icon">＋</span>
          {showForm ? "Cancel" : "Add New Address"}
        </button>

        {showForm && (
          <div className="add-address-form" style={{ marginTop: 12 }}>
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
                placeholder="First name"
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
                placeholder="Last name"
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
                style={{ width: 90, flexShrink: 0 }}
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
            {err && <p className="error-msg">{err}</p>}
            <button className="btn-primary" onClick={saveAddress}>
              Save Address
            </button>
          </div>
        )}
      </div>

      <div className="bottom-bar">
        <button
          className="btn-primary"
          onClick={() => nav(`/book/${offeringId}/payment`)}
          disabled={!selectedId}
        >
          Continue
        </button>
      </div>
    </div>
  );
}
