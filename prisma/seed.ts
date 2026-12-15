/**
 * Demo data (npm run db:seed). Ported from the Flask seed.py: the same 9 categories and 26 of its medicines (plus a generic fexofenadine) commonly sold
 * in Egypt, plus a six-product medicube skin care line that is sold only from the /skin-care page. Brand names belong to
 * their owners and are used only to make the demo realistic; descriptions are short neutral texts written for this
 * project, not medical advice. Prices and stock are DEMO values.
 *
 * Also creates one demo account per role (web capstone: "test credentials for all three user roles") and, for the
 * dashboard charts, SAMPLE orders spread over the last 30 days for the demo customers. All of it is sample data.
 *
 * Refuses to run when the catalogue already has products, so it can never overwrite real data.
 */
import "dotenv/config";
import { db, disconnect } from "../server/db";
import { ProductAdminService } from "../server/services/product-admin.service";
import { AccountService } from "../server/services/account.service";
import { formatOrderNumber } from "../server/domain/rules";
import { PRODUCT_DRUG_DATA } from "../server/domain/drug-knowledge";

export const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "AyshDemo2026";
export const DEMO_USERS = [
  { role: "ADMIN" as const, fullName: "Aysh Admin", email: "admin@ayshcare.test", phone: "+20 100 000 0001" },
  { role: "PHARMACIST" as const, fullName: "Dr. Mona Pharmacist", email: "pharmacist@ayshcare.test", phone: "+20 100 000 0002" },
  { role: "CUSTOMER" as const, fullName: "Demo Customer", email: "customer@ayshcare.test", phone: "+20 100 000 0003" },
];

const IMG = (file: string) => `/images/catalog/${file}`;

const CATEGORIES: Array<[string, string, string]> = [
  ["Pain & Fever", "Pain relievers and fever reducers: tablets, syrups and gels.", IMG("pain-fever.jpg")],
  ["Cold & Flu", "Relief for colds, blocked noses and sore throats.", IMG("cold-flu.jpg")],
  ["Allergy", "Antihistamines for hay fever and allergies.", IMG("allergy.jpg")],
  ["Stomach & Digestion", "Heartburn, colic and digestive care.", IMG("stomach.jpg")],
  ["Antibiotics", "Prescription-only medicines; the pharmacist checks your prescription before dispatch.", IMG("antibiotics.jpg")],
  ["Chronic Care", "Diabetes, blood pressure and cholesterol medicines (prescription only).", IMG("chronic.jpg")],
  ["Vitamins & Supplements", "Daily vitamins, minerals and calcium.", IMG("vitamins.jpg")],
  ["Skin Care", "Creams and ointments for skin and wound care.", IMG("skin.jpg")],
  ["Baby & Mother", "Gentle care for babies and young children.", IMG("baby.jpg")],
  // Sold only from the /skin-care page; the API keeps this category out of the medicine catalogue (SKIN_CARE_LINE).
  ["Skin Care Collection", "Medicube creams, serums, cleansers and masks.", "/images/products/skin-care/collagen-jelly-cream.webp"],
];

const LEAFLET = "Read the leaflet before use and follow your doctor's or pharmacist's advice.";
const RX = "Prescription only: upload your prescription at checkout; our pharmacist checks it before dispatch.";
const SKIN_CARE = "Read the label before use and patch-test on a small area first.";

