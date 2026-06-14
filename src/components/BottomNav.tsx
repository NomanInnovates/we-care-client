import { useLocation, useNavigate } from "react-router-dom";

const TABS = [
  { path: "/", icon: "🏠", label: "Home" },
  { path: "/bookings", icon: "📋", label: "Bookings" },
  { path: "/profile", icon: "👤", label: "Profile" },
];

export default function BottomNav() {
  const { pathname } = useLocation();
  const nav = useNavigate();

  return (
    <nav className="bottom-nav">
      {TABS.map((tab) => {
        const active =
          pathname === tab.path ||
          (tab.path !== "/" && pathname.startsWith(tab.path));
        return (
          <button
            key={tab.path}
            className={`bottom-nav-item ${active ? "bottom-nav-item--active" : ""}`}
            onClick={() => nav(tab.path)}
          >
            <span className="bottom-nav-icon">{tab.icon}</span>
            <span className="bottom-nav-label">{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
