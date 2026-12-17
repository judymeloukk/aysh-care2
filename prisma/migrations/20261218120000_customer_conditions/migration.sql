-- Long-term conditions a customer declares for the pharmacist co-pilot.
ALTER TABLE "users" ADD COLUMN "conditions" TEXT[] DEFAULT ARRAY[]::TEXT[];
