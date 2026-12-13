# Lab checklist: everything the team still has to do (12 December 2026)

One laptop, three people. Do the steps **in this order**; the times are estimates. After each step, tell Claude in the
chat on this laptop ("step 3 done") and it updates the test report, poster, audit and Jira straight away.

Everything below runs on the **local copy** (`http://localhost:3000`). Never run tests that create accounts or orders on
the live site. The only live-site steps (4b, 6) just look at pages.

| Step | Who | What | Time |
|---|---|---|---|
| 1 | Judy | Set-up: local copy running, GitHub access, everyone's commit e-mail | 10 min |
| 2 | Thomas | Record the test-run video | 20 min |
| 3 | Susanah | Run the 62 manual test cases by hand and sign the Tester column | 2½–3 h |
| 4 | Susanah + Thomas | TC-58 with three first-time users (and 4b: Safari on an iPhone) | 30 min |
| 5 | Thomas | Review the 8 diagram drafts and the 17 new SE diagrams | 45–60 min |
| 6 | All | Record the narration for the demo video | 15 min |
| 7 | Each | Commit your own work under your own name, then Judy pushes | 15 min |
| 8 | Judy | Tell Claude; before the exam: print the poster | – |

While Susanah runs step 3 (the laptop is busy), Judy and Thomas find the three first-time users for step 4 and read
step 5's review points.

---

## 1. Set-up (Judy, 10 min)

1. The local copy should already be running. Check: open **http://localhost:3000** in Chrome. If it does not load,
   open two terminals in VS Code in the project folder (Terminal → New Terminal) and run one command in each:

   ```powershell
   npm run db:start
   ```

   ```powershell
   npm run dev
   ```

   Wait until the second one prints `Ready`, then reload the page.
2. **GitHub access.** Open https://github.com/judymeloukk/aysh-care2/settings/access (Judy is signed in). Susanah,
   Thomas and the instructor must be in the list. If someone is missing: **Add people** → their GitHub username → they
   accept the invitation from their e-mail (on their phone).
3. **GitHub username and commit e-mail of each member** (needed in step 7). Each person, on their own phone:
   github.com → profile picture → **Settings → Emails**. Copy the private address that looks like
   `12345678+username@users.noreply.github.com` (best: it keeps your real e-mail out of the public history); a verified
   e-mail listed there also works. Write them all down, with the GitHub usernames (the README lists them). Jumana and
   Marina are in the Web Programming team only:

   | Member | Name for commits | GitHub username | GitHub e-mail |
   |---|---|---|---|
   | Judy | Judy Melouk | judymeloukk | (already set on this laptop) |
   | Susanah | Susanah Elkess Dawoud | | |
   | Thomas | Thomas Fikry | | |
   | Jumana (web) | | | |
   | Marina (web) | | | |

   A commit counts for a member on GitHub only if its e-mail is one of the addresses on that member's GitHub account.

---

## 2. Test-run video (Thomas, 20 min)

The SE rubric asks for a video of the test cases being **run by hand**. Thomas does the clicks and speaks.

**Prepare (2 min).** Open Chrome at http://localhost:3000 and an **Edge InPrivate** window (Ctrl+Shift+N in Edge) at
the same address; put them side by side (Win+← and Win+→). Have a small picture ready to use as a prescription (any
PNG or JPG). Demo accounts: README → "Demo accounts".

**Record.** Start → **Snipping Tool** → the video-camera button → **+ New** → drag over the whole screen → click the
**microphone** button so it is on → **Start**. When finished: the red **Stop** button → **Save** (Ctrl+S) as
`docs\video\AyshCare_Test_Run.mp4` in the project folder. Keep it under 10 minutes; if the file is bigger than 95 MB,
do not commit it: tell Claude.

