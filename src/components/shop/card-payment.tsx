"use client";
// Card payment at checkout: a live preview of the card that fills in as the customer types and turns over for the
// security code, the number grouped as printed on the card, the brand recognised from the first digits, the expiry kept
// as MM/YY, and plain-language messages under each field. This is the look only: the fields keep their names
// (cardName, cardNumber, cardExpiry, cardCvc) and go to the server with the order as before, which checks them again
// (server/services/order.service.ts). Test mode: no real card is charged, and nothing here is stored.
import { useState, type ChangeEvent } from "react";
import { Field } from "@/components/ui/kit";
import { Lock } from "@/components/ui/icons";

type Brand = "visa" | "mastercard" | "amex" | null;
type Key = "cardName" | "cardNumber" | "cardExpiry" | "cardCvc";

const BRAND_NAME: Record<Exclude<Brand, null>, string> = { visa: "Visa", mastercard: "Mastercard", amex: "American Express" };

function brandOf(digits: string): Brand {
  if (/^4/.test(digits)) return "visa";
  if (/^3[47]/.test(digits)) return "amex";
  if (/^(5[1-5]|222[1-9]|22[3-9]\d|2[3-6]\d\d|27[01]\d|2720)/.test(digits)) return "mastercard";
  return null;
}

/** Groups as printed on the card: 4-6-5 for American Express, fours for the others. */
function groups(digits: string, brand: Brand) {
  const sizes = brand === "amex" ? [4, 6, 5] : [4, 4, 4, 4, 3];
  const out: string[] = [];
  let at = 0;
  for (const n of sizes) {
    if (at >= digits.length) break;
    out.push(digits.slice(at, at + n));
    at += n;
  }
  return out;
}

function luhn(digits: string) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

/** The same rules the server applies, so the message appears as soon as the customer leaves the field. */
function problem(key: Key, v: { name: string; digits: string; expiry: string; cvc: string }, brand: Brand) {
  switch (key) {
    case "cardName":
      return v.name.trim() ? null : "Enter the name shown on the card.";
    case "cardNumber":
      if (!v.digits) return "Enter the card number.";
      return v.digits.length >= 13 && luhn(v.digits) ? null : "This card number doesn't look right. Check the digits.";
    case "cardExpiry": {
      const m = /^(\d{2})\/(\d{2})$/.exec(v.expiry);
      if (!m) return "Enter the expiry date as MM/YY, for example 08/29.";
      const month = Number(m[1]);
      if (month < 1 || month > 12) return "The month must be between 01 and 12.";
      const now = new Date();
      if (2000 + Number(m[2]) < now.getFullYear() || (2000 + Number(m[2]) === now.getFullYear() && month < now.getMonth() + 1))
        return "This card has expired.";
      return null;
    }
    case "cardCvc": {
      const len = brand === "amex" ? 4 : 3;
      return v.cvc.length === len ? null : `Enter the ${len}-digit security code ${brand === "amex" ? "on the front" : "on the back"} of the card.`;
    }
  }
}

function BrandLogo({ brand }: { brand: Brand }) {
  if (brand === "visa")
    return (
      <svg className="paycard__brand" viewBox="0 0 64 24" role="img" aria-label="Visa">
        <text x="32" y="19" textAnchor="middle" fontSize="21" fontWeight="800" fontStyle="italic" fill="#fff" letterSpacing="1">
          VISA
        </text>
      </svg>
    );
  if (brand === "mastercard")
    return (
      <svg className="paycard__brand" viewBox="0 0 64 40" role="img" aria-label="Mastercard">
        <circle cx="24" cy="20" r="16" fill="#eb001b" />
        <circle cx="40" cy="20" r="16" fill="#f79e1b" />
        <path d="M32 7.2a16 16 0 0 1 0 25.6a16 16 0 0 1 0-25.6z" fill="#ff5f00" />
      </svg>
    );
  if (brand === "amex")
    return (
      <svg className="paycard__brand" viewBox="0 0 64 40" role="img" aria-label="American Express">
        <rect x="2" y="4" width="60" height="32" rx="5" fill="#2e77bb" />
        <text x="32" y="25" textAnchor="middle" fontSize="13" fontWeight="800" fill="#fff" letterSpacing="0.5">
          AMEX
        </text>
      </svg>
    );
  return null;
}

/** The card preview: front with number, name and expiry; back with the security code. */
function Preview({ brand, digits, name, expiry, cvc, flipped }: { brand: Brand; digits: string; name: string; expiry: string; cvc: string; flipped: boolean }) {
  const sizes = brand === "amex" ? [4, 6, 5] : [4, 4, 4, 4];
  const shown = groups(digits.padEnd(sizes.reduce((a, b) => a + b, 0), "•"), brand).slice(0, sizes.length);
  return (
    <div className={`paycard${flipped ? " is-flipped" : ""}`} aria-hidden="true">
      <div className="paycard__inner">
        <div className="paycard__face paycard__front">
          <div className="paycard__top">
            <span className="paycard__chip" />
            <svg className="paycard__wave" viewBox="0 0 24 24">
              <path d="M8 6.5a8 8 0 0 1 0 11M12 4a12 12 0 0 1 0 16M16 1.5a16 16 0 0 1 0 21" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span className="paycard__logo">{brand ? <BrandLogo brand={brand} /> : <span className="paycard__generic">Card</span>}</span>
          </div>
          <p className="paycard__number">
            {shown.map((g, i) => (
              <span key={i}>{g}</span>
            ))}
          </p>
          <div className="paycard__bottom">
            <div>
              <span className="paycard__label">Card holder</span>
              <span className="paycard__value paycard__name">{name.trim() || "Your name"}</span>
            </div>
            <div>
              <span className="paycard__label">Expires</span>
              <span className="paycard__value">{expiry || "MM/YY"}</span>
            </div>
          </div>
        </div>
        <div className="paycard__face paycard__back">
          <span className="paycard__stripe" />
          <div className="paycard__sign">
            <span className="paycard__strip" />
            <span className="paycard__cvc">{cvc || "•".repeat(brand === "amex" ? 4 : 3)}</span>
          </div>
          <p className="paycard__note">Security code</p>
        </div>
      </div>
    </div>
  );
}

