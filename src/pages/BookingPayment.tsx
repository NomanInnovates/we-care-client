import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import GooglePayButton from "@google-pay/button-react";
import { api, unwrapList } from "../api/client";
import { useApp } from "../context/AppContext";
import BookingStepBar from "../components/BookingStepBar";

const MOYASAR_PK = import.meta.env.VITE_MOYASAR_PK ?? "";
const MOYASAR_BASE =
  import.meta.env.VITE_MOYASAR_BASE_URL ?? "https://api.moyasar.com/v1";
const GPAY_ENV = (import.meta.env.VITE_GPAY_ENV ?? "TEST") as
  | "TEST"
  | "PRODUCTION";
const GPAY_MERCHANT_ID = import.meta.env.VITE_GPAY_MERCHANT_ID ?? "";
const STASH_KEY = "wc_pending_card";

// ── Types ────────────────────────────────────────────────────────────────────

interface SavedCard {
  _id: string;
  type: "card";
  card_last4: string;
  card_brand: string;
  card_holder_name: string;
  expiry_month: string;
  expiry_year: string;
  gateway_token: string;
  is_primary?: boolean;
}

interface SavedGooglePay {
  _id: string;
  type: "googlepay";
}

type SelectedMethod =
  | { type: "cash" }
  | { type: "card"; card: SavedCard }
  | { type: "googlepay"; methodId: string };

type SheetStep = "type-picker" | "card-form";

// ── Helpers ──────────────────────────────────────────────────────────────────

function brandLogo(brand: string) {
  const b = brand.toLowerCase();
  if (b === "visa") return <span className="pm-brand-visa">VISA</span>;
  if (b === "mastercard") return <span className="pm-brand-mc">MC</span>;
  if (b === "knet") return <span className="pm-brand-knet">KNET</span>;
  return <span className="pm-brand-other">{brand.toUpperCase()}</span>;
}

// ── Component ────────────────────────────────────────────────────────────────

