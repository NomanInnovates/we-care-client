import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import { useEffect } from "react";
import { AppProvider, useApp } from "./context/AppContext";
import { api } from "./api/client";
import BottomNav from "./components/BottomNav";
import Login from "./pages/Login";
import Home from "./pages/Home";
import Category from "./pages/Category";
import ServiceList from "./pages/ServiceList";
import ProviderServices from "./pages/ProviderServices";
import BookingDateTime from "./pages/BookingDateTime";
import BookingAddress from "./pages/BookingAddress";
import BookingPayment from "./pages/BookingPayment";
import PaymentPage from "./pages/PaymentPage";
import PaymentCallback from "./pages/PaymentCallback";
import Tracking from "./pages/Tracking";
import MyBookings from "./pages/MyBookings";
import Profile from "./pages/Profile";
import "./App.css";

// Pages that show the bottom nav (exact match only — detail pages like /bookings/:id do not show it)
function showNav(path: string) {
  return path === "/" || path === "/bookings" || path === "/profile";
}

function Guard({ children }: { children: React.ReactNode }) {
  const { state } = useApp();
  return state.token ? <>{children}</> : <Navigate to="/login" replace />;
}

function Shell() {
  const { state, dispatch } = useApp();
  const location = useLocation();

  // Load user profile once on mount if token exists but user not loaded
  useEffect(() => {
    if (state.token && !state.user) {
      api
        .get<Record<string, unknown>>("/auth/me")
        .then((user) => dispatch({ type: "LOGIN", token: state.token!, user }))
        .catch(() => dispatch({ type: "LOGOUT" }));
    }
  }, [state.token]);

  return (
    <div className="app-shell">
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          path="/"
          element={
            <Guard>
              <Home />
            </Guard>
          }
        />
        {/* Browse flow */}
        <Route
          path="/category/:id"
          element={
            <Guard>
              <Category />
            </Guard>
          }
        />
        <Route
          path="/service-type/:serviceTypeId"
          element={
            <Guard>
              <ServiceList />
            </Guard>
          }
        />
        <Route
          path="/provider/:providerId"
          element={
            <Guard>
              <ProviderServices />
            </Guard>
          }
        />

        {/* Booking flow */}
        <Route
          path="/book/:offeringId/datetime"
          element={
            <Guard>
              <BookingDateTime />
            </Guard>
          }
        />
        <Route
          path="/book/:offeringId/address"
          element={
            <Guard>
              <BookingAddress />
            </Guard>
          }
        />
        <Route
          path="/book/:offeringId/payment"
          element={
            <Guard>
              <BookingPayment />
            </Guard>
          }
        />

        {/* Payment flow */}
        <Route
          path="/payment/:bookingId"
          element={
            <Guard>
              <PaymentPage />
            </Guard>
          }
        />
        <Route
          path="/payment/callback"
          element={
            <Guard>
              <PaymentCallback />
            </Guard>
          }
        />

        {/* Bookings — list and detail share the same segment */}
        <Route
          path="/bookings"
          element={
            <Guard>
              <MyBookings />
            </Guard>
          }
        />
        <Route
          path="/bookings/:bookingId"
          element={
            <Guard>
              <Tracking />
            </Guard>
          }
        />
        <Route
          path="/profile"
          element={
            <Guard>
              <Profile />
            </Guard>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      {state.token && showNav(location.pathname) && <BottomNav />}
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </AppProvider>
  );
}
