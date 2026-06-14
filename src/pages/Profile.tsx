import { useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";

export default function Profile() {
  const { state, dispatch } = useApp();
  const nav = useNavigate();
  const user = state.user as Record<string, string> | null;

  function logout() {
    dispatch({ type: "LOGOUT" });
    nav("/login");
  }

  return (
    <div className="screen">
      <div className="nav-header">
        <h2 className="nav-title">Profile</h2>
      </div>

      <div className="profile-card">
        <div className="profile-avatar">
          {user?.first_name?.[0]?.toUpperCase() ?? "U"}
        </div>
        <h3 className="profile-name">
          {user?.first_name ?? ""} {user?.last_name ?? ""}
        </h3>
        <p className="profile-email">{user?.email ?? "—"}</p>
        <p className="profile-role">{user?.role ?? "—"}</p>
      </div>

      <div className="section">
        <button className="profile-menu-item" onClick={() => nav("/bookings")}>
          <span>📋</span>
          <span>My Bookings</span>
          <span className="menu-arrow">›</span>
        </button>
        <button className="profile-menu-item" onClick={logout}>
          <span>🚪</span>
          <span style={{ color: "#ef4444" }}>Logout</span>
          <span className="menu-arrow">›</span>
        </button>
      </div>
    </div>
  );
}