// [category, name, manufacturer, dosage form, price, stock, reorder level, Rx, months to expiry, description]
type Row = [string, string, string, string, string, number, number, boolean, number, string];
const PRODUCTS: Row[] = [
  ["Pain & Fever", "Panadol 500 mg", "GSK", "Tablet", "42.00", 140, 20, false, 24, "Paracetamol 500 mg tablets for headache, body aches and fever. " + LEAFLET],
  ["Pain & Fever", "Panadol Extra", "GSK", "Tablet", "58.00", 90, 20, false, 24, "Paracetamol 500 mg with caffeine 65 mg. " + LEAFLET],
  ["Pain & Fever", "Brufen 400 mg", "Abbott", "Tablet", "46.50", 70, 15, false, 24, "Ibuprofen 400 mg film-coated tablets, an anti-inflammatory pain reliever. Take with food. " + LEAFLET],
  ["Pain & Fever", "Cataflam 50 mg", "Novartis", "Tablet", "64.00", 55, 15, false, 24, "Diclofenac potassium 50 mg tablets for pain and inflammation. " + LEAFLET],
  ["Pain & Fever", "Voltaren Emulgel 1%", "Haleon", "Gel", "89.00", 8, 10, false, 24, "Diclofenac gel applied to the skin over painful muscles and joints. " + LEAFLET],
  ["Cold & Flu", "Congestal", "SEDICO", "Tablet", "36.00", 110, 20, false, 18, "Paracetamol, pseudoephedrine and chlorpheniramine for cold and flu symptoms. May cause drowsiness. " + LEAFLET],
  ["Cold & Flu", "Otrivin 0.1% Nasal Spray", "Haleon", "Nasal spray", "52.00", 45, 10, false, 24, "Xylometazoline nasal spray for a blocked nose. Do not use for more than 7 days. " + LEAFLET],
  ["Allergy", "Claritine 10 mg", "Bayer", "Tablet", "79.00", 40, 10, false, 24, "Loratadine 10 mg tablets, a non-drowsy antihistamine. " + LEAFLET],
  ["Allergy", "Telfast 120 mg", "Sanofi", "Tablet", "98.00", 0, 10, false, 24, "Fexofenadine 120 mg tablets for seasonal allergy symptoms. " + LEAFLET],
  ["Allergy", "Fexofenadine 120 mg", "Generic", "Tablet", "72.00", 60, 10, false, 24, "Fexofenadine 120 mg tablets for seasonal allergy symptoms, the same active ingredient and strength as Telfast 120 mg. " + LEAFLET],
  ["Stomach & Digestion", "Antinal 200 mg", "Amoun", "Capsule", "33.00", 95, 20, false, 24, "Nifuroxazide 200 mg capsules, an intestinal anti-infective for diarrhoea. Drink plenty of fluids. " + LEAFLET],
  ["Stomach & Digestion", "Gaviscon Peppermint Liquid", "Reckitt", "Oral suspension", "85.00", 35, 10, false, 18, "Sodium alginate liquid that forms a protective layer against heartburn and reflux. " + LEAFLET],
  ["Stomach & Digestion", "Buscopan 10 mg", "Sanofi", "Tablet", "44.00", 65, 15, false, 24, "Hyoscine butylbromide 10 mg tablets for stomach cramps and colic. " + LEAFLET],
  ["Stomach & Digestion", "Nexium 40 mg", "AstraZeneca", "Tablet", "210.00", 30, 8, true, 24, "Esomeprazole 40 mg gastro-resistant tablets that reduce stomach acid. " + RX],
  ["Antibiotics", "Augmentin 1 g", "GSK", "Tablet", "135.00", 40, 10, true, 24, "Amoxicillin with clavulanic acid, a broad-spectrum antibiotic. Complete the full course. " + RX],
  ["Antibiotics", "Flagyl 500 mg", "Sanofi", "Tablet", "28.00", 50, 10, true, 24, "Metronidazole 500 mg tablets for certain bacterial and parasitic infections. Avoid alcohol. " + RX],
  ["Antibiotics", "Ciprobay 500 mg", "Bayer", "Tablet", "120.00", 6, 8, true, 24, "Ciprofloxacin 500 mg tablets, a fluoroquinolone antibiotic. " + RX],
  ["Chronic Care", "Glucophage 500 mg", "Merck", "Tablet", "38.00", 120, 20, true, 24, "Metformin 500 mg tablets for type 2 diabetes. Take with meals. " + RX],
  ["Chronic Care", "Concor 5 mg", "Merck", "Tablet", "72.00", 70, 15, true, 24, "Bisoprolol 5 mg tablets for high blood pressure and heart conditions. " + RX],
  ["Vitamins & Supplements", "Centrum Adults", "Haleon", "Tablet", "320.00", 40, 10, false, 24, "Daily multivitamin and multimineral tablets. Food supplements do not replace a varied diet. " + LEAFLET],
  ["Vitamins & Supplements", "Redoxon Vitamin C 1000 mg", "Bayer", "Effervescent tablet", "95.00", 75, 15, false, 18, "Vitamin C 1000 mg effervescent tablets dissolved in water. " + LEAFLET],
  ["Skin Care", "Bepanthen Ointment 5%", "Bayer", "Ointment", "68.00", 60, 10, false, 24, "Dexpanthenol ointment for dry, chapped skin and nappy care. " + LEAFLET],
  ["Skin Care", "Daktarin Cream 2%", "Janssen", "Cream", "47.00", 40, 10, false, 24, "Miconazole 2% cream for fungal skin infections. " + LEAFLET],
  ["Skin Care", "Fucidin Cream 2%", "LEO Pharma", "Cream", "78.00", 30, 8, true, 24, "Fusidic acid 2% cream, an antibiotic for skin infections. " + RX],
  ["Baby & Mother", "Sudocrem 125 g", "Teva", "Cream", "175.00", 35, 8, false, 24, "Zinc oxide cream for nappy rash and minor skin irritation. " + LEAFLET],
  ["Baby & Mother", "Daktarin Oral Gel", "Janssen", "Oral gel", "55.00", 25, 8, false, 18, "Miconazole oral gel for oral thrush. Ask the pharmacist before using it for infants. " + LEAFLET],
  ["Baby & Mother", "Johnson's Baby Shampoo 300 ml", "Kenvue", "Shampoo", "140.00", 50, 10, false, 36, "Mild, no-more-tears baby shampoo."],
  ["Skin Care", "Star Pimple Patches", "Aysh Care", "Patch", "95.00", 80, 15, false, 36, "Star-shaped patches that cover pimples and help you stop touching them. Apply to clean, dry skin. Not for broken skin."],
  ["Skin Care Collection", "Medicube Collagen Jelly Cream", "medicube", "Cream", "1650.00", 30, 5, false, 30, "Bouncy jelly cream with collagen, soluble collagen and hydrolysed collagen. 110 ml. " + SKIN_CARE],
  ["Skin Care Collection", "Medicube Red Succinic Acid Serum", "medicube", "Serum", "1250.00", 25, 5, false, 30, "Serum with succinic acid (10,000 ppm) and niacinamide (50,000 ppm). 30 ml. " + SKIN_CARE],
  ["Skin Care Collection", "Medicube Hyaluronic Ceramide Jelly Cream", "medicube", "Cream", "1350.00", 30, 5, false, 30, "Jelly cream with 10 types of hyaluronic acid, ceramide and 2% niacinamide. 50 ml. " + SKIN_CARE],
  ["Skin Care Collection", "Medicube Collagen Night Wrapping Mask", "medicube", "Mask", "1450.00", 20, 5, false, 30, "Overnight mask with collagen extract, niacinamide and ceramide NP that fills the skin with moisture while you sleep. 75 ml. " + SKIN_CARE],
  ["Skin Care Collection", "Medicube Zero Foam Cleanser", "medicube", "Cleanser", "750.00", 40, 5, false, 30, "Foam cleanser with melissa extract against pollution and camellia flower extract to clean pores deeply. 120 g. " + SKIN_CARE],
  ["Skin Care Collection", "Medicube EGF NAD Firming Serum", "medicube", "Serum", "1500.00", 20, 5, false, 30, "Firming serum with EGF, NAD and collagen extract. 30 ml. " + SKIN_CARE],
];