export default function BookingPayment() {
  const { offeringId } = useParams<{ offeringId: string }>();
  const { state, dispatch } = useApp();
  const nav = useNavigate();
  const { draft } = state;
  const [searchParams, setSearchParams] = useSearchParams();

  const [savedCards, setSavedCards] = useState<SavedCard[]>([]);
  const [savedGooglePay, setSavedGooglePay] = useState<SavedGooglePay[]>([]);
  const [selected, setSelected] = useState<SelectedMethod>({ type: "cash" });

  const [showSheet, setShowSheet] = useState(false);
  const [sheetStep, setSheetStep] = useState<SheetStep>("type-picker");

  const [checkout, setCheckout] = useState<any>(draft.checkout ?? null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const [newCard, setNewCard] = useState({
    name: "",
    number: "",
    month: "",
    year: "",
    cvc: "",
    save: true,
  });
  const [tokenizing, setTokenizing] = useState(false);
  const [tokenErr, setTokenErr] = useState("");

  // ── Handle 3DS callback (?status=paid) ─────────────────────────────────────
  // Moyasar returns ?id=PAYMENT_ID&status=paid — token ID is NOT in the URL.
  // We stash card details in sessionStorage before redirecting, then read back.
  useEffect(() => {
    const status = searchParams.get("status");
    if (status !== "paid") return;

    setSearchParams({}, { replace: true });

    const stashed = sessionStorage.getItem(STASH_KEY);
    if (!stashed) return;
    sessionStorage.removeItem(STASH_KEY);

    const pending = JSON.parse(stashed) as {
      tokenId: string;
      last4: string;
      brand: string;
      holderName: string;
      expMonth: string;
      expYear: string;
    };

    (async () => {
      try {
        const saved = await api.post<SavedCard>("/payment-methods/me", {
          type: "card",
          card_last4: pending.last4,
          card_brand: pending.brand,
          card_holder_name: pending.holderName,
          expiry_month: pending.expMonth,
          expiry_year: pending.expYear,
          gateway_token: pending.tokenId,
        });
        setSavedCards((prev) => [...prev, saved]);
        setSelected({ type: "card", card: saved });
      } catch {
        setErr("Card verified but could not be saved. Please try again.");
      }
    })();
  }, []);

  // ── Load saved payment methods ──────────────────────────────────────────────
  useEffect(() => {
    api
      .get<unknown>("/payment-methods/me")
      .then((res) => {
        const list = unwrapList<SavedCard | SavedGooglePay>(res);

        const cards = list.filter((m) => m.type === "card") as SavedCard[];
        const gpays = list.filter(
          (m) => m.type === "googlepay",
        ) as SavedGooglePay[];

        setSavedCards(cards);
        setSavedGooglePay(gpays);

        const primary = cards.find((c) => c.is_primary) ?? cards[0];
        if (primary) {
          setSelected({ type: "card", card: primary });
        } else if (gpays.length > 0) {
          setSelected({ type: "googlepay", methodId: gpays[0]._id });
        }
      })
      .catch(() => {});
  }, []);

  // ── Checkout preview ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!offeringId || !draft.scheduledAt) return;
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
  }, [offeringId, draft.scheduledAt]);

  // ── Sheet helpers ───────────────────────────────────────────────────────────
  function openSheet() {
    setSheetStep("type-picker");
    setTokenErr("");
    setNewCard({
      name: "",
      number: "",
      month: "",
      year: "",
      cvc: "",
      save: true,
    });
    setShowSheet(true);
  }

  function closeSheet() {
    setShowSheet(false);
    setSheetStep("type-picker");
  }

  // ── Select Google Pay (show the GPay button in bottom bar) ────────────────
  function handleSelectGooglePay() {
    setSelected({ type: "googlepay", methodId: "gpay" });
    closeSheet();
  }

  // ── Tokenize & add card ─────────────────────────────────────────────────────
  async function handleAddCard() {
    if (
      !newCard.name ||
      !newCard.number ||
      !newCard.month ||
      !newCard.year ||
      !newCard.cvc
    ) {
      setTokenErr("Please fill in all card fields");
      return;
    }
    setTokenErr("");
    setTokenizing(true);
    try {
      const credentials = btoa(`${MOYASAR_PK}:`);
      const res = await fetch(`${MOYASAR_BASE}/tokens`, {
        method: "POST",
        headers: {
          Authorization: `Basic ${credentials}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: newCard.name,
          number: newCard.number.replace(/\s/g, ""),
          cvc: newCard.cvc,
          month: newCard.month,
          year: newCard.year,
          save: newCard.save,
          callback_url: `${window.location.origin}/book/${offeringId}/payment`,
        }),
      });
      const tok = await res.json();
      if (!res.ok) throw new Error(tok?.message ?? "Tokenization failed");

      const last4 =
        tok?.last_four ?? newCard.number.replace(/\s/g, "").slice(-4);
      const brand = tok?.brand ?? "card";
      const tokenId = tok?.id;

      // 3DS required — stash card details then redirect
      const transactionUrl = tok?.verification_url;
      if (transactionUrl) {
        sessionStorage.setItem(
          STASH_KEY,
          JSON.stringify({
            tokenId,
            last4,
            brand,
            holderName: newCard.name,
            expMonth: newCard.month,
            expYear: newCard.year,
          }),
        );

        window.location.href = transactionUrl;
        return;
      }

      // No 3DS — save directly
      const saved = await api.post<SavedCard>("/payment-methods/me", {
        type: "card",
        card_last4: last4,
        card_brand: brand,
        card_holder_name: newCard.name,
        expiry_month: newCard.month,
        expiry_year: newCard.year,
        gateway_token: tokenId,
      });
      setSavedCards((prev) => [...prev, saved]);
      setSelected({ type: "card", card: saved });
      closeSheet();
      setNewCard({
        name: "",
        number: "",
        month: "",
        year: "",
        cvc: "",
        save: true,
      });
    } catch (e: unknown) {
      setTokenErr(e instanceof Error ? e.message : "Failed to add card");
    } finally {
      setTokenizing(false);
    }
  }

  // ── Confirm booking — cash / card ───────────────────────────────────────────
  async function handleConfirm() {
    if (!draft.addressId || !offeringId) {
      setErr("Missing address or service");
      return;
    }
    setErr("");
    setLoading(true);
    try {
      const booking = await api.post<any>("/bookings/me", {
        service_offering_id: offeringId,
        address_id: draft.addressId,
        type: "one_time",
        scheduled_date: draft.selectedDate,
        slot_start_time: draft.selectedTime,
      });
      const bookingId = booking._id ?? booking.data?._id;
      dispatch({ type: "PATCH_DRAFT", payload: { bookingId } });

      if (selected.type === "cash") {
        nav(`/bookings/${bookingId}`, {
          replace: true,
          state: { justBooked: true },
        });
        return;
      }

      if (selected.type === "card") {
        const payRes = await api.post<any>(`/bookings/${bookingId}/pay`, {
          payment_type: "card",
          source: { type: "token", token: selected.card.gateway_token },
        });
        const data = payRes?.data ?? payRes;
        if (data?.status === "failed") {
          throw new Error(
            data?.message || "Payment was declined. Please try another method.",
          );
        }
        const transactionUrl =
          data?.transaction_url ?? data?.source?.transaction_url;
        if (transactionUrl) {
          window.location.href = transactionUrl;
          return;
        }
        nav(`/bookings/${bookingId}`, {
          replace: true,
          state: { justBooked: true },
        });
      }
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Booking failed");
    } finally {
      setLoading(false);
    }
  }

  // ── Google Pay — create booking then pay with token ─────────────────────────
  async function handleGooglePayData(
    paymentData: google.payments.api.PaymentData,
  ) {
    if (!draft.addressId || !offeringId) {
      setErr("Missing address or service");
      return;
    }
    console.log("Google Pay data:", paymentData);
    localStorage.setItem("last_gpay_data", JSON.stringify(paymentData));
    setErr("");
    setLoading(true);
    try {
      const booking = await api.post<any>("/bookings/me", {
        service_offering_id: offeringId,
        address_id: draft.addressId,
        type: "one_time",
        scheduled_date: draft.selectedDate,
        slot_start_time: draft.selectedTime,
      });
      const bookingId = booking._id ?? booking.data?._id;
      dispatch({ type: "PATCH_DRAFT", payload: { bookingId } });

      // Moyasar expects the raw Google Pay token string (already base64 from Google)
      const gpayToken = paymentData.paymentMethodData.tokenizationData.token;

      const payRes = await api.post<any>(`/bookings/${bookingId}/pay`, {
        payment_type: "googlepay",
        source: { type: "googlepay", token: gpayToken },
      });
      const data = payRes?.data ?? payRes;
      if (data?.status === "failed") {
        throw new Error(data?.message || "Google Pay payment was declined.");
      }
      const transactionUrl =
        data?.transaction_url ?? data?.source?.transaction_url;
      if (transactionUrl) {
        window.location.href = transactionUrl;
        return;
      }
      nav(`/bookings/${bookingId}`, {
        replace: true,
        state: { justBooked: true },
      });
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Google Pay payment failed");
    } finally {
      setLoading(false);
    }
  }

  const total = checkout?.total_amount ?? draft.basePrice ?? 0;
  const totalStr = Number(total).toFixed(3); // KWD has 3 decimal places
  return (
    <div className="screen">
      <div className="nav-header">
        <button className="back-btn" onClick={() => nav(-1)}>
          ←
        </button>
        <h2 className="nav-title">Select a payment method</h2>
      </div>

      <BookingStepBar step={2} />

      <div className="pm-list">
        {/* Saved cards */}
        {savedCards.map((card) => {
          const isSelected =
            selected.type === "card" && selected.card._id === card._id;
          return (
            <button
              key={card._id}
              className={`pm-row ${isSelected ? "pm-row--selected" : ""}`}
              onClick={() => setSelected({ type: "card", card })}
            >
              <div className="pm-brand-box">{brandLogo(card.card_brand)}</div>
              <div className="pm-info">
                <p className="pm-name">
                  {card.card_brand.charAt(0).toUpperCase() +
                    card.card_brand.slice(1)}
                </p>
                <p className="pm-sub">****{card.card_last4}</p>
              </div>
              {card.is_primary && (
                <span className="pm-primary-badge">ℹ Primary</span>
              )}
              <div className={`pm-radio ${isSelected ? "pm-radio--on" : ""}`} />
            </button>
          );
        })}

        {/* ── Saved Google Pay methods ── */}
        {savedGooglePay.map((gp) => {
          const isSelected =
            selected.type === "googlepay" && selected.methodId === gp._id;
          return (
            <button
              key={gp._id}
              className={`pm-row ${isSelected ? "pm-row--selected" : ""}`}
              onClick={() =>
                setSelected({ type: "googlepay", methodId: gp._id })
              }
            >
              <div
                className="pm-brand-box"
                style={{ fontWeight: 700, fontSize: 18, color: "#4285F4" }}
              >
                G
              </div>
              <div className="pm-info">
                <p className="pm-name">Google Pay</p>
              </div>
              <div className={`pm-radio ${isSelected ? "pm-radio--on" : ""}`} />
            </button>
          );
        })}

        {/* ── Cash ── */}
        <button
          className={`pm-row ${selected.type === "cash" ? "pm-row--selected" : ""}`}
          onClick={() => setSelected({ type: "cash" })}
        >
          <div className="pm-brand-box pm-cash-icon">💵</div>
          <div className="pm-info">
            <p className="pm-name">Cash</p>
          </div>
          <div
            className={`pm-radio ${selected.type === "cash" ? "pm-radio--on" : ""}`}
          />
        </button>

        {/* Add new */}
        <button className="pm-add-btn" onClick={openSheet}>
          Add new payment method
        </button>
      </div>

      {err && (
        <p className="error-msg" style={{ padding: "0 20px" }}>
          {err}
        </p>
      )}

      {/* ── Bottom bar: Google Pay button or standard confirm ── */}
      <div className="bottom-bar">
        {selected.type === "googlepay" ? (
          <GooglePayButton
            environment="TEST" // Force TEST for now
            buttonType="pay"
            buttonSizeMode="fill"
            style={{ width: "100%", height: 48 }}
            paymentRequest={{
              apiVersion: 2,
              apiVersionMinor: 0,
              allowedPaymentMethods: [
                {
                  type: "CARD",
                  parameters: {
                    allowedAuthMethods: ["PAN_ONLY", "CRYPTOGRAM_3DS"],
                    allowedCardNetworks: ["VISA", "MASTERCARD"],
                  },
                  tokenizationSpecification: {
                    type: "PAYMENT_GATEWAY",
                    parameters: {
                      gateway: "moyasar",
                      gatewayMerchantId:
                        "pk_test_9XTMgEtX8Fo6i4DBEXPTAh1Aq5niK9dakT4VznTP",
                    },
                  },
                },
              ],
              merchantInfo: {
                merchantId: "BCR2DN5TU2OZFFAR",
                merchantName: "We Care",
              },
              transactionInfo: {
                totalPriceStatus: "FINAL",
                totalPriceLabel: "Total",
                totalPrice: totalStr,
                currencyCode: "KWD",
                countryCode: "KW",
              },
            }}
            onLoadPaymentData={handleGooglePayData}
            onError={(e) => setErr(String(e))}
          />
        ) : (
          <button
            className="btn-primary"
            onClick={handleConfirm}
            disabled={loading}
          >
            {loading
              ? "Processing…"
              : `Confirm${total ? ` · KWD ${totalStr}` : ""}`}
          </button>
        )}
      </div>

      {/* ── Add payment method bottom sheet ── */}
      {showSheet && (
        <>
          <div className="modal-overlay" onClick={closeSheet} />
          <div className="bottom-sheet">
            <div className="sheet-handle" />

            {/* Step 1: type picker */}
            {sheetStep === "type-picker" && (
              <>
                <p className="sheet-title">Add payment method</p>
                <p className="sheet-sub" style={{ marginBottom: 20 }}>
                  Choose a method to add
                </p>
                <div
                  style={{ display: "flex", flexDirection: "column", gap: 12 }}
                >
                  {/* Card option */}
                  <button
                    className="pm-row"
                    onClick={() => setSheetStep("card-form")}
                  >
                    <div className="pm-brand-box" style={{ fontSize: 18 }}>
                      💳
                    </div>
                    <div className="pm-info">
                      <p className="pm-name">Credit / Debit Card</p>
                      <p className="pm-sub">Visa, Mastercard, KNET</p>
                    </div>
                    <span style={{ marginLeft: "auto", fontSize: 18 }}>›</span>
                  </button>

                  {/* Google Pay option */}
                  <button
                    className="pm-row"
                    onClick={handleSelectGooglePay}
                  >
                    <div
                      className="pm-brand-box"
                      style={{
                        fontWeight: 700,
                        fontSize: 18,
                        color: "#4285F4",
                      }}
                    >
                      G
                    </div>
                    <div className="pm-info">
                      <p className="pm-name">Google Pay</p>
                      <p className="pm-sub">Pay instantly with Google Pay</p>
                    </div>
                    <span style={{ marginLeft: "auto", fontSize: 18 }}>›</span>
                  </button>

                </div>
              </>
            )}

            {/* Step 2: card form */}
            {sheetStep === "card-form" && (
              <>
                <button
                  onClick={() => setSheetStep("type-picker")}
                  style={{
                    background: "none",
                    border: "none",
                    fontSize: 14,
                    color: "#666",
                    marginBottom: 8,
                    padding: 0,
                    cursor: "pointer",
                  }}
                >
                  ← Back
                </button>
                <p className="sheet-title">Add new card</p>
                <p className="sheet-sub" style={{ marginBottom: 16 }}>
                  🔒 Details go directly to Moyasar's secure servers
                </p>

                <div
                  style={{ display: "flex", flexDirection: "column", gap: 10 }}
                >
                  <input
                    className="field-input"
                    placeholder="Cardholder name"
                    value={newCard.name}
                    onChange={(e) =>
                      setNewCard((p) => ({ ...p, name: e.target.value }))
                    }
                  />
                  <input
                    className="field-input"
                    placeholder="Card number"
                    inputMode="numeric"
                    maxLength={19}
                    value={newCard.number}
                    onChange={(e) =>
                      setNewCard((p) => ({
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
                      maxLength={2}
                      inputMode="numeric"
                      value={newCard.month}
                      onChange={(e) =>
                        setNewCard((p) => ({ ...p, month: e.target.value }))
                      }
                    />
                    <input
                      className="field-input card-half"
                      placeholder="YYYY"
                      maxLength={4}
                      inputMode="numeric"
                      value={newCard.year}
                      onChange={(e) =>
                        setNewCard((p) => ({ ...p, year: e.target.value }))
                      }
                    />
                    <input
                      className="field-input card-half"
                      placeholder="CVC"
                      maxLength={4}
                      inputMode="numeric"
                      type="password"
                      value={newCard.cvc}
                      onChange={(e) =>
                        setNewCard((p) => ({ ...p, cvc: e.target.value }))
                      }
                    />
                  </div>
                  <label className="pm-save-row">
                    <input
                      type="checkbox"
                      checked={newCard.save}
                      onChange={(e) =>
                        setNewCard((p) => ({ ...p, save: e.target.checked }))
                      }
                    />
                    Save card for future payments
                  </label>

                  {tokenErr && <p className="error-msg">{tokenErr}</p>}

                  <button
                    className="btn-primary"
                    onClick={handleAddCard}
                    disabled={tokenizing}
                  >
                    {tokenizing ? "Saving…" : "Add Card"}
                  </button>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
