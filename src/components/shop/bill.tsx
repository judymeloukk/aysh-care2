import { egp } from "@/lib/format";
import type { CartView } from "@/lib/types";

/** The bill (FR-031..FR-033): subtotal, delivery fee or free delivery, total. */
export function Bill({ bill }: { bill: CartView["bill"] }) {
  const missing = Number(bill.freeFrom) - Number(bill.subtotal);
  return (
    <dl className="bill">
      <div>
        <dt>Subtotal</dt>
        <dd>{egp(bill.subtotal)}</dd>
      </div>
      <div>
        <dt>Delivery</dt>
        <dd>{bill.freeDelivery ? "Free" : egp(bill.deliveryFee)}</dd>
      </div>
      <div className="bill__total">
        <dt>Total</dt>
        <dd>{egp(bill.total)}</dd>
      </div>
      {!bill.freeDelivery && missing > 0 && Number(bill.subtotal) > 0 && (
        <p className="bill__hint">Add {egp(missing.toFixed(2))} more for free delivery.</p>
      )}
    </dl>
  );
}