| # | Case | Click (Chrome unless it says Edge) | Say |
|---|---|---|---|
| 0 | Intro | Show the home page | "This is the test-run video of Aysh Care for Software Engineering Phase 2. I'm Thomas Fikry. I run our test cases by hand on a local copy of the same code as the live site, so no real data changes. Case numbers come from SRS version 2.2, section 13." |
| 1 | TC-01 Register | Type `localhost:3000/register`. Fill in a name, a new e-mail such as `video1@ayshcare.test`, a mobile number, and a password of your choice that meets the rules under the field (twice). Click **Create account**. | "TC-01, register with valid data. Expected: the account is created but inactive, and a verification e-mail is sent. … The page says check your e-mail. Pass." |
| 2 | TC-04 Verify | In File Explorer open `var\outbox`, open the newest `.eml` in Notepad, copy the link, paste it in Chrome. Then log in with the new account. | "TC-04: e-mails go to a folder on this local copy. I open the verification link … the account is now active and I can log in. Pass." |
| 3 | TC-20 Add to cart | Search **Star Pimple Patches**, open it, set quantity **2**, **Add to cart**, open the cart. | "TC-20, add to cart. Expected: the item and quantity appear in the cart. … Two in the cart. Pass." |
| 4 | TC-24 Bill | Stay on the cart; point at subtotal, delivery fee and total. | "TC-24: the server works out the bill: subtotal, delivery fee from the admin settings, and the total. Pass." |
| 5 | TC-33 Card declined | **Checkout** → fill in the delivery address (street, city, phone) and save it → **Card** → number `4000 0000 0000 0002`, any future expiry, any CVV → **Place order**. | "TC-33, a declined card. Expected: a clear message and no order. … Declined, no order created. Pass." |
| 6 | TC-32 Card approved | Change the number to `4242 4242 4242 4242` → **Place order**. | "TC-32, an approved card: the order is placed and paid. Pass." |
| 7 | TC-30 Prescription order | Add **Augmentin 1 g** to the cart → **Checkout** → **Place order** without a file (error) → choose your picture → **Place order**. Leave this order page open. | "TC-30, a prescription-only medicine. Without a prescription the order is refused; with one it is placed and waits for a pharmacist. Pass." |
| 8 | TC-38 + TC-43 Approve, live update | **Edge InPrivate**: log in as the **pharmacist** → **Prescriptions** → open the new order → **Approve prescription**. Watch the Chrome window. | "TC-38: the pharmacist approves the prescription. TC-43: the customer's order page changes by itself, without a reload, over Socket.IO. Both pass." |
| 9 | TC-09 Role-based access | **Chrome** (customer): type `localhost:3000/admin/users`. | "TC-09: a customer opening the admin area is refused. Pass." |
| 10 | TC-47 Confirm before hiding | **Edge**: log out, log in as the **admin** → **Products** → **Hide** on any product → **Cancel**. | "TC-47: hiding a product asks for confirmation first; Cancel changes nothing. Pass." |
| 11 | End | – | "All cases shown passed. The results of all 62 cases are in the manual test report in docs/testing. Thank you." |

---

## 3. Manual test run (Susanah, 2½–3 h)

