# Jumana: Orders, prescriptions and payment

Written by Jumana in their own words before the web defense (14 December 2026).

## My part

I am responsible for orders, prescriptions and payment in Aysh Care. This covers what happens from checkout until the order is delivered or cancelled.

## How it works

1. The order states and which changes are allowed (`server/domain/rules.ts`).

   _Your explanation:_ An order is Pending, Awaiting prescription check, Confirmed, Shipped, Delivered or Cancelled. A new order starts as Awaiting prescription check if it has a prescription medicine, and as Pending if not. Staff can only move it one step: Pending to Confirmed to Shipped to Delivered. Staff cannot move an order that is waiting for a prescription by hand: they approve or reject the prescription. An order can be cancelled before it is shipped, not after.

2. What happens in the checkout transaction, and what happens if it fails after the card was authorised (`server/services/order.service.ts`).

   _Your explanation:_ Before charging, the server checks the address, the cart, the prescription file and the card details. A card is authorised before the order is created, so a declined card creates no order. Then one transaction checks the cart and total again, creates the order and its items, reduces the stock, records the card payment and the prescription, adds the first history entry and empties the cart. If the transaction fails, the database rolls everything back and the card authorisation is reversed. The email and live updates are sent only after the transaction succeeds.

3. How a prescription is checked, encrypted, stored and reviewed (`server/services/prescription.service.ts`, `server/lib/crypto.ts`).

   _Your explanation:_ The file must be a JPG, PNG or PDF of at most 5 MB. The server reads the first bytes of the file to find its real type, so renaming a file does not work. The file is encrypted with AES-256-GCM before it is stored, so the storage provider cannot read it. Staff then review it. If they approve, the order becomes Confirmed. If they reject, they must write a reason, the order is cancelled, the stock goes back and a card payment is refunded.

## What I checked on the live site

Tick each line you checked yourself (`- [x]`) and add a note if something looked wrong.

- [ ] An order with a prescription medicine waits for the prescription check.
- [ ] Approving the prescription moves the order to Confirmed.
- [ ] The declined test card `4000 0000 0000 0002` shows "Payment declined" and creates no order.
- [ ] A shipped order cannot be cancelled by the customer.

## A question I expect, and my answer

_Question:_ What if two customers order the last item at the same time?

_Answer:_ The checkout transaction takes a database lock, so orders are placed one at a time. The second order checks the cart again inside the lock, sees that the item is no longer available and is not created. If that customer paid by card, the authorisation is reversed.
