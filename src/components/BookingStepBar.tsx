const STEPS = ["Date & Time", "Address", "Payment"];

export default function BookingStepBar({ step }: { step: 0 | 1 | 2 }) {
  return (
    <div className="bf-stepbar">
      {STEPS.map((label, i) => (
        <div key={label} className="bf-step-item">
          <div
            className={`bf-step-circle ${i <= step ? "bf-step-circle--active" : ""}`}
          >
            {i < step ? "✓" : i + 1}
          </div>
          <span
            className={`bf-step-label ${i <= step ? "bf-step-label--active" : ""}`}
          >
            {label}
          </span>
          {i < STEPS.length - 1 && (
            <div
              className={`bf-step-line ${i < step ? "bf-step-line--active" : ""}`}
            />
          )}
        </div>
      ))}
    </div>
  );
}
