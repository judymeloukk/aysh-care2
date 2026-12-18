/**
 * Pharmacist co-pilot: a second pair of eyes on each order before the pharmacist confirms it. It checks, by rules
 * over the drug data in domain/drug-knowledge.ts (no AI model):
 *   1. drug interactions between the medicines in the order, and with what the customer bought in the last 30 days;
 *   2. the same active ingredient twice (for example paracetamol in Panadol and in Congestal);
 *   3. allergies and long-term conditions the customer declared in their account;
 * and, for a medicine in the order that is now out of stock or running low, finds the same medicine (same ingredients
 * and strength) in stock, so the pharmacist can offer it.
 * The pharmacist still decides; "no findings" only means none of these rules matched.
 */
import { db } from "../db";
import { storeToday } from "../repositories/product.repository";
import {
  ALLERGY_GROUPS,
  CONDITION_RULES,
  CONDITIONS,
  DUPLICATE_SOURCE,
  INTERACTIONS,
  isAllergyKey,
  isConditionKey,
  isLocalForm,
  sameMedicine,
  type Severity,
  type Source,
} from "../domain/drug-knowledge";

export const HISTORY_DAYS = 30;

export interface CopilotFinding {
  kind: "INTERACTION" | "DUPLICATE" | "ALLERGY" | "CONDITION";
  severity: Severity;
  title: string;
  message: string;
  advice: string;
  /** Set when the other medicine comes from an earlier order. */
  earlierOrder: { id: number; orderNumber: string; orderDate: Date } | null;
  source: Source | null;
}

export interface CopilotReport {
  findings: CopilotFinding[];
  checked: string[];
  /** Products in the order without drug data, so nothing was checked for them. */
  notChecked: string[];
  allergies: string[];
  conditions: string[];
  historyDays: number;
  earlierMedicines: number;
  /** Medicines in this order that are out of stock or low now, with the same medicine in stock. */
  alternatives: { productId: number; name: string; inStock: number; options: Alternative[] }[];
}

export interface Alternative {
  id: number;
  name: string;
  manufacturer: string | null;
  strength: string | null;
  price: string;
  imageUrl: string | null;
  inStock: number;
}

interface Med {
  productId: number;
  name: string;
  ingredients: string[];
  local: boolean;
  from: { id: number; orderNumber: string; orderDate: Date } | null;
}

const RANK: Record<Severity, number> = { MAJOR: 0, MODERATE: 1, INFO: 2 };
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
const productSelect = { id: true, name: true, activeIngredients: true, dosageForm: true } as const;

function toMed(p: { id: number; name: string; activeIngredients: string[]; dosageForm: string | null }, from: Med["from"]): Med {
  return { productId: p.id, name: p.name, ingredients: p.activeIngredients, local: isLocalForm(p.dosageForm), from };
}

function pairFindings(x: Med, y: Med): CopilotFinding[] {
  const out: CopilotFinding[] = [];
  const earlierOrder = x.from ?? y.from;
  const title = earlierOrder ? `${x.name} + ${y.name} (bought in ${earlierOrder.orderNumber})` : `${x.name} + ${y.name}`;
  const shared = x.ingredients.filter((i) => y.ingredients.includes(i));
  if (shared.length && x.productId !== y.productId) {
    const oneLocal = x.local || y.local;
    out.push({
      kind: "DUPLICATE",
      severity: oneLocal ? "INFO" : "MODERATE",
      title,
      message: `Both contain ${list(shared)}. Taken together the customer gets a double dose of ${list(shared)}.`,
      advice: oneLocal
        ? "One of them is used on the skin or in the nose, so the risk is lower; check that the customer knows how to use each."
        : `Check that the customer does not take both at the same time, or supply only one.`,
      earlierOrder,
      source: shared.includes("paracetamol") ? DUPLICATE_SOURCE : null,
    });
  }
  for (const rule of INTERACTIONS) {
    if (rule.systemicOnly && (x.local || y.local)) continue;
    const hit = (m: Med, group: string[]) => m.ingredients.some((i) => group.includes(i));
    if (!((hit(x, rule.a) && hit(y, rule.b)) || (hit(y, rule.a) && hit(x, rule.b)))) continue;
    if (rule.a === rule.b && shared.some((i) => rule.a.includes(i))) continue; // the same NSAID twice: the duplicate covers it
    out.push({ kind: "INTERACTION", severity: rule.severity, title, message: rule.message, advice: rule.advice, earlierOrder, source: rule.source });
  }
  return out;
}

