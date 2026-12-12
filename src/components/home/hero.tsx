import Image from "next/image";
import { PillLink, Tag } from "@/components/ui/brand";
import { ShieldCheck } from "@/components/ui/icons";
import { SiteNav } from "@/components/site/site-nav";
import type { StoreInfo } from "@/lib/types";
import { egp } from "@/lib/format";
import { HeroSlides } from "./hero-slides";

/** Dark rounded hero slab: nav inside, copy left, photo collage right, live stats last (reference sections 1–2). */
export function Hero({ store }: { store: StoreInfo }) {
  return (
    <header className="slab slab--ink hero">
      <SiteNav />
      <div className="hero__grid">
        <div className="hero__copy">
          <div data-hero="text">
            <Tag icon={<ShieldCheck />}>A pharmacist checks every prescription</Tag>
          </div>
          <h1 className="t-hero">
            <span className="d-block" data-hero="text">
              Everyday medicine,
            </span>
            <span className="d-block" data-hero="text">
              checked with care,
            </span>
            <span className="d-block" data-hero="text">
              at your door.
            </span>
          </h1>
          <p data-hero="text">
            Choose from {store.stats.products} medicines and daily care essentials. Upload a prescription and we check it before
            anything ships.
          </p>
          <div className="hero__actions" data-hero="text">
            <PillLink href="/prescriptions" variant="light">
              Send a prescription
            </PillLink>
            <PillLink href="/medicine" variant="ghost">
              Browse the shop
            </PillLink>
          </div>
        </div>

        <div className="hero__collage">
          <div className="hero__tile hero__tile--wide" data-hero="tile">
            <HeroSlides />
          </div>
          <div className="hero__tile hero__tile--sky" data-hero="tile">
            <Image src="/images/home/tile-hand.jpg" alt="Colourful capsules resting in an open palm" fill sizes="(max-width: 991px) 50vw, 270px" />
          </div>
          <div className="hero__tile" data-hero="tile">
            <Image src="/images/home/capsules-blue.webp" alt="Navy and white capsules with round tablets on a pale blue surface" fill sizes="(max-width: 991px) 50vw, 270px" />
          </div>
          <div className="hero__stats">
            <div className="hero__stat" data-hero="stat">
              <strong>{store.stats.products}</strong>
              <span>medicines across {store.stats.categories} categories</span>
            </div>
            <div className="hero__stat hero__stat--sky" data-hero="stat">
              <strong>{egp(store.delivery.freeFrom)}</strong>
              <span>and up ships free</span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
