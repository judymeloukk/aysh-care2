/**
 * Drug knowledge for the pharmacist co-pilot: the active ingredients and strength of each catalogue medicine, the
 * interaction rules and the allergy groups. Plain reference data, checked by rules (no AI model). Every rule names
 * the page it comes from; a pharmacist should review this list before it is relied on, and it is not a complete
 * interaction database: "no warning" never means "safe".
 *
 * Ingredient names are lower-case generic names (INN), so "Panadol" and "Congestal" both list "paracetamol".
 */

export type Severity = "MAJOR" | "MODERATE" | "INFO";

export interface Source {
  label: string;
  url: string;
}

export interface ProductDrugData {
  ingredients: string[];
  strength: string | null;
}

/** Catalogue medicines by product name (used by the seed and the 20261216120000 migration). */
export const PRODUCT_DRUG_DATA: Record<string, ProductDrugData> = {
  "Panadol 500 mg": { ingredients: ["paracetamol"], strength: "500 mg" },
  "Panadol Extra": { ingredients: ["paracetamol", "caffeine"], strength: "500 mg / 65 mg" },
  "Brufen 400 mg": { ingredients: ["ibuprofen"], strength: "400 mg" },
  "Cataflam 50 mg": { ingredients: ["diclofenac"], strength: "50 mg" },
  "Voltaren Emulgel 1%": { ingredients: ["diclofenac"], strength: "1%" },
  Congestal: { ingredients: ["paracetamol", "pseudoephedrine", "chlorpheniramine"], strength: null },
  "Otrivin 0.1% Nasal Spray": { ingredients: ["xylometazoline"], strength: "0.1%" },
  "Claritine 10 mg": { ingredients: ["loratadine"], strength: "10 mg" },
  "Telfast 120 mg": { ingredients: ["fexofenadine"], strength: "120 mg" },
  "Fexofenadine 120 mg": { ingredients: ["fexofenadine"], strength: "120 mg" },
  "Antinal 200 mg": { ingredients: ["nifuroxazide"], strength: "200 mg" },
  "Gaviscon Peppermint Liquid": { ingredients: ["sodium alginate", "sodium bicarbonate", "calcium carbonate"], strength: null },
  "Buscopan 10 mg": { ingredients: ["hyoscine butylbromide"], strength: "10 mg" },
  "Nexium 40 mg": { ingredients: ["esomeprazole"], strength: "40 mg" },
  "Augmentin 1 g": { ingredients: ["amoxicillin", "clavulanic acid"], strength: "875 mg / 125 mg" },
  "Flagyl 500 mg": { ingredients: ["metronidazole"], strength: "500 mg" },
  "Ciprobay 500 mg": { ingredients: ["ciprofloxacin"], strength: "500 mg" },
  "Glucophage 500 mg": { ingredients: ["metformin"], strength: "500 mg" },
  "Concor 5 mg": { ingredients: ["bisoprolol"], strength: "5 mg" },
  "Centrum Adults": { ingredients: ["multivitamin", "calcium", "iron", "zinc", "magnesium"], strength: null },
  "Redoxon Vitamin C 1000 mg": { ingredients: ["ascorbic acid"], strength: "1000 mg" },
  "Bepanthen Ointment 5%": { ingredients: ["dexpanthenol"], strength: "5%" },
  "Daktarin Cream 2%": { ingredients: ["miconazole"], strength: "2%" },
  "Fucidin Cream 2%": { ingredients: ["fusidic acid"], strength: "2%" },
  "Sudocrem 125 g": { ingredients: ["zinc oxide"], strength: null },
  "Daktarin Oral Gel": { ingredients: ["miconazole"], strength: null },
};

/** Dosage forms that act on the skin or in the nose rather than through the blood. */
const LOCAL_FORMS = ["gel", "cream", "ointment", "nasal spray", "shampoo", "patch", "serum", "mask", "cleanser"];
export const isLocalForm = (dosageForm: string | null): boolean => !!dosageForm && LOCAL_FORMS.includes(dosageForm.trim().toLowerCase());

