# User flows

> **Status: proposal.** Every flow here needs the team leader's approval before it is built. Each module owner reviews the flows for their module and adds comments or changes.

## Review tracker

| Flow | Module owner | Reviewer | Status |
| --- | --- | --- | --- |
| [Sign-up and login](#sign-up-supplier) | George (screens) + Ephraim (database and auth API) | Ephraim | Drafted — awaiting George |
| [Add an invoice](#2-add-an-invoice) | George | George | To review |
| [Buyer confirms](#3-buyer-confirms) | Kelvin | Kelvin | To review |
| [Request financing → split settlement](#4-request-financing) | Ephraim | Ephraim | To review |
| [Side flows](#side-flows-when-things-go-wrong) | Kondwani (fraud) + owners | Kondwani | To review |
| [Admin flows](#admin-flows) | Kondwani (dashboards) + Ephraim (accounts) | Kondwani | To review |
| [Helper flows](#helper-flows-should-have) | Kondwani | Kondwani | To review |
| [Test scenarios for every flow](#testing) | Rhoda | Rhoda | To review |

When you review a flow, check: are the steps right, is anything missing, and is it simple enough for a demo? Then update its status.

## Users

Four roles use the system (details in [roles-and-auth.md](roles-and-auth.md)):

| Role | Main flows |
| --- | --- |
| **Supplier** | Sign-up, add an invoice, request financing, track wallets and settlement |
| **Buyer** | Buyer confirms, pays on the due date |
| **Zamtel-Admin** | Manage accounts, monitor payments and settlement, release held payouts |
| **ZRA-Admin** | Oversight: verification, VAT remittance, credit-note and risk reviews, audit log |

The lender and the ZRA VSDC are simulated services, not users.

## Sign-up (supplier)

Goal: a supplier is signed up in about a minute. Details only the lender needs (NRC, PACRA, consent, payout wallet) are asked for later, the first time the supplier requests financing.

| Step | Screen | User enters | What happens |
| --- | --- | --- | --- |
| 1 | Email | Email address | Our auth API emails a 6-digit code over SMTP. **Real and free.** |
| 2 | Email code | The code from the email | Email is verified. |
| 3 | Phone number | Mobile number, e.g. `0977123456` | An SMS code is sent through the **Africa's Talking sandbox**. **SIMULATION:** it appears in the Africa's Talking online simulator, not on the user's phone. |
| 4 | Business | TPIN | The app checks the TPIN with the mock ZRA service and shows the registered business name: *"Kafue Demo Supplies Ltd — is this you?"* The user taps **Yes**. |
| 5 | PIN | A 4-digit PIN | The PIN is stored hashed in PostgreSQL. **It is never sent anywhere.** |
| — | Done | — | Account is **Verified** if ZRA confirms the TPIN is compliant, otherwise **Pending review**. Only verified suppliers can request financing. |

On the phone-number screen the app shows:

> **SIMULATION:** SMS codes are shown in the Africa's Talking test simulator, not sent to your phone. Use the code from your email to sign in.

### Code vs PIN

- **Code:** one-time, 6 digits, sent *to* the user (by email, and by simulated SMS) to prove the address or number is theirs.
- **PIN:** chosen *by* the user, 4 digits, stored hashed in our database, used to log in next time.

## Login (returning user)

1. Phone number or email
2. PIN
3. In. The auth API issues a session carrying the user's role (Supplier, Buyer, Zamtel-Admin or ZRA-Admin), and the app opens that role's home screen.

Zamtel-Admin and ZRA-Admin accounts are created in the database (seeded), never through sign-up. They log in with email and PIN.

## Asked later: first financing request

| What | Why it waits until then |
| --- | --- |
| Zamtel Money wallet number | Money only needs somewhere to go once there is an advance |
| Consent to share the invoice with the lender | Consent is clearest right before the data is shared |
| NRC and PACRA number (if the lender needs them) | Only lenders need these; nobody else sees the question |

## Why SMS is simulated

ZRA will test the app themselves, so a code must really arrive: that is the email code. Live SMS through Africa's Talking costs money per message, so the SMS step uses the free sandbox for the prototype. Going live later means switching to a paid Africa's Talking account (our auth API calls Africa's Talking directly); the app itself doesn't change.

FR-A-003 allows this: *"phone-based OTP and a secure PIN **or another approved authentication method**."*

## Note for ZRA testers

> **Testing Smart-Factor:** Sign up with your **email address**; your sign-in code will arrive there. SMS codes to your phone are **simulated** in this prototype (via Africa's Talking's test environment) to avoid live messaging costs; live SMS can be switched on in production. All ZRA, Zamtel Money and lender connections are demonstrations using sample data. Please use the sample TPINs provided, not real taxpayer details.

---

# The main flow (the demo story)

The core transaction, in order. Each step needs the one before it.

**Sign-up → Add invoice → Buyer confirms → Request financing → Lender pays → VAT to ZRA → Buyer pays and money splits → Track and reconcile**

Worked example used in every flow: K116,000 invoice (K100,000 net + K16,000 VAT), 60-day terms, 80% advance, 2.5% fee. Demo values only.

## 2. Add an invoice

**Owner:** George (Module 1) · uses Kelvin's mock ZRA service

1. Supplier taps **Add invoice**.
2. Scans the Smart Invoice QR code, or types the Mark ID (e.g. `ZRA-MK-000123`).
3. Types the **buyer TPIN** and the **total amount** from the invoice.
4. The app fetches the invoice from the mock ZRA service and shows: invoice number, supplier, buyer, date, net, VAT and total. Labelled **SIMULATION**.
5. If everything matches → status **Verified**, and the buyer is notified.

Rejected with a clear reason when: the Mark ID is unknown, the signature check fails, the buyer TPIN or amount doesn't match, or the Mark ID is already registered.

## 3. Buyer confirms

**Owner:** Kelvin (Module 2)

1. Buyer gets a notification: *"Kafue Demo Supplies submitted invoice INV-2026-0042 for K116,000."*
2. Opens the invoice and checks the details.
3. Chooses one:
   - **Confirm delivery** → then **Commit to pay K116,000 on 31 Jan 2027**
   - **Dispute** (with a reason) → financing is blocked
   - **Ask a question** → supplier is notified
4. The decision, the buyer's name and the time are recorded.

The app blocks the confirmation if the buyer's TPIN doesn't match the invoice's buyer TPIN.

## 4. Request financing

**Owner:** Ephraim (Module 3)

1. On a confirmed invoice, supplier taps **Get paid early**.
2. First time only: enter the Zamtel Money wallet number, accept consent to share the invoice with the lender (see "Asked later" above).
3. The app shows the offer, calculated by the rules engine:

   | | |
   | --- | ---: |
   | Advance today (80% of K100,000 net) | K80,000 |
   | → To your VAT wallet (locked for ZRA) | K16,000 |
   | → To your operating wallet | K64,000 |
   | Lender fee | K2,000 |
   | Repaid to lender from buyer's payment | K82,000 |

4. Supplier taps **Accept** (or **Decline**).

Blocked if the invoice isn't verified, the buyer hasn't committed, or the invoice is already financed.

## 5. Lender decides and pays

**Owner:** Ephraim (Module 3) · mock lender

1. The request goes to the mock lender (labelled **SIMULATION**).
2. Lender approves → status **Financed**.
3. Day 1: K64,000 lands in the operating wallet, K16,000 in the VAT wallet.
4. Supplier sees both balances update.

If the lender rejects, the supplier sees the reason. If the lender service is down, the status shows **Pending**, never success.

## 6. VAT goes to ZRA

**Owner:** Ephraim (Module 3)

1. The VAT wallet can only be used to pay ZRA; the supplier can't spend it.
2. Before the VAT due date (the 18th), the app reminds the supplier.
3. The K16,000 is paid to ZRA through the normal VAT return (simulated).

The app never claims the K16,000 is the supplier's final VAT bill — input VAT and adjustments still apply.

## 7. Buyer pays and the money splits

**Owner:** Ephraim (Module 3) · mock Zamtel Money

1. Due date: the buyer pays K116,000 through Zamtel Money (simulated).
2. The app splits it automatically:
   - K82,000 → lender (advance + fee)
   - K34,000 → supplier
3. Each payment is recorded with amount, destination, time and reference.
4. Status → **Settled**.

If the payment notification arrives twice, nobody is paid twice.

## 8. Track and reconcile

**Owner:** Ephraim (Module 3)

Everyone sees their side of the deal. Final result:

| Supplier | ZRA | Lender |
| ---: | ---: | ---: |
| K98,000 | K16,000 | +K2,000 fee |

Totals always add up to the invoice (K116,000). Any mismatch is flagged.

---

# Side flows (when things go wrong)

**Owner:** Kondwani (fraud rules and audit), with the owner of each affected step.

| Flow | Trigger | What happens | Step owner |
| --- | --- | --- | --- |
| Rejected invoice | Unknown Mark ID, bad signature, mismatch, duplicate | Clear reason shown; nothing moves forward | George / Kelvin |
| Buyer disputes | Goods not delivered or wrong | Invoice marked **disputed**; financing blocked | Kelvin |
| Double financing | Supplier tries to finance the same invoice twice | Blocked | Ephraim |
| Credit note after financing | Supplier issues a credit note in ZRA after the advance | **Frozen**, amounts **recalculated**, everyone **alerted**, the **ZRA-Admin** reviews and decides. Not blocked. | Ephraim + Kondwani |
| Wallet change | Payout wallet changed just before settlement | Payout **held** until the supplier re-verifies; the **Zamtel-Admin** releases it | Kondwani |
| Unusually large invoice | Far above the supplier's usual invoices | Flagged for the **ZRA-Admin** to review, not rejected | Kondwani |
| Buyer pays late | Due date passes | Marked **overdue**; reminders sent | Ephraim |
| Service down | Mock ZRA, lender or Zamtel unavailable | Shows **pending** or **failed**, never success | Each owner |

Every one of these is written to the audit log.

---

# Admin flows

| Flow | Role | What happens | Owner |
| --- | --- | --- | --- |
| Manage accounts | Zamtel-Admin | Creates buyer accounts; suspends, reactivates or deactivates an account with a reason. Logged. | Ephraim (auth API) + Kondwani (screen) |
| Payments dashboard | Zamtel-Admin | Wallets, collections, payouts and settlements; held payouts, overdue invoices and failed payments to act on | Kondwani (screen) + Ephraim (data) |
| Release a held payout | Zamtel-Admin | After the supplier re-verifies a changed wallet, the admin releases the payout. Logged. | Kondwani |
| Oversight dashboard | ZRA-Admin | Verified invoices, supplier compliance, VAT set aside and remitted, flags raised | Kondwani |
| Review a flag | ZRA-Admin | Opens a frozen invoice, large-invoice flag or failed business verification, records the outcome. Logged. | Kondwani |
| Audit log | Zamtel-Admin, ZRA-Admin | Reads the hash-chained history and checks the chain is unbroken | Kondwani |

Admins never edit invoices, change amounts or move money by hand.

---

# Helper flows (should-have)

**Owner:** Kondwani (Module 4)

| Flow | Who | What happens |
| --- | --- | --- |
| Virtual Assistant | Supplier, buyer | Explains statuses, answers questions, points to the right screen. Never approves, pays or decides tax. Says so when it can't answer. |
| Business health dashboard | Supplier | Outstanding invoices, expected payments, VAT set aside, simple cash-flow hints labelled **estimates** |

---

# Testing

**Owner:** Rhoda (Module 5)

Each flow above needs at least one test scenario. Minimum set from the requirements spec:

- Valid invoice all the way to settlement
- Unknown invoice rejected
- Data mismatch rejected or flagged
- Duplicate invoice blocked
- Double financing blocked
- Credit note after financing: frozen, recalculated, alerted
- Buyer identity mismatch blocked
- Wallet change: payout held
- Settlement: repeated payment notification doesn't pay twice
- Assistant refuses to approve, pay or decide tax
- Dashboards labelled as estimates
- Every simulated screen shows **SIMULATION**
- Each role sees only its own screens and data; Supplier and Buyer cannot open admin screens

# Build order (hackathon)

1. Main flow 2 → 3 → 4 → 5 → 7 — the full demo story
2. Two side flows that impress judges: **credit note after financing** and **double financing blocked**
3. Then the assistant or dashboards if time allows
