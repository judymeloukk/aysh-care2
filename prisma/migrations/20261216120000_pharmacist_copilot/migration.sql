-- Pharmacist co-pilot: active ingredients and strength per product, declared allergies per user.
ALTER TABLE "products" ADD COLUMN "active_ingredients" TEXT[] DEFAULT ARRAY[]::TEXT[],
                       ADD COLUMN "strength" VARCHAR(60);
ALTER TABLE "users" ADD COLUMN "allergies" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- A generic fexofenadine, the in-stock alternative to Telfast 120 mg. Only added where the catalogue exists.
INSERT INTO "products" ("category_id", "name", "manufacturer", "description", "price", "dosage_form", "requires_prescription", "image_url")
SELECT c."category_id", 'Fexofenadine 120 mg', 'Generic', 'Fexofenadine 120 mg tablets for seasonal allergy symptoms, the same active ingredient and strength as Telfast 120 mg. Read the leaflet before use and follow your doctor''s or pharmacist''s advice.', 72.00, 'Tablet', false, '/images/products/fexofenadine-120.webp'
FROM "categories" c WHERE c."name" = 'Allergy' AND NOT EXISTS (SELECT 1 FROM "products" WHERE "name" = 'Fexofenadine 120 mg');
INSERT INTO "inventory" ("product_id", "quantity_in_stock", "reorder_level", "expiry_date")
SELECT p."product_id", 60, 10, (CURRENT_DATE + INTERVAL '24 months')::DATE FROM "products" p
WHERE p."name" = 'Fexofenadine 120 mg' AND NOT EXISTS (SELECT 1 FROM "inventory" i WHERE i."product_id" = p."product_id");

-- Fill the data for the catalogue medicines (by name; products that are not there are skipped).
UPDATE "products" SET "active_ingredients" = ARRAY['paracetamol']::TEXT[], "strength" = '500 mg' WHERE "name" = 'Panadol 500 mg';
UPDATE "products" SET "active_ingredients" = ARRAY['paracetamol', 'caffeine']::TEXT[], "strength" = '500 mg / 65 mg' WHERE "name" = 'Panadol Extra';
UPDATE "products" SET "active_ingredients" = ARRAY['ibuprofen']::TEXT[], "strength" = '400 mg' WHERE "name" = 'Brufen 400 mg';
UPDATE "products" SET "active_ingredients" = ARRAY['diclofenac']::TEXT[], "strength" = '50 mg' WHERE "name" = 'Cataflam 50 mg';
UPDATE "products" SET "active_ingredients" = ARRAY['diclofenac']::TEXT[], "strength" = '1%' WHERE "name" = 'Voltaren Emulgel 1%';
UPDATE "products" SET "active_ingredients" = ARRAY['paracetamol', 'pseudoephedrine', 'chlorpheniramine']::TEXT[], "strength" = NULL WHERE "name" = 'Congestal';
UPDATE "products" SET "active_ingredients" = ARRAY['xylometazoline']::TEXT[], "strength" = '0.1%' WHERE "name" = 'Otrivin 0.1% Nasal Spray';
UPDATE "products" SET "active_ingredients" = ARRAY['loratadine']::TEXT[], "strength" = '10 mg' WHERE "name" = 'Claritine 10 mg';
UPDATE "products" SET "active_ingredients" = ARRAY['fexofenadine']::TEXT[], "strength" = '120 mg' WHERE "name" = 'Telfast 120 mg';
UPDATE "products" SET "active_ingredients" = ARRAY['fexofenadine']::TEXT[], "strength" = '120 mg' WHERE "name" = 'Fexofenadine 120 mg';
UPDATE "products" SET "active_ingredients" = ARRAY['nifuroxazide']::TEXT[], "strength" = '200 mg' WHERE "name" = 'Antinal 200 mg';
UPDATE "products" SET "active_ingredients" = ARRAY['sodium alginate', 'sodium bicarbonate', 'calcium carbonate']::TEXT[], "strength" = NULL WHERE "name" = 'Gaviscon Peppermint Liquid';
UPDATE "products" SET "active_ingredients" = ARRAY['hyoscine butylbromide']::TEXT[], "strength" = '10 mg' WHERE "name" = 'Buscopan 10 mg';
UPDATE "products" SET "active_ingredients" = ARRAY['esomeprazole']::TEXT[], "strength" = '40 mg' WHERE "name" = 'Nexium 40 mg';
UPDATE "products" SET "active_ingredients" = ARRAY['amoxicillin', 'clavulanic acid']::TEXT[], "strength" = '875 mg / 125 mg' WHERE "name" = 'Augmentin 1 g';
UPDATE "products" SET "active_ingredients" = ARRAY['metronidazole']::TEXT[], "strength" = '500 mg' WHERE "name" = 'Flagyl 500 mg';
UPDATE "products" SET "active_ingredients" = ARRAY['ciprofloxacin']::TEXT[], "strength" = '500 mg' WHERE "name" = 'Ciprobay 500 mg';
UPDATE "products" SET "active_ingredients" = ARRAY['metformin']::TEXT[], "strength" = '500 mg' WHERE "name" = 'Glucophage 500 mg';
UPDATE "products" SET "active_ingredients" = ARRAY['bisoprolol']::TEXT[], "strength" = '5 mg' WHERE "name" = 'Concor 5 mg';
UPDATE "products" SET "active_ingredients" = ARRAY['multivitamin', 'calcium', 'iron', 'zinc', 'magnesium']::TEXT[], "strength" = NULL WHERE "name" = 'Centrum Adults';
UPDATE "products" SET "active_ingredients" = ARRAY['ascorbic acid']::TEXT[], "strength" = '1000 mg' WHERE "name" = 'Redoxon Vitamin C 1000 mg';
UPDATE "products" SET "active_ingredients" = ARRAY['dexpanthenol']::TEXT[], "strength" = '5%' WHERE "name" = 'Bepanthen Ointment 5%';
UPDATE "products" SET "active_ingredients" = ARRAY['miconazole']::TEXT[], "strength" = '2%' WHERE "name" = 'Daktarin Cream 2%';
UPDATE "products" SET "active_ingredients" = ARRAY['fusidic acid']::TEXT[], "strength" = '2%' WHERE "name" = 'Fucidin Cream 2%';
UPDATE "products" SET "active_ingredients" = ARRAY['zinc oxide']::TEXT[], "strength" = NULL WHERE "name" = 'Sudocrem 125 g';
UPDATE "products" SET "active_ingredients" = ARRAY['miconazole']::TEXT[], "strength" = NULL WHERE "name" = 'Daktarin Oral Gel';