export class CopilotService {
  async report(orderId: number): Promise<CopilotReport | null> {
    const order = await db().order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        orderDate: true,
        userId: true,
        user: { select: { allergies: true, conditions: true } },
        items: {
          orderBy: { id: "asc" },
          select: { product: { select: { ...productSelect, inventory: { select: { quantityInStock: true, reorderLevel: true } } } } },
        },
      },
    });
    if (!order) return null;

    const since = new Date(order.orderDate.getTime() - HISTORY_DAYS * 86_400_000);
    const earlier = await db().order.findMany({
      where: { userId: order.userId, id: { not: order.id }, status: { not: "CANCELLED" }, orderDate: { gte: since, lte: order.orderDate } },
      orderBy: { orderDate: "desc" },
      select: { id: true, orderNumber: true, orderDate: true, items: { select: { product: { select: productSelect } } } },
    });

    const current = order.items.map((i) => toMed(i.product, null));
    const withData = current.filter((m) => m.ingredients.length > 0);
    const past: Med[] = [];
    const seen = new Set(current.map((m) => m.productId));
    for (const o of earlier) {
      for (const i of o.items) {
        if (!i.product.activeIngredients.length || seen.has(i.product.id)) continue; // a repeat purchase is not a new risk
        seen.add(i.product.id);
        past.push(toMed(i.product, { id: o.id, orderNumber: o.orderNumber, orderDate: o.orderDate }));
      }
    }

    const findings: CopilotFinding[] = [];
    for (let i = 0; i < withData.length; i++) {
      for (let j = i + 1; j < withData.length; j++) findings.push(...pairFindings(withData[i], withData[j]));
      for (const p of past) findings.push(...pairFindings(withData[i], p));
    }

    const allergyKeys = order.user.allergies.filter(isAllergyKey);
    for (const key of allergyKeys) {
      const group = ALLERGY_GROUPS[key];
      for (const m of withData) {
        const hit = m.ingredients.filter((i) => (group.ingredients as readonly string[]).includes(i));
        if (!hit.length) continue;
        findings.push({
          kind: "ALLERGY",
          severity: "MAJOR",
          title: `${m.name}: customer allergy`,
          message: `The customer said in their account that they are allergic to ${group.label.toLowerCase()}. ${m.name} contains ${list(hit)}.`,
          advice: "Do not supply it before speaking to the customer (and the prescriber, for a prescription medicine).",
          earlierOrder: null,
          source: null,
        });
      }
    }

    const conditionKeys = order.user.conditions.filter(isConditionKey);
    for (const m of withData) {
      for (const rule of CONDITION_RULES) {
        if (!m.ingredients.includes(rule.ingredient) || (m.local && rule.ingredient !== "pseudoephedrine")) continue;
        const hits = conditionKeys.filter((k) => rule.conditions.includes(k));
        if (!hits.length) continue;
        const labels = hits.map((k) => CONDITIONS[k].toLowerCase());
        findings.push({
          kind: "CONDITION",
          severity: hits.some((k) => rule.serious.includes(k)) ? "MAJOR" : "MODERATE",
          title: `${m.name}: customer's ${list(labels)}`,
          message: `The customer said in their account that they have ${list(labels)}. The NHS lists ${list(labels)} among the reasons to check before taking ${rule.ingredient}.`,
          advice: "Ask the customer about it before supplying. Offer another option or refer them to their doctor if it is not suitable.",
          earlierOrder: null,
          source: rule.source,
        });
      }
    }

    findings.sort((a, b) => RANK[a.severity] - RANK[b.severity]);

    const alternatives: CopilotReport["alternatives"] = [];
    for (const i of order.items) {
      const inv = i.product.inventory;
      if (!inv || !i.product.activeIngredients.length || inv.quantityInStock > inv.reorderLevel) continue;
      const options = await this.alternatives(i.product.id);
      if (options.length) alternatives.push({ productId: i.product.id, name: i.product.name, inStock: inv.quantityInStock, options });
    }
    return {
      findings,
      checked: withData.map((m) => m.name),
      notChecked: current.filter((m) => !m.ingredients.length).map((m) => m.name),
      allergies: allergyKeys.map((k) => ALLERGY_GROUPS[k].label),
      conditions: conditionKeys.map((k) => CONDITIONS[k]),
      historyDays: HISTORY_DAYS,
      earlierMedicines: past.length,
      alternatives,
    };
  }

  /** Active products with the same ingredients and strength that are in stock (for an out-of-stock product). */
  async alternatives(productId: number): Promise<Alternative[]> {
    const product = await db().product.findUnique({ where: { id: productId }, select: { id: true, activeIngredients: true, strength: true } });
    if (!product || !product.activeIngredients.length) return [];
    const candidates = await db().product.findMany({
      where: { id: { not: product.id }, isActive: true, activeIngredients: { hasEvery: product.activeIngredients }, inventory: { quantityInStock: { gt: 0 }, OR: [{ expiryDate: null }, { expiryDate: { gte: storeToday() } }] } },
      select: { id: true, name: true, manufacturer: true, strength: true, price: true, imageUrl: true, activeIngredients: true, inventory: { select: { quantityInStock: true } } },
      // No row limit here: the strength is compared after normalising ("10 mg" = "10mg"), so a limit taken before that
      // check could drop the only match when many products share the ingredient. The cheapest 4 matches are kept below.
      orderBy: { price: "asc" },
    });
    return candidates
      .filter((c) => sameMedicine({ ingredients: product.activeIngredients, strength: product.strength }, { ingredients: c.activeIngredients, strength: c.strength }))
      .slice(0, 4)
      .map((c) => ({ id: c.id, name: c.name, manufacturer: c.manufacturer, strength: c.strength, price: c.price.toFixed(2), imageUrl: c.imageUrl, inStock: c.inventory?.quantityInStock ?? 0 }));
  }
}
