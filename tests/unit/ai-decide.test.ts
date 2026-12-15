// The AI prescription check's decision rule (prescription-ai.service.ts): when the AI may decide on its own.
import { describe, expect, it } from "vitest";
import type { RxReview } from "../../server/adapters/prescription-reviewer";
import { decide } from "../../server/services/prescription-ai.service";

const review = (over: Partial<RxReview> = {}): RxReview => ({
  decision: "APPROVE",
  confidence: 0.95,
  reason: "The prescription lists every medicine in the order.",
  notCovered: [],
  isPrescription: true,
  readable: true,
  model: "test",
  ...over,
});

describe("AI prescription decision rule", () => {
  it("approves a readable prescription that covers every item when it is sure enough", () => {
    expect(decide(review(), 0.85)).toBe("APPROVE");
  });

  it("leaves it to the pharmacist below the confidence threshold", () => {
    expect(decide(review({ confidence: 0.84 }), 0.85)).toBe("PHARMACIST");
    expect(decide(review({ decision: "REJECT", confidence: 0.5 }), 0.85)).toBe("PHARMACIST");
  });

  it("never approves when its own checks disagree with its decision", () => {
    expect(decide(review({ notCovered: ["Augmentin 1 g"] }), 0.85)).toBe("PHARMACIST");
    expect(decide(review({ readable: false }), 0.85)).toBe("PHARMACIST");
    expect(decide(review({ isPrescription: false }), 0.85)).toBe("PHARMACIST");
  });

  it("rejects only with a reason the customer can read (BR-6)", () => {
    expect(decide(review({ decision: "REJECT" }), 0.85)).toBe("REJECT");
    expect(decide(review({ decision: "REJECT", reason: "  " }), 0.85)).toBe("PHARMACIST");
  });

  it("sends UNSURE to the pharmacist whatever the confidence", () => {
    expect(decide(review({ decision: "UNSURE", confidence: 1 }), 0.85)).toBe("PHARMACIST");
  });
});
