// Sets up the preconditions of the manual test cases that a tester cannot reach from the screens alone: a stock level,
// a price, an expired product, an expired e-mail link or the end of a lock-out. Each change is printed with the old
// value, so it can be put back with the same command.
//
//   npx tsx scripts/manual-test-prep.ts stock "Buscopan 10 mg" 5        quantity in stock (TC-23, TC-29)
//   npx tsx scripts/manual-test-prep.ts price "Centrum Adults" 120      price in EGP (TC-24)
//   npx tsx scripts/manual-test-prep.ts expiry "Sudocrem 125 g" yesterday   expiry date, or YYYY-MM-DD (TC-17)
//   npx tsx scripts/manual-test-prep.ts active "Brufen 400 mg" off      hide (off) or show (on) a product (TC-17)
//   npx tsx scripts/manual-test-prep.ts expire-links someone@example.test   unused e-mail links now 25 h old (TC-04, TC-11)
//   npx tsx scripts/manual-test-prep.ts unlock someone@example.test     the 15-minute lock-out ends now (TC-10)
//   npx tsx scripts/manual-test-prep.ts restore-demo                    the three demo accounts back to their seed state:
//                                                                       demo password, active, not locked
//
// Local database only: it refuses to run when DATABASE_URL does not point at this computer.
import "dotenv/config";
import { db, disconnect } from "../server/db";
import { hashPassword } from "../server/lib/security";

/** The same demo accounts and password as prisma/seed.ts (importing the seed would run it). */
const DEMO_EMAILS = ["admin@ayshcare.test", "pharmacist@ayshcare.test", "customer@ayshcare.test"];
const DEMO_PASSWORD = process.env.SEED_DEMO_PASSWORD ?? "AyshDemo2026";

const [cmd, target, value] = process.argv.slice(2);
const host = (() => {
  try {
    return new URL(process.env.DATABASE_URL ?? "").hostname;
  } catch {
    return "";
  }
})();

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function product(name: string) {
  const p = await db().product.findFirst({ where: { name }, include: { inventory: true } });
  return p ?? fail(`No product named "${name}". Copy the name exactly as the shop shows it.`);
}

async function user(email: string) {
  return (await db().user.findUnique({ where: { email } })) ?? fail(`No account with the e-mail ${email}.`);
}

async function main() {
  if (!["localhost", "127.0.0.1", "::1"].includes(host)) fail("Refusing: DATABASE_URL is not a database on this computer.");
  if (cmd === "restore-demo") {
    const passwordHash = await hashPassword(DEMO_PASSWORD);
    for (const email of DEMO_EMAILS) {
      const r = await db().user.updateMany({ where: { email }, data: { passwordHash, isActive: true, failedLoginCount: 0, lockedUntil: null } });
      console.log(`${email}: ${r.count ? "demo password, active, not locked" : "not found (was its data removed?)"}`);
    }
    return;
  }
  if (!cmd || !target) fail("Usage: see the comment at the top of scripts/manual-test-prep.ts");

  switch (cmd) {
    case "stock": {
      const p = await product(target);
      const n = Number(value);
      if (!Number.isInteger(n) || n < 0) fail("Stock must be a whole number, 0 or more.");
      await db().inventory.update({ where: { productId: p.id }, data: { quantityInStock: n } });
      console.log(`${p.name}: stock ${p.inventory?.quantityInStock} → ${n}`);
      break;
    }
    case "price": {
      const p = await product(target);
      const n = Number(value);
      if (!(n > 0)) fail("Price must be more than 0.");
      await db().product.update({ where: { id: p.id }, data: { price: n } });
      console.log(`${p.name}: price ${p.price} → ${n.toFixed(2)} EGP`);
      break;
    }
    case "expiry": {
      const p = await product(target);
      const day = value === "yesterday" ? new Date(Date.now() - 86_400_000) : new Date(value ?? "");
      if (Number.isNaN(day.getTime())) fail('Expiry must be "yesterday" or a date such as 2027-06-30.');
      await db().inventory.update({ where: { productId: p.id }, data: { expiryDate: day } });
      console.log(`${p.name}: expiry ${p.inventory?.expiryDate?.toISOString().slice(0, 10)} → ${day.toISOString().slice(0, 10)}`);
      break;
    }
    case "active": {
      const p = await product(target);
      if (value !== "on" && value !== "off") fail('Say "on" or "off".');
      await db().product.update({ where: { id: p.id }, data: { isActive: value === "on" } });
      console.log(`${p.name}: ${p.isActive ? "on" : "off"} → ${value}`);
      break;
    }
    case "expire-links": {
      const u = await user(target);
      const r = await db().authToken.updateMany({ where: { userId: u.id, usedAt: null }, data: { expiresAt: new Date(Date.now() - 25 * 3_600_000) } });
      console.log(`${u.email}: ${r.count} unused e-mail link(s) now expired`);
      break;
    }
    case "unlock": {
      const u = await user(target);
      await db().user.update({ where: { id: u.id }, data: { lockedUntil: new Date(Date.now() - 1000) } });
      console.log(`${u.email}: lock-out ended (as if 15 minutes had passed)`);
      break;
    }
    default:
      fail(`Unknown command "${cmd}". See the comment at the top of scripts/manual-test-prep.ts`);
  }
}

main()
  .catch((err) => fail(err instanceof Error ? err.message : String(err)))
  .finally(() => disconnect());
