import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api/client";
import { useApp } from "../context/AppContext";

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

export default function DateTime() {
  const { offeringId } = useParams<{ offeringId: string }>();
  const { state, dispatch } = useApp();
  const nav = useNavigate();

  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0-indexed
  const [selectedDate, setSelectedDate] = useState<string>(
    state.draft.selectedDate ?? "",
  );
  const [selectedTime, setSelectedTime] = useState<string>(
    state.draft.selectedTime ?? "",
  );
  const [slots, setSlots] = useState<string[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);

  const MONTH_NAMES = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  // Fetch slots when date selected
  // API: GET /availability/slots?provider_id=&date=&service_offering_id=
  // Response: [{start: "HH:MM", end: "HH:MM"}, ...]
  useEffect(() => {
    if (!selectedDate) return;
    setLoadingSlots(true);
    setSelectedTime("");
    setSlots([]);

    if (!state.draft.providerId) {
      setLoadingSlots(false);
      return;
    }

    const params = new URLSearchParams({
      provider_id: state.draft.providerId,
      date: selectedDate,
    });
    if (offeringId) params.append("service_offering_id", offeringId);

    // API: GET /availability/slots?provider_id=&date=&service_offering_id= — available time slots
    api
      .get<unknown>(`/availability/slots?${params.toString()}`, true)
      .then((res) => {
        const raw = Array.isArray(res) ? res : ((res as any)?.slots ?? []);
        const list: string[] = raw
          .map((s: any) => (typeof s === "string" ? s : (s?.start ?? "")))
          .filter(Boolean);
        setSlots(list); // empty = provider not available that day
      })
      .catch(() => setSlots([]))
      .finally(() => setLoadingSlots(false));
  }, [selectedDate, state.draft.providerId]);

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else setViewMonth((m) => m - 1);
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else setViewMonth((m) => m + 1);
  }

  function isPast(day: number) {
    const d = new Date(viewYear, viewMonth, day);
    d.setHours(0, 0, 0, 0);
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return d < t;
  }

  function selectDay(day: number) {
    if (isPast(day)) return;
    setSelectedDate(`${viewYear}-${pad(viewMonth + 1)}-${pad(day)}`);
  }

  function confirm() {
    if (!selectedDate || !selectedTime) return;
    const scheduledAt = new Date(
      `${selectedDate}T${selectedTime}:00.000Z`,
    ).toISOString();
    dispatch({
      type: "PATCH_DRAFT",
      payload: { selectedDate, selectedTime, scheduledAt },
    });
    // Keep offeringId in the URL so checkout knows which service was selected
    nav(`/book/${offeringId}/checkout`);
  }

  // Build calendar grid (Mon start)
  const firstDay = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun
  const startOffset = firstDay === 0 ? 6 : firstDay - 1; // Mon=0
  const totalDays = daysInMonth(viewYear, viewMonth);
  const cells: (number | null)[] = [
    ...Array(startOffset).fill(null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const selDay = selectedDate ? parseInt(selectedDate.split("-")[2]) : null;
  const selMonth = selectedDate
    ? parseInt(selectedDate.split("-")[1]) - 1
    : null;
  const selYear = selectedDate ? parseInt(selectedDate.split("-")[0]) : null;

  return (
    <div className="screen">
      <div className="nav-header">
        <button className="back-btn" onClick={() => nav(-1)}>
          ←
        </button>
        <h2 className="nav-title">Select date & time</h2>
      </div>

      {/* Calendar */}
      <div className="calendar-card">
        <div className="calendar-nav">
          <h3
            className="calendar-month-label"
            onClick={nextMonth}
            style={{ cursor: "pointer" }}
          >
            {MONTH_NAMES[viewMonth]} {viewYear} ›
          </h3>
          <div className="cal-arrows">
            <button className="cal-arrow-btn" onClick={prevMonth}>
              ‹
            </button>
            <button className="cal-arrow-btn" onClick={nextMonth}>
              ›
            </button>
          </div>
        </div>

        <div className="calendar-grid">
          {DAY_NAMES.map((d) => (
            <div key={d} className="cal-day-name">
              {d}
            </div>
          ))}
          {cells.map((day, i) => {
            const isSelected =
              day !== null &&
              day === selDay &&
              viewMonth === selMonth &&
              viewYear === selYear;
            const past = day !== null && isPast(day);
            return (
              <button
                key={i}
                className={`cal-day ${isSelected ? "cal-day--selected" : ""} ${past ? "cal-day--past" : ""} ${day === null ? "cal-day--empty" : ""}`}
                onClick={() => day && selectDay(day)}
                disabled={!day || past}
              >
                {day ?? ""}
              </button>
            );
          })}
        </div>
      </div>

      {/* Time slots */}
      {selectedDate && (
        <div className="section">
          <h3 className="section-title">Select Time</h3>
          {loadingSlots && <p className="loading-text">Loading slots…</p>}
          {!loadingSlots && slots.length === 0 && (
            <p
              className="empty-text"
              style={{ padding: "12px 0", color: "#ef4444" }}
            >
              No availability on this date. Please choose another day.
            </p>
          )}
          <div className="slots-grid">
            {slots.map((slot) => (
              <button
                key={slot}
                className={`slot-btn ${selectedTime === slot ? "slot-btn--selected" : ""}`}
                onClick={() => setSelectedTime(slot)}
              >
                {slot.length === 5
                  ? (() => {
                      const [h, m] = slot.split(":").map(Number);
                      return `${h % 12 || 12}:${pad(m)} ${h < 12 ? "am" : "pm"}`;
                    })()
                  : slot}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="bottom-bar">
        <button
          className="btn-primary"
          onClick={confirm}
          disabled={!selectedDate || !selectedTime}
        >
          Continue
        </button>
      </div>
    </div>
  );
}
