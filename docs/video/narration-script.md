# Aysh Care demo video: narration script

Video: `AyshCare_Demo.mp4` (2:51 min, 1280 × 720, captions burned in; the same captions as WebVTT in
`AyshCare_Demo.vtt`). The video has no sound: read these lines over it when presenting, or record them as a voice-over.
Each line starts at the time shown, when its caption appears.

Scenes marked **Live site** were recorded on https://aysh-care2-production.up.railway.app as a guest (nothing was
changed there). Scenes marked **Local copy** were recorded on the same code running on a laptop, with the demo
accounts from `prisma/seed.ts`, because they place and approve an order.

| Time | Where | Caption on screen | Spoken line |
|---|---|---|---|
| 0:00 | Title card | Aysh Care: an online pharmacy (Demo of the live site and of a local copy of the same code) | (silence; start at 0:05) |
| 0:05 | Live site | Aysh Care: an online pharmacy (Live at aysh-care2-production.up.railway.app) | This is Aysh Care, our online pharmacy. It is live on the internet at the address on screen. |
| 0:09 | Live site | Every prescription is checked by a pharmacist (The home page, as any visitor sees it) | The home page tells visitors what we do: everyday medicines, and every prescription is checked by a pharmacist. |
| 0:17 | Live site | Browse medicines by category (Live stock: In stock, Low stock or Out of stock) | Customers browse medicines by category. Each card shows the price and whether it is in stock right now. |
| 0:29 | Live site | Search by name or active ingredient (Results update with filters for price and prescription) | They can also search by name. Filters narrow the results by price or by whether a prescription is needed. |
| 0:37 | Live site | Medicine details (Price, availability and whether a prescription is needed) | The details page shows the price, the stock, and a clear note when the medicine needs a prescription. |
| 0:50 | Live site | Works on a phone (The same pages at 375 px wide, no sideways scrolling) | The same pages work on a phone, with no sideways scrolling. |
| 0:59 | Local copy, same code | Ordering, on a local copy of the same code (Shown locally so the demo creates no orders on the live site) | For ordering we switch to a local copy of the same code, so the demo does not create real orders on the live site. |
| 1:07 | Local copy, same code | Add a prescription medicine to the cart | The customer adds a prescription-only medicine to the cart. |
| 1:14 | Local copy, same code | The bill is calculated automatically (Delivery fee and free-delivery threshold come from the admin settings) | The cart works out the bill on its own: the delivery fee and the free-delivery threshold come from the admin settings. |
| 1:19 | Local copy, same code | Checkout: address, payment and the prescription (Card payments use a test gateway: no real money) | At checkout the customer picks the address and pays by card. This is a test gateway, so no real money moves. |
| 1:30 | Local copy, same code | The prescription is uploaded and stored encrypted (Only pharmacists can open it) | Because the medicine needs a prescription, the customer uploads it. The file is encrypted and only pharmacists can open it. |
| 1:34 | Local copy, same code | The order waits for a pharmacist (Status: Waiting for prescription check) | The order is placed, but it waits for a pharmacist. That is business rule one: no prescription medicine leaves without approval. |
| 1:52 | Local copy, same code | The pharmacist's queue (New prescriptions appear here live) | The pharmacist sees the new prescription in the queue. |
| 1:57 | Local copy, same code | Review the prescription, then approve or reject it (A rejection needs a reason, cancels the order and refunds the card) | The pharmacist opens the order, checks the prescription and approves it. A rejection would need a reason, cancel the order and refund the card. |
| 2:06 | Local copy, same code | The customer sees the change at once (Live update over Socket.IO, plus an e-mail) | The customer's order page updates at once, without a reload, and an e-mail goes out too. |
| 2:11 | Local copy, same code | Staff move the order on (Confirmed → Out for delivery → Delivered) | Staff then move the order along: out for delivery, then delivered. |
| 2:18 | Local copy, same code | Inventory and low-stock alerts (Stock goes down with each order; low items are flagged) | Every order lowers the stock. Products at or below their reorder level are flagged, and the admin gets an e-mail. |
| 2:24 | Local copy, same code | Dashboard for the pharmacy (Orders, revenue, prescriptions to review and low stock) | The dashboard sums up the pharmacy: orders, revenue, prescriptions waiting and low stock, with charts. |
| 2:38 | Local copy, same code | The admin sets the business rules (Delivery fee, free-delivery threshold, order limits; users and audit log) | Finally, the admin sets the business rules, such as the delivery fee and order limits, and manages users. |
| 2:47 | Live site | Aysh Care (aysh-care2-production.up.railway.app · github.com/judymeloukk/aysh-care2) | That is Aysh Care. Thank you for watching. |

Ends at 2:51.
