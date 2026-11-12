import { useEffect, useId, useState } from "react";
import { priceSchema, verifiedPrice } from "../../shared/prices.js";
import { formatMoney } from "../lib/costs.js";

/** onChange(null) restores the separately retained original estimate. */
export function PriceEditor({ price, label, currency, onChange }) {
  const parsed = priceSchema.safeParse(price);
  const current = parsed.success ? parsed.data : null;
  const verified = current?.source === "user-verified";
  const value = verified ? String(current.amount) : "";
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState("");
  const id = useId();
  useEffect(() => {
    setDraft(value);
    setError("");
  }, [value, current?.source]);
  function change(event) {
    const input = event.target;
    const raw = input.value;
    setDraft(raw);
    if (input.validity.badInput || (raw !== "" && (!Number.isFinite(Number(raw)) || Number(raw) < 0 || Number(raw) > 1e9))) {
      setError("Enter a price from 0 to 1,000,000,000.");
      return;
    }
    setError("");
    onChange(raw === "" ? null : verifiedPrice(Number(raw), new Date().toISOString()));
  }
  function reset() {
    setDraft("");
    setError("");
    onChange(null);
  }
  return <div className="price-editor">
    <p className="price-current">
      <strong>{current ? formatMoney(current.amount, currency) : "Estimate unavailable"}</strong>
      <span className={"price-badge" + (verified ? " verified" : "")}>{verified ? "Verified by you" : "AI estimate"}</span>
    </p>
    <label htmlFor={id}>Price you found <small>({label}; {currency})</small></label>
    <div className="price-entry">
      <input id={id} aria-describedby={id + "-help"} aria-invalid={!!error}
        type="number" inputMode="decimal" min="0" max="1000000000" step="any"
        value={draft} onChange={change} />
      <button type="button" className="button" onClick={reset} disabled={!verified && !draft && !error}
        aria-label={"Reset price for " + label}>Reset</button>
    </div>
    <small id={id + "-help"} role={error ? "alert" : undefined}>
      {error || "Clear or reset to restore the original AI estimate."}
    </small>
  </div>;
}
