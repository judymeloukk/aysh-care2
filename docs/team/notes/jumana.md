# Jumana: Orders, prescriptions and payment

Notes on Jumana's part, prepared for the web defense (14 December 2026).

## My part

I own the order side of Aysh Care: the checkout transaction, the order states with cancellation and refunds, the
prescription checks, encryption and review, and the payment gateway. My job is to make sure no prescription
medicine is confirmed without a pharmacist and that money and stock always stay correct.

## How it works

1. The order states and which changes are allowed (`server/domain/rules.ts`).

   _Your explanation:_ An order is `PENDING`, `AWAITING_RX`, `CONFIRMED`, `SHIPPED` (shown as "Out for delivery"),
   `DELIVERED` or `CANCELLED`. `initialStatus` starts an order as `AWAITING_RX` if it contains a prescription
   medicine, and as `PENDING` if it does not. Staff can move an order only one step forward
   (`PENDING → CONFIRMED → SHIPPED → DELIVERED`), and `allowedNext` gives the only step allowed. `AWAITING_RX` has no
   manual step at all: the order leaves it only when the pharmacist approves the prescription (it becomes
   `CONFIRMED`) or rejects it (it becomes `CANCELLED`). `canCancel` allows cancelling only while the order is
   `PENDING`, `AWAITING_RX` or `CONFIRMED`, so a shipped order cannot be cancelled. These are pure functions with no
   database access, so they have their own unit tests.

2. What happens in the checkout transaction, and what happens if it fails after the card was authorised (`server/services/order.service.ts`).

   _Your explanation:_ Before anything is charged, every cart line and the prescription upload are checked. Then the
   card is authorised. If the card is declined, we stop there and no order is created. Then everything else happens
   in one database transaction:
   - `pg_advisory_xact_lock(4242)` lets only one order be placed at a time, so the order numbers stay in sequence;
   - the cart and the total are checked again under the lock, and if a price changed the customer has to review the
     cart;
   - the order, its items, the first history entry, the card payment and the prescription record are created;
   - the stock is reduced and the cart is emptied.

   If any step fails after the card was authorised, the `catch` calls `paymentGateway().refund(...)`, which reverses
   the authorisation, so the customer is never charged for an order that does not exist. The confirmation e-mail and
   the live events go out only after the commit.

3. How a prescription is checked, encrypted, stored and reviewed (`server/services/prescription.service.ts`, `server/lib/crypto.ts`).

   _Your explanation:_
   - **Check.** `readUpload` refuses files over 5 MB. `sniffDocument` decides the type from the file's own first
     bytes (JPG, PNG or PDF), not from its name, so a renamed file is refused.
   - **Encrypt and store.** `storePrescription` encrypts the file with AES-256-GCM before it reaches storage: a random
     12-byte IV, then the 16-byte authentication tag, then the ciphertext. Cloudinary only ever holds the encrypted
     `.bin`, and the tag means a changed file will not decrypt.
   - **Review.** The pharmacist approves or rejects. Approval sets the prescription to `APPROVED` and the order to
     `CONFIRMED`. A rejection needs a reason, which the customer sees. It sets the prescription to `REJECTED` and
     cancels the order, refunds a card payment and restores the stock, all in one transaction. If the refund fails,
     nothing changes.

## What I checked on the live site

Tick each line you checked yourself (`- [x]`) and add a note if something looked wrong.

- [ ] An order with a prescription medicine waits for the prescription check.
- [ ] Approving the prescription moves the order to Confirmed.
- [ ] The declined test card `4000 0000 0000 0002` shows "Payment declined" and creates no order.
- [ ] A shipped order cannot be cancelled by the customer.

## A question I expect, and my answer

_Question:_ What if two pharmacists click "Approve" on the same prescription at the same moment?

_Answer:_ Only one of them wins. Every status change is a conditional update, `updateMany` with
`where: { id, status: <the status we read> }`. The first transaction changes the status. The second finds nothing to
update, so it fails with "The order was changed by someone else. Reload the page." and its whole transaction is
rolled back. The order is never approved twice and no update is lost.