/** One pack photo per product (supplied by the team, see public/images/CREDITS.md), as 960x720 WebP. */
const PHOTOS: Record<string, string> = {
  "Panadol 500 mg": "panadol-500",
  "Panadol Extra": "panadol-extra",
  "Brufen 400 mg": "brufen-400",
  "Cataflam 50 mg": "cataflam-50",
  "Voltaren Emulgel 1%": "voltaren-emulgel",
  Congestal: "congestal",
  "Otrivin 0.1% Nasal Spray": "otrivin-nasal-spray",
  "Claritine 10 mg": "claritine-10",
  "Telfast 120 mg": "telfast-120",
  "Fexofenadine 120 mg": "fexofenadine-120",
  "Antinal 200 mg": "antinal-200",
  "Gaviscon Peppermint Liquid": "gaviscon-peppermint",
  "Buscopan 10 mg": "buscopan-10",
  "Nexium 40 mg": "nexium-40",
  "Augmentin 1 g": "augmentin-1g",
  "Flagyl 500 mg": "flagyl-500",
  "Ciprobay 500 mg": "ciprobay-500",
  "Glucophage 500 mg": "glucophage-500",
  "Concor 5 mg": "concor-5",
  "Centrum Adults": "centrum-adults",
  "Redoxon Vitamin C 1000 mg": "redoxon-vitamin-c",
  "Bepanthen Ointment 5%": "bepanthen-ointment",
  "Daktarin Cream 2%": "daktarin-cream",
  "Fucidin Cream 2%": "fucidin-cream",
  "Sudocrem 125 g": "sudocrem-125",
  "Daktarin Oral Gel": "daktarin-oral-gel",
  "Johnson's Baby Shampoo 300 ml": "johnsons-baby-shampoo",
  "Star Pimple Patches": "star-pimple-patches",
  "Medicube Collagen Jelly Cream": "skin-care/collagen-jelly-cream",
  "Medicube Red Succinic Acid Serum": "skin-care/red-succinic-acid-serum",
  "Medicube Hyaluronic Ceramide Jelly Cream": "skin-care/hyaluronic-ceramide-jelly-cream",
  "Medicube Collagen Night Wrapping Mask": "skin-care/collagen-night-wrapping-mask",
  "Medicube Zero Foam Cleanser": "skin-care/zero-foam-cleanser",
  "Medicube EGF NAD Firming Serum": "skin-care/egf-nad-firming-serum",
};