1. Open `docs\team\AyshCare_Manual_Test_Sheet.pdf` (print it if a printer is free) and
   `docs\team\manual-results-by-hand.csv` in **VS Code** (not Excel: it may save the file with the wrong
   separators). Keep the commas between columns and do not type a comma inside a note.
   **Never change the demo accounts**: the cases that change a password, lock, deactivate or remove an account use
   your own test accounts (the sheet's Set-up column says which). If a demo account changes by mistake, run
   `npx tsx scripts/manual-test-prep.ts restore-demo`.
2. Go through TC-01 … TC-62 top to bottom, on http://localhost:3000, exactly as the sheet says. Cases marked **Prep**
   need one command first (in the "Set-up" column); type it in a VS Code terminal in the project folder. Cases marked
   **Review** cannot be done by hand: read the result in `docs\testing\AyshCare_Manual_Test_Report.pdf` and write
   "Reviewed".
3. For each case, type the result (Pass / Partial / Fail / Reviewed), notes, your initials and the time into the CSV and
   save. If a case fails, write exactly what you saw; do not fix anything.
4. TC-58 is step 4; leave its row for now.
5. Sign the paper sheet (if printed). Photograph the signed pages with your phone if you want them in the repo.

---

## 4. TC-58: three first-time users (Susanah facilitates, Thomas times, 30 min)

1. Open `docs\team\AyshCare_TC58_Script_and_Form.pdf`. Three people from the lab who have **never** used Aysh Care.
2. Before each user: follow "Before each user" on the sheet (local copy, demo customer, empty cart, home page).
3. Read "What to say" word for word. Thomas starts a phone stopwatch on "Go" and stops it when the order-placed page
   appears.
4. After the three users, type the records into `docs\team\tc58-results.csv` (in VS Code, no commas inside a cell) and set TC-58 in
   `manual-results-by-hand.csv` to Pass (all three under 5:00) or Fail.

**4b. Safari (TC-57, optional, 5 min).** If anyone has an iPhone: open **https://aysh-care2-production.up.railway.app**
in Safari and visit the home page, Medicines, one product, Search ("vitamin"), Log in, Register and Cart. Check that no
page scrolls sideways. Take one screenshot of each and send them to the laptop. Only look at pages: do not log in or
order on the live site.

---

## 5. Diagram review (Thomas, 30–45 min)

The 8 drafts in `docs\diagrams\` were generated from this build's code (`docs\diagrams\build_drafts.py`) and need a
human review before they go into the SE documents. Open each `.svg` in Chrome (drag it from File Explorer). If
something is wrong, open the `.drawio` at https://app.diagrams.net (**Open Existing Diagram** → the file), fix it, then
**File → Save** and **File → Export as → SVG** with the same name. Or write the problem down and tell Claude.

| Diagram | Check against | Points to check |
|---|---|---|
| SD-02 Login and Authentication | `server/http/middleware.ts`, auth routes and services | Log-in issues a 15-minute access cookie and a refresh token; refresh rotates the token; reuse of an old refresh token ends the whole session family; lock-out after 5 wrong passwords |
| SD-11 Track Order | `src/lib/live.ts`, `server/realtime/socket.ts` | The order page joins its order's Socket.IO room; a status change is pushed without a reload; cancel only while allowed |
| SD-12 Order Notifications | `server/jobs/queue.ts`, `server/adapters/notifier.ts` | Status change → Socket.IO event right away, e-mail through the pg-boss job queue after the database commit |
| PKG-01 Package Diagram | the folders `src/app`, `src/components`, `server/*` | Every package exists with that name; arrows point from the user of a package to the package it uses |
| PAT-01 Observer | stock observers and the event bus in `server/` | Low-stock observer and event bus as in the code |
| PAT-02 Adapter | `server/adapters/*.ts` | Payment gateway, file storage (Cloudinary or local) and notifier (SMTP or outbox) behind one interface each |
| PAT-03 Repository | `server/repositories/*.ts` | Product, user and settings repositories over the Prisma client or a transaction |
| OBJ-01 Object Diagram | a real order on the local copy | Values look like one real order: customer, order, items, payment, prescription |

Write your verdict per diagram ("correct" or what you changed) for the commit message in step 7.

**5b. The new SE diagrams (already committed, 15 min).** Every use case now has an activity diagram and a sequence
diagram. `docs\se\diagrams\COVERAGE.md` shows which diagram covers which use case. The new diagrams are UCD-02,
AD-04 … AD-11, SD-13 … SD-16 and SSD-13 … SSD-16, and they are also printed in the SRS v2.2 PDF (Figures 2a, 5a – 5h
and 8a – 8d). Open each `.svg` in `docs\se\diagrams\` in Chrome and check it against the use case description in
SRS section 8.4: same actor, same steps, and every alternative flow (A1, A2 …) shown. These files are generated by
`docs\diagrams\build_se.py`, so do not edit them in diagrams.net. If something is wrong, write it down and tell
Claude in the chat on this laptop; the diagram and the SRS figure are then fixed together.

---

## 6. Narration for the demo video (all, 15 min)

The demo video `docs\video\AyshCare_Demo.mp4` (2:51) has captions but no sound. The spoken lines and their start times
are in `docs\video\narration-script.md`. Speakers:

| Speaker | Lines (start times) | Part |
|---|---|---|
| Judy | 0:05, 0:09, 0:17, 0:29, 0:37, 0:50 | The live site: home, browse, search, details, phone |
| Susanah | 0:59, 1:07, 1:14, 1:19, 1:30, 1:34 | Ordering on the local copy, prescription upload |
| Thomas | 1:52, 1:57, 2:06, 2:11, 2:18, 2:24, 2:38, 2:47 | Pharmacist, live update, inventory, dashboard, admin, end |

1. Open the narration script on a phone (or print it) so every speaker can read their lines.
2. Do one silent practice run: play the video and read along. Start each line when its caption appears.
3. Record: Snipping Tool → video camera → **+ New** → the whole screen → **microphone on** → **Start**. Then open
   `AyshCare_Demo.mp4` and press F11 (full screen) in the video player, then play it. Each speaker reads their lines in
   turn; nobody else speaks. At the end: **Stop** → **Save** as `docs\video\AyshCare_Demo_Narrated.mp4`.
4. Watch it once. Redo it if a line is missing or late.

---

## 7. Commit each member's work under their own name (15 min)

Only commit work the person **did or reviewed**. Use PowerShell in VS Code, in the project folder. Replace the e-mail in
quotes with the one from step 1.3. Add files **by name** (never `git add .`).

**Susanah**: the results of steps 3 and 4.

```powershell
git add docs/team/manual-results-by-hand.csv docs/team/tc58-results.csv
```

```powershell
git -c user.name="Susanah Elkess Dawoud" -c user.email="SUSANAH-GITHUB-EMAIL" commit -m "Manual test run by hand (62 cases) and TC-58 with three first-time users"
```

**Thomas**: the reviewed diagrams (step 5) and the test-run video (step 2).

```powershell
git add docs/diagrams/SD-02-LoginAndAuthentication.drawio docs/diagrams/SD-02-LoginAndAuthentication.svg docs/diagrams/SD-11-TrackOrder.drawio docs/diagrams/SD-11-TrackOrder.svg docs/diagrams/SD-12-OrderNotifications.drawio docs/diagrams/SD-12-OrderNotifications.svg docs/diagrams/PKG-01-PackageDiagram.drawio docs/diagrams/PKG-01-PackageDiagram.svg docs/diagrams/PAT-01-ObserverPattern.drawio docs/diagrams/PAT-01-ObserverPattern.svg docs/diagrams/PAT-02-AdapterPattern.drawio docs/diagrams/PAT-02-AdapterPattern.svg docs/diagrams/PAT-03-RepositoryPattern.drawio docs/diagrams/PAT-03-RepositoryPattern.svg docs/diagrams/OBJ-01-ObjectDiagram.drawio docs/diagrams/OBJ-01-ObjectDiagram.svg docs/diagrams/build_drafts.py
```

```powershell
git -c user.name="Thomas Fikry" -c user.email="THOMAS-GITHUB-EMAIL" commit -m "Diagrams for this build: SD-02, SD-11, SD-12, PKG-01, PAT-01..03, OBJ-01 (generated drafts, reviewed by Thomas)"
```

```powershell
git add docs/video/AyshCare_Test_Run.mp4
```

```powershell
git -c user.name="Thomas Fikry" -c user.email="THOMAS-GITHUB-EMAIL" commit -m "Test-run video: manual test cases run by hand"
```

If Thomas changed a diagram, say what in the message, for example `... reviewed by Thomas; SD-12 arrow order fixed`.

**Judy**: the narrated demo video.

```powershell
git add docs/video/AyshCare_Demo_Narrated.mp4
```

```powershell
git commit -m "Demo video with the team's narration"
```

**Web team (all five, before the web defense on 14 December).** No laptop needed: each member opens their own file in
[`docs/team/notes/`](notes/) on github.com, writes about their part in their own words, and commits it with
**Create a new branch … and start a pull request**. Judy merges the pull requests at least one hour before the defense.
Tell Claude Jumana's and Marina's full names, student IDs and GitHub usernames for the README team table.

**Check, then push (Judy).** The first command must show each member's own name and e-mail on their commits.

```powershell
git log -5 --format="%h  %an <%ae>  %s"
```

```powershell
git push origin main
```

`-c user.name=… -c user.email=…` applies to that one commit only; it makes the member both author and committer.
Pushing from Judy's GitHub login does not change who the commit belongs to.

---

## 8. After the lab

- Tell Claude which steps are done. It updates `docs/testing` (report and PDF), the poster, `docs/REQUIREMENTS-AUDIT.md`
  and Jira (TC-58 → Done when all three users pass, OMSW-31 / OMSW-36 accordingly), and checks CI and the live site.
- **Before the exam:** print `docs/poster/AyshCare_Poster_60x100.pdf` at a print shop: **60 × 100 cm, portrait, 100 %
  scale** (no "fit to page"), on matte or satin paper. Bonus B5 counts only when the poster is printed. If TC-58 passes
  in step 4, tell Claude first so the "59 / 62" figure on the poster becomes "60 / 62".
- **Before the web defense (14 December) and on 22 December (the day before the SE exam):** turn Railway's Serverless off so the site does not sleep (README →
  Deployment explains how). Turn it back on after the exam.