/** Test cards from the simulated gateway (server/services): one that is accepted and one that is always declined. */
const TEST_CARDS = [
  { label: "Test card", digits: "4242424242424242" },
  { label: "Declined card", digits: "4000000000000002" },
];

export function CardPayment({ errors }: { errors: Partial<Record<Key, string>> }) {
  const [name, setName] = useState("");
  const [digits, setDigits] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [flipped, setFlipped] = useState(false);
  // Messages appear once the customer has left a field; a field edited after the server answered hides the server's
  // message for it until the next attempt.
  const [touched, setTouched] = useState<Partial<Record<Key, boolean>>>({});
  const [edited, setEdited] = useState<{ for: object; keys: Partial<Record<Key, boolean>> }>({ for: errors, keys: {} });
  const brand = brandOf(digits);
  const values = { name, digits, expiry, cvc };

  const editedNow = edited.for === errors ? edited.keys : {};
  const markEdited = (key: Key) => setEdited({ for: errors, keys: { ...editedNow, [key]: true } });
  const message = (key: Key) => (touched[key] ? problem(key, values, brand) : null) ?? (editedNow[key] ? undefined : errors[key]) ?? undefined;
  const leave = (key: Key) => () => {
    setTouched((t) => ({ ...t, [key]: true }));
    if (key === "cardCvc") setFlipped(false);
  };

  const onNumber = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, "");
    setDigits(raw.slice(0, brandOf(raw) === "amex" ? 15 : 19));
    markEdited("cardNumber");
  };
  const onExpiry = (e: ChangeEvent<HTMLInputElement>) => {
    let d = e.target.value.replace(/\D/g, "").slice(0, 4);
    if (d.length === 1 && Number(d) > 1) d = `0${d}`; // "4" means April: 04
    const deleting = e.target.value.length < expiry.length;
    setExpiry(d.length > 2 || (d.length === 2 && !deleting) ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
    markEdited("cardExpiry");
  };
  const onCvc = (e: ChangeEvent<HTMLInputElement>) => {
    setCvc(e.target.value.replace(/\D/g, "").slice(0, brand === "amex" ? 4 : 3));
    markEdited("cardCvc");
  };
  const fill = (d: string) => {
    setDigits(d);
    setTouched((t) => ({ ...t, cardNumber: true }));
    markEdited("cardNumber");
  };

  return (
    <div className="card-pay">
      <div className="card-pay__layout">
        <div className="card-pay__visual">
          <Preview brand={brand} digits={digits} name={name} expiry={expiry} cvc={cvc} flipped={flipped} />
          <p className="card-pay__note">
            <Lock /> Test mode: no real money is charged. Card details go to the payment gateway only; we never store the number or security code.
          </p>
          <div className="card-pay__tests" aria-label="Test cards">
            {TEST_CARDS.map((t) => (
              <button key={t.digits} type="button" className="card-pay__test" onClick={() => fill(t.digits)}>
                <span>{t.label}</span> {groups(t.digits, "visa").join(" ")}
              </button>
            ))}
          </div>
        </div>

        <div className="card-pay__fields">
          <Field
            label="Name on card"
            name="cardName"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              markEdited("cardName");
            }}
            onBlur={leave("cardName")}
            live={false}
            error={message("cardName")}
            autoComplete="cc-name"
            required
            maxLength={60}
          />
          <div className="card-pay__number">
            <Field
              label="Card number"
              name="cardNumber"
              value={groups(digits, brand).join(" ")}
              onChange={onNumber}
              onBlur={leave("cardNumber")}
              live={false}
              error={message("cardNumber")}
              inputMode="numeric"
              autoComplete="cc-number"
              placeholder="1234 5678 9012 3456"
              required
              maxLength={23}
            />
            <span className={`card-pay__brand${brand ? " is-known" : ""}`} aria-live="polite">
              {brand ? <BrandLogo brand={brand} /> : null}
              <span className="visually-hidden">{brand ? `${BRAND_NAME[brand]} card` : ""}</span>
            </span>
          </div>
          <div className="field-row card-pay__row">
            <Field
              label="Expiry date"
              name="cardExpiry"
              value={expiry}
              onChange={onExpiry}
              onBlur={leave("cardExpiry")}
              live={false}
              error={message("cardExpiry")}
              inputMode="numeric"
              autoComplete="cc-exp"
              placeholder="MM/YY"
              required
              maxLength={5}
            />
            <Field
              label="Security code"
              name="cardCvc"
              value={cvc}
              onChange={onCvc}
              onFocus={() => setFlipped(true)}
              onBlur={leave("cardCvc")}
              live={false}
              error={message("cardCvc")}
              inputMode="numeric"
              autoComplete="cc-csc"
              placeholder={brand === "amex" ? "4 digits" : "3 digits"}
              required
              maxLength={4}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