function productImage(name: string): string {
  const file = PHOTOS[name];
  if (!file) throw new Error(`No photo for product "${name}": add it to PHOTOS in prisma/seed.ts.`);
  return `/images/products/${file}.webp`;
}

async function seedSampleOrders(customerIds: number[], staffId: number) {
  const products = await db().product.findMany({ where: { isActive: true, requiresPrescription: false }, take: 18 });
  const year = new Date().getFullYear();
  let seq = 0;
  const statuses = ["DELIVERED", "DELIVERED", "DELIVERED", "SHIPPED", "CONFIRMED", "PENDING", "CANCELLED"] as const;
  for (let day = 29; day >= 1; day--) {
    const perDay = 1 + ((day * 7) % 4);
    for (let k = 0; k < perDay; k++) {
      seq += 1;
      const when = new Date(Date.now() - day * 86_400_000 + k * 3_600_000);
      const picks = [products[(day + k) % products.length], products[(day * 3 + k) % products.length]];
      const qty = [1 + ((day + k) % 3), 1 + (k % 2)];
      const subtotal = picks.reduce((s, p, i) => s + Number(p.price) * qty[i], 0);
      const fee = subtotal >= 500 ? 0 : 30;
      const status = statuses[(day + k) % statuses.length];
      const method = (day + k) % 2 === 0 ? "CARD" : "CASH_ON_DELIVERY";
      const userId = customerIds[(day + k) % customerIds.length];
      await db().order.create({
        data: {
          orderNumber: formatOrderNumber(year, seq),
          userId,
          orderDate: when,
          status,
          paymentMethod: method,
          shippingAddress: "[[SAMPLE]] 12 Example St., Nasr City, Cairo",
          shippingPhone: "+20 100 000 0003",
          subtotal: subtotal.toFixed(2),
          deliveryFee: fee.toFixed(2),
          totalAmount: (subtotal + fee).toFixed(2),
          items: { create: picks.map((p, i) => ({ productId: p.id, quantity: qty[i], unitPrice: p.price })) },
          history: {
            create: [
              { status: "PENDING", changedBy: userId, changedAt: when, note: "Order placed (sample data)" },
              ...(status !== "PENDING" ? [{ status, changedBy: staffId, changedAt: new Date(when.getTime() + 7_200_000), note: "Sample data" }] : []),
            ],
          },
          ...(method === "CARD" || status === "DELIVERED"
            ? { payment: { create: { amount: (subtotal + fee).toFixed(2), method, status: status === "CANCELLED" && method === "CARD" ? "REFUNDED" : "PAID", transactionRef: method === "CARD" ? `SIM-SAMPLE${seq}` : null, paidAt: when } } }
            : {}),
        },
      });
    }
  }
  return seq;
}

