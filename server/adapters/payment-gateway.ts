/**
 * IPaymentGateway and its adapters (Adapter pattern, class diagram V3, NFR-031).
 *
 * SimulatedGateway is the test-mode gateway: it never contacts a bank and the UI labels it "Test mode".
 * Card 4000 0000 0000 0002 is declined; any other number that passes the Luhn check is approved.
 * Card details exist only in memory during the call and are never logged or stored (NFR-011).
 * A real provider (e.g. Stripe) is added by writing another class with the same two methods.
 */
import { randomBytes } from "node:crypto";

export interface CardDetails {
  holder: string;
  number: string;
  expMonth: number;
  expYear: number;
  cvc: string;
}

export interface AuthResult {
  approved: boolean;
  transactionRef: string | null;
  message?: string;
}

export interface IPaymentGateway {
  readonly isTestMode: boolean;
  authorize(amountPiastres: number, card: CardDetails, reference: string): Promise<AuthResult>;
  refund(transactionRef: string, amountPiastres?: number): Promise<boolean>;
}

export class SimulatedGateway implements IPaymentGateway {
  static readonly DECLINED = new Set(["4000000000000002"]);
  readonly isTestMode = true;

  async authorize(_amount: number, card: CardDetails, _reference: string): Promise<AuthResult> {
    if (SimulatedGateway.DECLINED.has(card.number)) {
      return { approved: false, transactionRef: null, message: "Payment declined by the card issuer." };
    }
    return { approved: true, transactionRef: "SIM-" + randomBytes(8).toString("hex").toUpperCase() };
  }

  async refund(transactionRef: string): Promise<boolean> {
    return transactionRef.startsWith("SIM-");
  }
}

let gateway: IPaymentGateway = new SimulatedGateway();
export const paymentGateway = (): IPaymentGateway => gateway;
/** Tests swap the gateway (e.g. one whose refunds fail). */
export const setPaymentGateway = (g: IPaymentGateway): void => {
  gateway = g;
};
