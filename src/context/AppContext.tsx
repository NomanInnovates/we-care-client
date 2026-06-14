import { createContext, useContext, useReducer } from "react";
import type { ReactNode } from "react";

// ── Types ──────────────────────────────────────────────────────────────────
export interface BookingDraft {
  categoryId?: string;
  categoryName?: string;
  serviceTypeId?: string;
  serviceTypeName?: string;
  offeringId?: string;
  providerId?: string;
  providerName?: string;
  basePrice?: number;
  selectedDate?: string; // YYYY-MM-DD
  selectedTime?: string; // HH:MM
  scheduledAt?: string; // ISO datetime
  addressId?: string;
  addressLabel?: string;
  paymentMethod?: "cash" | "card";
  checkout?: {
    base_price: number;
    delivery_fee: number;
    total_amount: number;
  };
  bookingId?: string;
  moyasarPaymentId?: string;
  bookingStatus?: string;
  paymentStatus?: string;
}

interface State {
  token: string | null;
  user: Record<string, unknown> | null;
  draft: BookingDraft;
}

type Action =
  | { type: "LOGIN"; token: string; user: Record<string, unknown> }
  | { type: "LOGOUT" }
  | { type: "PATCH_DRAFT"; payload: Partial<BookingDraft> }
  | { type: "RESET_DRAFT" };

const DRAFT_KEY = "wc_draft";

function saveDraft(draft: BookingDraft) {
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
}

function loadDraft(): BookingDraft {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? "{}");
  } catch {
    return {};
  }
}

// ── Reducer ────────────────────────────────────────────────────────────────
function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "LOGIN":
      localStorage.setItem("wc_token", action.token);
      return { ...state, token: action.token, user: action.user };
    case "LOGOUT":
      localStorage.removeItem("wc_token");
      sessionStorage.removeItem(DRAFT_KEY);
      return { ...state, token: null, user: null, draft: {} };
    case "PATCH_DRAFT": {
      const draft = { ...state.draft, ...action.payload };
      saveDraft(draft);
      return { ...state, draft };
    }
    case "RESET_DRAFT":
      sessionStorage.removeItem(DRAFT_KEY);
      return { ...state, draft: {} };
    default:
      return state;
  }
}

// ── Context ────────────────────────────────────────────────────────────────
const Ctx = createContext<{
  state: State;
  dispatch: React.Dispatch<Action>;
} | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, {
    token: localStorage.getItem("wc_token"),
    user: null,
    draft: loadDraft(),
  });
  return <Ctx.Provider value={{ state, dispatch }}>{children}</Ctx.Provider>;
}

export function useApp() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useApp must be inside AppProvider");
  return ctx;
}
