import type { Metadata } from "next";
import { PageBody, PageHead } from "@/components/site/page-head";
import { PillLink } from "@/components/ui/brand";
import { File, Lock, ShieldCheck, Truck } from "@/components/ui/icons";

export const metadata: Metadata = { title: "Prescriptions" };

const STEPS = [
  { icon: <File />, title: "Add your medicine to the cart", text: "Prescription-only medicines carry a Prescription label in the shop." },
  { icon: <Lock />, title: "Upload the prescription at checkout", text: "A clear photo or scan: JPG, PNG or PDF up to 5 MB. It is stored encrypted. Our AI prescription check reads it, and only our pharmacists can open it." },
  { icon: <ShieldCheck />, title: "We check it", text: "Our AI prescription check reads it and approves the order or tells you what is missing; anything unclear goes to a pharmacist. If something is missing we tell you why, and a card payment is refunded." },
  { icon: <Truck />, title: "We deliver", text: "Follow every step live on your order page." },
];

/** How prescription orders work (UC-06 alternative flow, SD-07, SD-08). */
export default function PrescriptionsPage() {
  return (
    <>
      <PageHead eyebrow="Prescriptions" title="Order prescription medicine safely" />
      <PageBody narrow>
        <ol className="rx-steps">
          {STEPS.map((s, i) => (
            <li key={s.title} className="panel">
              <span className="rx-steps__icon">{s.icon}</span>
              <div>
                <p className="t-caption t-muted">Step {i + 1}</p>
                <h2 className="t-card">{s.title}</h2>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="t-caption t-muted">We never dispense prescription-only medicine without a valid, checked prescription.</p>
        <PillLink href="/medicine?rx=1">See prescription medicines</PillLink>
      </PageBody>
    </>
  );
}
