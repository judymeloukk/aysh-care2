-- AI prescription check: the verdict of the automatic review, kept next to the pharmacist's fields.
ALTER TABLE "prescriptions"
  ADD COLUMN "ai_decision" VARCHAR(12),
  ADD COLUMN "ai_confidence" DECIMAL(3,2),
  ADD COLUMN "ai_reason" VARCHAR(500),
  ADD COLUMN "ai_model" VARCHAR(60),
  ADD COLUMN "ai_checked_at" TIMESTAMPTZ(6);