async function main() {
  if (await db().product.count()) {
    console.log("The catalogue already has products; the seed only fills an empty database. Nothing changed.");
    return;
  }
  const accounts = new AccountService();
  const ids: Record<string, number> = {};
  for (const u of DEMO_USERS) {
    const existing = await db().user.findUnique({ where: { email: u.email } });
    ids[u.role] = existing?.id ?? (await accounts.createUser({ ...u, password: DEMO_PASSWORD, active: true })).id;
  }
  const extraCustomers: number[] = [];
  for (const [i, name] of ["Sample Customer A", "Sample Customer B"].entries()) {
    const email = `sample${i + 1}@ayshcare.test`;
    const existing = await db().user.findUnique({ where: { email } });
    extraCustomers.push(existing?.id ?? (await accounts.createUser({ fullName: name, email, phone: null, password: DEMO_PASSWORD, active: true })).id);
  }
  await db().address.create({ data: { userId: ids.CUSTOMER, street: "[[SAMPLE]] 12 Example St., Building 4", city: "Cairo", phone: "+20 100 000 0003", isDefault: true } });

  const svc = new ProductAdminService();
  const catIds: Record<string, number> = {};
  for (const [name, description, image] of CATEGORIES) catIds[name] = await svc.addCategory({ name, description }, null, image);
  const today = new Date();
  for (const [cat, name, maker, form, price, stock, reorder, rx, months, description] of PRODUCTS) {
    const expiry = new Date(today.getTime() + months * 30 * 86_400_000).toISOString().slice(0, 10);
    await svc.create(
      {
        categoryId: catIds[cat],
        name,
        manufacturer: maker,
        description,
        dosageForm: form,
        activeIngredients: PRODUCT_DRUG_DATA[name]?.ingredients ?? [],
        strength: PRODUCT_DRUG_DATA[name]?.strength ?? null,
        price,
        initialStock: stock,
        reorderLevel: reorder,
        requiresPrescription: rx,
        expiryDate: expiry,
      },
      undefined,
      null,
      productImage(name),
    );
  }
  const orders = await seedSampleOrders([ids.CUSTOMER, ...extraCustomers], ids.PHARMACIST);
  console.log(`Seeded ${CATEGORIES.length} categories, ${PRODUCTS.length} products, ${DEMO_USERS.length + 2} users and ${orders} sample orders.`);
  console.log("Demo log-ins (all roles use the demo password from SEED_DEMO_PASSWORD or the README):");
  for (const u of DEMO_USERS) console.log(`  ${u.role.padEnd(10)} ${u.email}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => disconnect());
