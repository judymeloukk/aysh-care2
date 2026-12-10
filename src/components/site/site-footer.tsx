import Link from "next/link";
import { STORE_FACTS } from "@/lib/store-facts";
import { Logo, LogoMark } from "@/components/ui/brand";
import { Chat, Lock, Mail, Phone, ShieldCheck, Truck } from "@/components/ui/icons";

/** Dark footer slab with the giant clipped wordmark (reference section 10). */
export function SiteFooter() {
  return (
    <footer className="slab slab--ink site-footer" id="contact">
      <div className="site-footer__cols">
        <div className="site-footer__brand">
          <Logo />
          <p className="t-caption t-muted-on-ink mt-3 mb-0" style={{ maxWidth: 300 }}>
            An online pharmacy for everyday medicines and prescriptions. Every prescription order is checked by a pharmacist before it
            leaves us.
          </p>
          <div className="site-footer__chips">
            <span>
              <ShieldCheck /> Pharmacist-checked
            </span>
            <span>
              <Lock /> Encrypted uploads
            </span>
            <span>
              <Truck /> Tracked delivery
            </span>
          </div>
        </div>
        <div>
          <h2>Shop</h2>
          <ul>
            <li>
              <Link href="/medicine">All medicines</Link>
            </li>
            <li>
              <Link href="/prescriptions">Prescriptions</Link>
            </li>
            <li>
              <Link href="/#delivery">Delivery</Link>
            </li>
            <li>
              <Link href="/cart">Cart</Link>
            </li>
          </ul>
        </div>
        <div>
          <h2>Account</h2>
          <ul>
            <li>
              <Link href="/login">Log in</Link>
            </li>
            <li>
              <Link href="/register">Create an account</Link>
            </li>
            <li>
              <Link href="/orders">Your orders</Link>
            </li>
            <li>
              Licence no. {STORE_FACTS.licenceNumber}
            </li>
          </ul>
        </div>
        <div>
          <h2>Reach us</h2>
          <ul>
            <li>
              <Phone /> <a href={`tel:${STORE_FACTS.phoneLink}`}>{STORE_FACTS.phone}</a>
            </li>
            <li>
              <Chat /> <a href={`https://wa.me/${STORE_FACTS.whatsappLink}`}>WhatsApp {STORE_FACTS.whatsapp}</a>
            </li>
            <li>
              <Mail /> <a href={`mailto:${STORE_FACTS.email}`}>{STORE_FACTS.email}</a>
            </li>
          </ul>
        </div>
      </div>
      <div className="site-footer__legal">
        <p>
          The information on this site is general and is not medical advice. Prescription-only medicines are dispensed only against a
          valid prescription that our pharmacist has checked. Ask a doctor or pharmacist before you start, stop or change a medicine.
          Prices and stock can change.
        </p>
        <p className="mb-0">
          Aysh Care, a student project ({new Date().getFullYear()}). Photos from Unsplash and the team, see <Link href="/credits">credits</Link>.
        </p>
      </div>
      <div className="site-footer__mark" aria-hidden="true">
        <LogoMark />
        <span>Aysh Care</span>
      </div>
    </footer>
  );
}
