import Image from "next/image";
import Link from "next/link";
import { STORE_FACTS } from "@/lib/store-facts";
import { LogoMark, PillLink, Tag } from "@/components/ui/brand";
import { Card, Check, Clock, File, Lock, ShieldCheck, Sparkle, Truck } from "@/components/ui/icons";
import { egp } from "@/lib/format";
import type { Category, StoreInfo } from "@/lib/types";

/* ---------- 3. Category marquee ---------- */
export function CategoryStrip({ categories }: { categories: Category[] }) {
  const card = (c: Category, hidden: boolean) => (
    <Link key={`${c.id}-${hidden}`} href={`/medicine?category=${c.id}`} className="cat-card" tabIndex={hidden ? -1 : undefined} aria-hidden={hidden || undefined}>
      <span className="cat-card__img">
        {c.imageUrl && <Image src={c.imageUrl} alt="" fill sizes="80px" />}
      </span>
      <span>{c.name}</span>
    </Link>
  );
  // ≈40 px per second, like the reference (each card is 260 px wide including the gap).
  const duration = `${Math.round((categories.length * 260) / 40)}s`;
  return (
    <section className="section cats" aria-labelledby="cats-title">
      <div className="wrap">
        <h2 id="cats-title" className="t-sub" data-reveal>
          More than a shelf. A full medicine cabinet.
        </h2>
      </div>
      <div className="marquee" data-reveal>
        <div className="marquee__track" style={{ ["--marquee-duration" as string]: duration }}>
          {categories.map((c) => card(c, false))}
          {categories.map((c) => card(c, true))}
        </div>
      </div>
      <p className="t-caption t-muted mb-0" data-reveal>
        {categories.length} categories, from pain relief to baby care.{" "}
        <Link href="/medicine" className="link-u">
          See everything we stock
        </Link>
      </p>
    </section>
  );
}

/* ---------- 4. Sky section with parallax photo ---------- */
export function SkySection() {
  return (
    <section className="sky" aria-labelledby="sky-title" data-sky>
      <div className="wrap sky__head" data-sky-head>
        <Tag icon={<Sparkle />} tone="glass">
          Care that comes to you
        </Tag>
        <h2 id="sky-title" className="t-sub">
          Good care should not
          <br />
          mean waiting in line
        </h2>
      </div>
      <div className="sky__photo" data-sky-photo>
        <Image src="/images/home/doorstep-delivery.webp" alt="A smiling woman at her front door receiving a pharmacy bag from a courier" fill sizes="(max-width: 1100px) 100vw, 1100px" />
      </div>
      <p className="sky__caption">Order in minutes, then follow every step live</p>
    </section>
  );
}

