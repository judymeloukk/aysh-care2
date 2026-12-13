# Jumana: Orders, prescriptions and payment

Written by Jumana in their own words before the web defense (14 December 2026).

## My part

_Write two or three sentences: what you are responsible for in Aysh Care._

## How it works

1. The order states and which changes are allowed (`server/domain/rules.ts`).

   _Your explanation:_

2. What happens in the checkout transaction, and what happens if it fails after the card was authorised (`server/services/order.service.ts`).

   _Your explanation:_

3. How a prescription is checked, encrypted, stored and reviewed (`server/services/prescription.service.ts`, `server/lib/crypto.ts`).

   _Your explanation:_

## What I checked on the live site

Tick each line you checked yourself (`- [x]`) and add a note if something looked wrong.

- [ ] An order with a prescription medicine waits for the prescription check.
- [ ] Approving the prescription moves the order to Confirmed.
- [ ] The declined test card `4000 0000 0000 0002` shows "Payment declined" and creates no order.
- [ ] A shipped order cannot be cancelled by the customer.

## A question I expect, and my answer

_Question:_

_Answer:_