const NSAIDS = ["ibuprofen", "diclofenac", "naproxen", "aspirin"];
const DECONGESTANTS = ["pseudoephedrine", "xylometazoline"];
const ANTACIDS_AND_MINERALS = ["calcium carbonate", "calcium", "iron", "zinc", "magnesium", "sodium bicarbonate"];

export interface InteractionRule {
  id: string;
  /** The rule fires when one medicine contains an ingredient from `a` and another one an ingredient from `b`. */
  a: string[];
  b: string[];
  severity: Severity;
  /** Ignore medicines in local forms (a gel on the skin) for this rule. */
  systemicOnly: boolean;
  /** What the pharmacist reads. */
  message: string;
  advice: string;
  source: Source;
}

const NHS_IBUPROFEN = { label: "NHS: taking ibuprofen with other medicines", url: "https://www.nhs.uk/medicines/ibuprofen-for-adults/taking-ibuprofen-with-other-medicines-and-herbal-supplements/" };
const NHS_BISOPROLOL = { label: "NHS: taking bisoprolol with other medicines", url: "https://www.nhs.uk/medicines/bisoprolol/taking-bisoprolol-with-other-medicines-and-herbal-supplements/" };
const NHS_CIPRO = { label: "NHS: taking ciprofloxacin with other medicines", url: "https://www.nhs.uk/medicines/ciprofloxacin/taking-or-using-ciprofloxacin-with-other-medicines-and-herbal-supplements/" };

export const INTERACTIONS: InteractionRule[] = [
  {
    id: "nsaid-nsaid",
    a: NSAIDS,
    b: NSAIDS,
    severity: "MAJOR",
    systemicOnly: true,
    message: "Two anti-inflammatory painkillers (NSAIDs) together raise the risk of serious side effects such as stomach ulcers.",
    advice: "Do not supply both. Offer one NSAID, or paracetamol instead of the second.",
    source: NHS_IBUPROFEN,
  },
  {
    id: "bisoprolol-nsaid",
    a: ["bisoprolol"],
    b: NSAIDS,
    severity: "MODERATE",
    systemicOnly: true,
    message: "NSAIDs can stop bisoprolol working as well as it should (blood pressure).",
    advice: "Check how long the customer needs the painkiller; paracetamol does not affect blood pressure.",
    source: NHS_BISOPROLOL,
  },
  {
    id: "bisoprolol-decongestant",
    a: ["bisoprolol"],
    b: DECONGESTANTS,
    severity: "MODERATE",
    systemicOnly: false,
    message: "Decongestants (pseudoephedrine, xylometazoline) are on the list of medicines to check with bisoprolol: they can raise blood pressure.",
    advice: "Ask about the customer's blood pressure before supplying the decongestant.",
    source: NHS_BISOPROLOL,
  },
  {
    id: "cipro-minerals",
    a: ["ciprofloxacin"],
    b: ANTACIDS_AND_MINERALS,
    severity: "MODERATE",
    systemicOnly: true,
    message: "Indigestion remedies and calcium, iron or zinc supplements can stop ciprofloxacin being absorbed properly.",
    advice: "Tell the customer to take ciprofloxacin at least 2 hours before, or 4 hours after, the antacid or supplement.",
    source: NHS_CIPRO,
  },
];

export const DUPLICATE_SOURCE: Source = {
  label: "NHS: paracetamol, avoid other medicines that contain paracetamol (such as cold and flu remedies)",
  url: "https://www.nhs.uk/medicines/paracetamol-for-adults/",
};

/** Allergies a customer can declare in their account, and the ingredients each one rules out. */
export const ALLERGY_GROUPS = {
  penicillin: { label: "Penicillin antibiotics", ingredients: ["amoxicillin", "ampicillin", "flucloxacillin", "phenoxymethylpenicillin"] },
  nsaid: { label: "Aspirin or anti-inflammatory painkillers (NSAIDs)", ingredients: NSAIDS },
  quinolone: { label: "Quinolone antibiotics (such as ciprofloxacin)", ingredients: ["ciprofloxacin", "levofloxacin", "ofloxacin"] },
  metronidazole: { label: "Metronidazole", ingredients: ["metronidazole"] },
  paracetamol: { label: "Paracetamol", ingredients: ["paracetamol"] },
} as const;