/* ---------- 5. Bento cards ---------- */
export function Bento({ store }: { store: StoreInfo }) {
  return (
    <div className="wrap">
      <div className="bento">
        <article className="bento__card bento__card--lavender" data-reveal>
          <div className="bento__big">100%</div>
          <div className="bento__spill">
            <Image src="/images/home/bento-spill.jpg" alt="" fill sizes="(max-width: 991px) 70vw, 280px" />
          </div>
          <p>of prescription orders are read by a pharmacist before they ship. If something is missing, we tell you why.</p>
        </article>
        <article className="bento__card bento__card--cream" data-reveal>
          <h3 className="t-card">Stock you can see</h3>
          <p>Every product shows live stock, so you know before you order. Up to {store.delivery.maxQtyPerProduct} of each item per order.</p>
          <div className="bento__hold">
            <Image src="/images/home/stockroom.webp" alt="Pharmacy shelves stocked with boxes of medicine" fill sizes="(max-width: 991px) 100vw, 400px" />
          </div>
        </article>
        <article className="bento__card bento__card--mist" data-reveal data-chat>
          <h3 className="t-card">Updates as they happen</h3>
          <p>Your order page changes the moment we confirm, pack or send it. No refreshing.</p>
          <div className="bento__chat" aria-hidden="true">
            <div className="bubble" data-bubble>
              Your prescription was approved ✓
            </div>
            <div className="bubble" data-bubble>
              Order OMS-2026-000128 is on its way
            </div>
            <div className="bubble bubble--dots" data-bubble>
              <span className="typing">
                <i />
                <i />
                <i />
              </span>
            </div>
            <div className="bento__avatar" data-bubble>
              <Image src="/images/home/hero-3.jpg" alt="" fill sizes="36px" />
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}

/* ---------- 6. Delivery slab (the reference's store locations, without inventing branches) ---------- */
export function Places({ store }: { store: StoreInfo }) {
  const d = store.delivery;
  return (
    <section className="slab slab--ink places" id="delivery" aria-labelledby="places-title">
      <h2 id="places-title" className="t-section" data-reveal>
        Wherever you are,
        <br />
        we bring it over
      </h2>
      <div className="places__grid">
        <article className="place" data-reveal>
          <div className="place__img">
            <Image src="/images/home/hero-2.jpg" alt="A pharmacist explaining a medicine to a customer" fill sizes="(max-width: 991px) 100vw, 380px" />
          </div>
          <div className="place__body">
            <h3 className="t-card">Checked first</h3>
            <ul>
              <li>
                <ShieldCheck /> Prescription items wait until the prescription is approved
              </li>
              <li>
                <Clock /> Delivery hours: {STORE_FACTS.deliveryHours}
              </li>
            </ul>
            <div className="place__actions">
              <PillLink href="/prescriptions" size="sm">
                How it works
              </PillLink>
            </div>
          </div>
        </article>
        <article className="place" data-reveal>
          <div className="place__img">
            <Image src="/images/home/counter-packing.webp" alt="A pharmacist packing a customer's order into a paper bag" fill sizes="(max-width: 991px) 100vw, 380px" className="place__photo--packing" />
          </div>
          <div className="place__body">
            <h3 className="t-card">{egp(d.fee)} delivery</h3>
            <ul>
              <li>
                <Truck /> Free on orders from {egp(d.freeFrom)}
              </li>
              <li>
                <Check /> Areas we cover: {STORE_FACTS.deliveryAreas}
              </li>
            </ul>
            <div className="place__actions">
              <PillLink href="/medicine" size="sm">
                Start shopping
              </PillLink>
            </div>
          </div>
        </article>
        <article className="place" data-reveal>
          <div className="place__img">
            <Image src="/images/home/checkout-scan.webp" alt="A medicine box being scanned at the pharmacy till" fill sizes="(max-width: 991px) 100vw, 380px" />
          </div>
          <div className="place__body">
            <h3 className="t-card">Pay your way</h3>
            <ul>
              <li>
                <Card /> Card or cash on delivery{store.paymentTestMode ? " (card runs in test mode)" : ""}
              </li>
              <li>
                <Check /> Cancel any time before it ships
              </li>
            </ul>
            <div className="place__actions">
              <PillLink href="/orders" size="sm">
                Your orders
              </PillLink>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}

/* ---------- 7. Prescription steps ---------- */
export function Steps() {
  return (
    <section className="section" aria-labelledby="steps-title" id="how-it-works">
      <div className="wrap steps">
        <div className="steps__photo" data-reveal>
          <Image src="/images/home/steps-paper.jpg" alt="Paper forms and a pen on a wooden table" fill sizes="(max-width: 991px) 100vw, 560px" />
        </div>
        <div>
          <div data-reveal>
            <Tag icon={<File />}>Skip the queue</Tag>
          </div>
          <h2 id="steps-title" className="t-section mt-3" data-reveal>
            Upload your prescription.
            <br />
            We take it from there.
          </h2>
          <ol className="steps__list">
            <li data-reveal>
              <b>01</b>
              <div>
                <h3>Add it and upload</h3>
                <p>Put the medicine in your cart and attach a photo or PDF of the prescription at checkout. It is encrypted the moment it arrives.</p>
              </div>
            </li>
            <li data-reveal>
              <b>02</b>
              <div>
                <h3>We check it</h3>
                <p>Our AI prescription check reads it, then approves your order or tells you exactly what is missing. A pharmacist looks at anything unclear.</p>
              </div>
            </li>
            <li data-reveal>
              <b>03</b>
              <div>
                <h3>Packed and on its way</h3>
                <p>We pack your order and you follow it live, from confirmed to delivered.</p>
              </div>
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}

/* ---------- 8. Questions wall (the reference shows reviews; we do not invent reviews) ---------- */
export function Faq({ store }: { store: StoreInfo }) {
  const d = store.delivery;
  const items: Array<[string, string]> = [
    ["How much is delivery?", `${egp(d.fee)} per order, and free once your order reaches ${egp(d.freeFrom)}.`],
    ["Do I need a prescription?", "Only for medicines marked “Prescription”. Attach a JPG, PNG or PDF (up to 5 MB) at checkout."],
    ["Who can see my prescription?", "Only our pharmacists. Files are encrypted when you upload them and never appear on a public page."],
    ["Can I cancel an order?", "Yes, as long as it has not shipped. Card payments are refunded to the same card."],
    ["How can I pay?", `By card or cash on delivery.${store.paymentTestMode ? " In this version card payments run in test mode." : ""}`],
    ["Is there a limit per item?", `You can order up to ${d.maxQtyPerProduct} of each product, so there is enough for everyone.`],
    ["What if my prescription is not accepted?", "The pharmacist writes the reason on your order page and in an e-mail, and any card payment is refunded."],
    ["How do I follow my order?", "Open it from “Your orders”. The status updates live as it moves from confirmed to shipped to delivered."],
    ["Is the stock shown real?", "Yes. It comes straight from our inventory, and items that run out cannot be ordered."],
  ];
  return (
    <section className="section faq" aria-labelledby="faq-title">
      <div className="wrap">
        <h2 id="faq-title" className="t-section" data-reveal>
          Questions, answered
          <br />
          before you ask
        </h2>
        <div className="mt-3" data-reveal>
          <Tag icon={<Lock />} tone="sky">
            Straight from how our pharmacy works
          </Tag>
        </div>
        <div className="faq__wall">
          {items.map(([q, a]) => (
            <article className="faq__item" key={q} data-reveal>
              <h3>{q}</h3>
              <p>{a}</p>
            </article>
          ))}
        </div>
        <div className="faq__foot" data-reveal>
          <span>Still unsure? Our team is happy to help.</span>
          <PillLink href="#contact">Contact us</PillLink>
        </div>
      </div>
    </section>
  );
}

/* ---------- 9. Delivery call to action ---------- */
export function DeliveryCta() {
  return (
    <section className="slab cta" aria-labelledby="cta-title">
      <Image src="/images/home/cta-bag.jpg" alt="" fill sizes="100vw" />
      <div className="cta__card" data-reveal>
        <span className="logo" aria-hidden="true">
          <LogoMark />
        </span>
        <h2 id="cta-title" className="t-sub">
          Rather stay in today?
        </h2>
        <p>Medicines and daily care, brought to your door.</p>
        <div className="cta__img">
          <Image src="/images/home/blister-packs.webp" alt="" fill sizes="300px" />
        </div>
        <PillLink href="/medicine" className="w-100 justify-content-between">
          Start shopping
        </PillLink>
      </div>
    </section>
  );
}
