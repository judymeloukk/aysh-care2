import { Hero } from "@/components/home/hero";
import { HomeMotion } from "@/components/home/home-motion";
import { Bento, CategoryStrip, DeliveryCta, Faq, Places, SkySection, Steps } from "@/components/home/sections";
import { serverGet } from "@/lib/server-api";
import type { Category, StoreInfo } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [store, cats] = await Promise.all([serverGet<StoreInfo>("/store"), serverGet<{ items: Category[] }>("/categories")]);
  return (
    <HomeMotion>
      <Hero store={store} />
      <CategoryStrip categories={cats.items} />
      <SkySection />
      <Bento store={store} />
      <Places store={store} />
      <Steps />
      <Faq store={store} />
      <DeliveryCta />
    </HomeMotion>
  );
}