export type AllergyKey = keyof typeof ALLERGY_GROUPS;
export const ALLERGY_KEYS = Object.keys(ALLERGY_GROUPS) as AllergyKey[];
export const isAllergyKey = (s: unknown): s is AllergyKey => typeof s === "string" && s in ALLERGY_GROUPS;

/** Long-term conditions a customer can declare in their account (shown to pharmacists only). */
export const CONDITIONS = {
  "high-blood-pressure": "High blood pressure",
  "heart-disease": "Heart disease or heart failure",
  diabetes: "Diabetes",
  asthma: "Asthma",
  "stomach-ulcer": "Stomach ulcer (now or in the past)",
  "kidney-disease": "Kidney disease",
  "liver-disease": "Liver disease",
  pregnancy: "Pregnancy or breastfeeding",
} as const;

export type ConditionKey = keyof typeof CONDITIONS;
export const CONDITION_KEYS = Object.keys(CONDITIONS) as ConditionKey[];
export const isConditionKey = (s: unknown): s is ConditionKey => typeof s === "string" && s in CONDITIONS;

const NHS_IBUPROFEN_WHO = { label: "NHS: who can and cannot take ibuprofen", url: "https://www.nhs.uk/medicines/ibuprofen-for-adults/" };
const NHS_DICLOFENAC_WHO = { label: "NHS: who can and cannot take diclofenac", url: "https://www.nhs.uk/medicines/diclofenac/who-can-and-cannot-take-or-use-diclofenac/" };
const NHS_PSEUDOEPHEDRINE_WHO = { label: "NHS: who can and cannot take pseudoephedrine", url: "https://www.nhs.uk/medicines/pseudoephedrine/" };
const NHS_PARACETAMOL_WHO = { label: "NHS: who can and cannot take paracetamol", url: "https://www.nhs.uk/medicines/paracetamol-for-adults/" };

/**
 * Which ingredient needs care with which declared condition. Each row follows the "who can and cannot take" section
 * of that ingredient's NHS page (checked 18 Dec 2026); an ingredient is listed only for the conditions its page names.
 */
export const CONDITION_RULES: { ingredient: string; conditions: ConditionKey[]; serious: ConditionKey[]; source: Source }[] = [
  {
    ingredient: "ibuprofen",
    conditions: ["stomach-ulcer", "asthma", "kidney-disease", "liver-disease", "heart-disease", "pregnancy"],
    serious: ["stomach-ulcer", "pregnancy"],
    source: NHS_IBUPROFEN_WHO,
  },
  {
    ingredient: "diclofenac",
    conditions: ["stomach-ulcer", "high-blood-pressure", "asthma", "kidney-disease", "liver-disease", "heart-disease", "pregnancy"],
    serious: ["stomach-ulcer", "pregnancy"],
    source: NHS_DICLOFENAC_WHO,
  },
  {
    ingredient: "pseudoephedrine",
    conditions: ["high-blood-pressure", "heart-disease", "diabetes", "pregnancy"],
    serious: ["pregnancy"],
    source: NHS_PSEUDOEPHEDRINE_WHO,
  },
  { ingredient: "paracetamol", conditions: ["kidney-disease", "liver-disease"], serious: [], source: NHS_PARACETAMOL_WHO },
];

/** "Amoxicillin, Clavulanic acid" -> ["amoxicillin", "clavulanic acid"]: trimmed, lower-case, unique, at most 8. */
export function parseIngredients(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : String(raw ?? "").split(/[,;\n+]/);
  const out = list.map((s) => String(s).trim().toLowerCase().replace(/\s+/g, " ")).filter((s) => s.length > 0 && s.length <= 60);
  return [...new Set(out)].slice(0, 8);
}

/** Same medicine in another pack: identical ingredient set and identical strength. */
export function sameMedicine(a: ProductDrugData, b: ProductDrugData): boolean {
  if (!a.ingredients.length || a.ingredients.length !== b.ingredients.length) return false;
  const norm = (s: string | null) => (s ?? "").toLowerCase().replace(/\s+/g, "");
  return a.ingredients.every((i) => b.ingredients.includes(i)) && norm(a.strength) === norm(b.strength);
}
