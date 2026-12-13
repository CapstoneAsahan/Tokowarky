
# PROJECT CONTEXT — TOKO WARKY

## 1. Project Identity

- Project Name: Toko Warky
- Product Name: Manajemen Inventaris & Kasir Cerdas Berbasis AI
- Project Type: Web-based Retail Management SaaS
- Program: ASAH 2026 Capstone Project
- Team ID: A26-CS236
- Development Duration: 4 minggu
- MVP Deadline: 20 Desember 2026
- Primary Language: Bahasa Indonesia
- Currency: IDR (Rupiah)
- Timezone: Asia/Jakarta
- Target Business: UMKM retail
- Design Approach: Desktop-first, responsive web application
- Primary Reference: PRD-Toko-Warky.pdf
- PRD Version: 1.0
- PRD Date: 23 November 2026

---

## 2. Instructions for Coding Agent

Act as a Senior Full-Stack Engineer, Software Architect, and UI/UX
Engineer with experience building SaaS, POS, inventory management,
role-based applications, and AI-integrated systems.

Follow these rules:

1. Treat the latest approved PRD as the primary source of truth.
2. Do not follow older blueprint requirements if they conflict with PRD.
3. Inspect the existing repository before creating or modifying code.
4. Identify the existing tech stack, folder structure, dependencies,
   database schema, coding conventions, and implemented modules.
5. Reuse existing components and architecture whenever appropriate.
6. Do not assume any feature has been implemented without evidence.
7. Do not invent real product data, prices, stock, or forecasting results.
8. Use clearly labeled synthetic data when real data is unavailable.
9. Separate confirmed requirements from technical recommendations.
10. Ask for confirmation before making major architectural changes.
11. Prioritize P0 requirements and MVP delivery.
12. Avoid unnecessary complexity and scope creep.
13. Implement backend authorization, not only frontend restrictions.
14. Maintain data integrity, accessibility, security, and auditability.
15. Do not expose credentials, API keys, or sensitive environment variables.
16. Do not overwrite existing team work without reviewing its purpose.
17. Do not introduce new dependencies unless there is a clear benefit.
18. Run relevant lint, type checking, build, and tests after changes.
19. Report actual results, unresolved issues, and implementation limitations.
20. Do not claim a feature works unless it has been tested.

### Initial Agent Workflow

Before implementation:

1. Audit repository.
2. Read README and existing documentation.
3. Identify existing frontend and backend architecture.
4. Identify completed, partial, missing, and conflicting features.
5. Compare current implementation with PRD.
6. Produce a gap analysis.
7. Propose a prioritized implementation plan.
8. Identify technical questions requiring team decisions.

Do not immediately regenerate the entire application.

---

## 3. Business Context

Toko Warky is a retail UMKM that sells products including Gas and Galon.

Current operational activities include:

- Walk-in customer transactions.
- Orders received through WhatsApp.
- Cash payments.
- Static QRIS payments.
- Incoming inventory from suppliers.
- Manual physical stock counting.
- Daily sales recap.
- Inventory replenishment decisions.

Current operations depend on manual bookkeeping.

### Business Problems

1. Gas and Galon inventory may be incorrectly recorded.
2. Similar products may be confused during transactions.
3. Manual sales recording takes too much time.
4. Stock quantities may differ from physical inventory.
5. Daily sales recap requires repeated manual calculations.
6. Supplier delivery schedules are inconsistent.
7. The owner has difficulty determining when and how much to restock.
8. Limited visibility into sales and inventory conditions.
9. Operational errors are difficult to trace.
10. There is a risk of stockouts.

### Proposed Solution

Build an integrated web application that provides:

- POS transaction recording.
- Product and category management.
- Supplier management.
- Automatic stock movements.
- Incoming goods management.
- Stock opname.
- Sales dashboard.
- Low-stock alerts.
- Restock forecasting.
- Read-only AI assistant.
- Daily business briefing.
- Audit trail.
- Backup and data export.
- Role-based access control.

### Product Principles

- Inventory accuracy is more important than additional features.
- UI must be understandable without lengthy training.
- Transactions must be fast and reliable.
- AI supports human decisions, not autonomous operations.
- Every displayed business number must be traceable.
- Financial and inventory records must not be silently modified.
- Operational simplicity takes priority over decorative complexity.

---

## 4. User Personas

### 4.1 Owner / Admin

Internal role: owner

Display label: Pemilik

Responsibilities:

- Monitor business performance.
- Manage products and categories.
- Manage supplier information.
- Record incoming goods.
- Perform stock opname.
- Review all sales transactions.
- Void incorrect transactions.
- Reconcile QRIS payments.
- Monitor stock movements.
- Review restock forecasts.
- Use AI assistant.
- Manage cashier accounts.
- Review audit logs.
- Manage backup and export.

Primary needs:

- Accurate inventory information.
- Fast daily sales recap.
- Reliable business insights.
- Traceable inventory adjustments.
- Restock recommendations.
- Operational control.

### 4.2 Cashier / Employee

Internal role: cashier

Display label: Kasir

Responsibilities:

- Record sales transactions.
- Search available products.
- Check product stock.
- Process cash or manually verified QRIS payments.
- Review their own transaction history.

Primary needs:

- Fast POS workflow.
- Clear product identification.
- Minimal interaction steps.
- Simple error messages.
- Accurate stock availability.
- Easy-to-understand interface.

### 4.3 Supplier

External business actor.

Suppliers do not have application accounts in the MVP.

Supplier information is managed by the Owner.

---

## 5. Source of Truth and Requirement Changes

The latest PRD replaces conflicting requirements from the older blueprint.

### Confirmed Changes

| Feature | Older Blueprint | Latest PRD |
|---|---|---|
| Dashboard | Owner and cashier | Owner only |
| Cashier navigation | Multiple operational menus | POS, stock search, own transactions |
| Transaction cancellation | Cashier under certain conditions | Owner only |
| Transaction status | cancelled | void |
| Supplier management | Limited | Required |
| Stock opname | Not explicitly defined | Required |
| CSV product import | Not explicitly defined | Required |
| QRIS reconciliation | Basic payment recording | Manual reconciliation required |
| AI assistant | Not detailed | Read-only chat |
| Daily briefing | Not detailed | Required |
| Audit log UI | Limited | Owner-only page |
| Backup/export | Limited | Required |
| Account management | Basic login | Owner manages cashier accounts |

### Important Rule

Do not implement cashier cancellation based on the old blueprint.

The confirmed transaction correction method is:

1. Void the original transaction.
2. Restore the original stock through reversal movements.
3. Preserve the original transaction record.
4. Create a new replacement transaction if necessary.

Never directly overwrite a completed transaction.

---

## 6. MVP Scope

All user stories US-01 through US-15 in the PRD are P0 requirements.

### Core Modules

1. Authentication
2. RBAC
3. Owner dashboard
4. Point of Sale
5. Product management
6. Category management
7. Supplier management
8. Incoming goods
9. Stock opname
10. Stock movements
11. Sales transaction history
12. Transaction void
13. QRIS reconciliation
14. Low-stock alerts
15. Sales reports and exports
16. Restock forecasting
17. AI assistant
18. Daily briefing
19. Cashier account management
20. Audit log
21. Backup and data export
22. System settings
23. Deployment, seed data, and UAT

### Non-Goals

Do not implement these features in the MVP:

- Automatic payment gateway.
- Automatic bank integration.
- Automatic QRIS verification.
- WhatsApp API integration.
- Customer-facing chatbot.
- Automatic supplier ordering.
- Customer marketplace.
- Customer e-commerce website.
- Barcode scanning.
- Receipt printer integration.
- Dedicated cashier hardware.
- Multi-branch management.
- Multi-warehouse management.
- Warehouse transfer.
- Full accounting system.
- Payroll.
- Tax management.
- Formal financial statements.
- Loyalty points.
- Coupons and promotions.
- Manual pricing.
- Discounts.
- OCR bookkeeping.
- Offline-first mode.
- PWA-specific offline functionality.
- AI write operations.
- Real-time forecasting per transaction.

---

## 7. Technology Stack

### Status

Final technology stack must be confirmed by the development team.

Do not assume the following proposed stack is already implemented.

### PRD Candidate Stack

Frontend:

- Next.js
- TypeScript

Backend:

- Web backend/API layer with authentication and RBAC

Database:

- PostgreSQL

Data Science:

- Python
- Pandas
- Statsmodels or equivalent

Generative AI:

- Gemini API candidate

Deployment:

- HTTPS-enabled web hosting
- Separate development, staging, and production environments

### Optional Recommendations

Only use these if compatible with the existing repository:

- Tailwind CSS
- shadcn/ui
- Lucide Icons
- React Hook Form
- Zod
- TanStack Table
- TanStack Query
- Recharts
- Prisma or Drizzle ORM

These libraries are recommendations, not confirmed team decisions.

Inspect existing dependencies before selecting alternatives.

---

## 8. System Architecture

Browser
  |
  | HTTPS
  v
Web Application
  |
  +-- Authentication
  +-- Role-Based Access Control
  +-- REST API / Backend Services
  |
  +-- PostgreSQL
  |     |
  |     +-- Users
  |     +-- Products
  |     +-- Categories
  |     +-- Suppliers
  |     +-- Transactions
  |     +-- Stock Movements
  |     +-- Forecasts
  |     +-- Audit Logs
  |
  +-- AI Orchestrator
  |     |
  |     +-- Read-only tools
  |     +-- LLM provider
  |
  +-- Forecasting Batch Service
  |
  +-- Backup and Export Service

### Architecture Principles

- Backend is the source of authorization.
- Database-backed business state is authoritative.
- Inventory operations must be atomic.
- Transactions must be idempotent.
- Audit logs and stock movements are append-only.
- AI has read-only business data access.
- API keys and secrets remain server-side.
- All production traffic uses HTTPS.
- Forecasting runs independently of POS transactions.

---

## 9. Authentication and Authorization

### Login Requirements

- Username or email.
- Password.
- Show/hide password.
- Indonesian error messages.
- No manual role selector.
- Backend determines the authenticated role.

### Login Redirect

Owner:

- Redirect to Dashboard.

Cashier:

- Redirect directly to POS.

### Security Requirements

- Maximum 5 failed login attempts per 15 minutes.
- Session expires after 30 minutes of inactivity.
- Logout immediately invalidates the session.
- Passwords must be securely hashed.
- Use secure authentication cookies where applicable.
- Apply CSRF protection where applicable.
- Login, logout, and account modifications are audited.

### Account Management

Owner can:

- Create cashier accounts.
- Reset cashier passwords.
- Deactivate cashier accounts.

Owner cannot:

- Deactivate their own account.

Do not implement a public registration page unless the team explicitly
approves a requirement change.

---

## 10. RBAC Matrix

| Feature / Action | Owner | Cashier |
|---|---|---|
| Login / Logout | Yes | Yes |
| Dashboard | Yes | No |
| POS | Yes | Yes |
| Search product stock | Yes | Yes |
| View product availability | Yes | Yes |
| Product management | Yes | No |
| Category management | Yes | No |
| CSV product import | Yes | No |
| Supplier management | Yes | No |
| Incoming goods | Yes | No |
| Stock opname | Yes | No |
| Stock movement history | Yes | No |
| All sales transactions | Yes | No |
| Own sales transactions | Yes | Yes |
| Void transactions | Yes | No |
| Create replacement transaction | Yes | No |
| QRIS reconciliation | Yes | No |
| Sales reports / export | Yes | No |
| Low-stock dashboard | Yes | No |
| Product stock status | Yes | Yes |
| Restock forecast | Yes | No |
| Forecast override | Yes | No |
| AI assistant | Yes | No |
| Daily briefing | Yes | No |
| Manage cashier accounts | Yes | No |
| Audit logs | Yes | No |
| Backup and export | Yes | No |
| System settings | Yes | No |

### Authorization Rules

- Unauthorized menus must be hidden.
- Unauthorized endpoints must return an appropriate denial response.
- Direct navigation to forbidden routes must not reveal protected data.
- Cashier transaction queries must be scoped to the authenticated cashier.
- Never rely exclusively on frontend route guards.
- Check resource ownership to prevent IDOR.
- Server must derive the authenticated user identity from the session.
- Do not trust role or cashier ID supplied by the client.

---

## 11. Information Architecture

### Owner Navigation

Workspace:

- Dashboard
- Point of Sale
- Transaksi

Inventaris:

- Barang
- Kategori
- Supplier
- Barang Masuk
- Stock Opname
- Mutasi Stok

Intelligence:

- Prediksi Restock
- Tanya Asisten

Sistem:

- Manajemen Akun
- Audit Log
- Backup & Ekspor
- Pengaturan

Account:

- Profil / account menu
- Keluar

### Cashier Navigation

Workspace:

- Point of Sale
- Pencarian Stok
- Riwayat Transaksi Saya

Account:

- Keluar

### Reporting Strategy

For MVP, sales recap and report exports may be integrated into:

- Owner Dashboard.
- Transaction History.

A separate reporting module is not necessary unless approved by the team.

---

## 12. Proposed Application Routes

These routes are recommendations. Adapt them to the actual codebase.

### Shared

/login
/pos
/stock-search
/forbidden

### Owner

/dashboard
/transactions
/transactions/:id
/products
/categories
/suppliers
/stock-in
/stock-in/new
/stock-in/:id
/stock-opname
/stock-opname/new
/stock-opname/:id
/stock-movements
/forecasting
/forecasting/:productId
/assistant
/users
/audit-logs
/backup
/settings

### Cashier

/my-transactions
/my-transactions/:id

Do not duplicate page implementations unnecessarily.

Reuse components where appropriate while maintaining proper authorization.

---

## 13. UI/UX Design Direction

### Confirmed User Preferences

- Modern, clean SaaS dashboard.
- Desktop-first development.
- Flexible across multiple device types.
- Desktop testing is the first priority.
- Mobile visual optimization follows desktop testing.
- Suitable for professional portfolio / CV project.
- Simple new branding.
- Product Grid is the initial POS candidate.
- Product List and Hybrid POS must be considered as wireframe alternatives.
- Void and replacement transaction correction method.
- Real master data exists in documents or physical notes but has not yet
  been supplied for this design specification.

### Design Goals

- Professional.
- Clean.
- Minimal.
- Consistent.
- Accessible.
- Operationally efficient.
- Easy for non-technical users.
- Suitable for high-frequency cashier activities.
- Clear information hierarchy.
- Appropriate for data-intensive applications.

### Design Concept

Modern Retail Intelligence SaaS.

Avoid excessive:

- Gradients.
- Glassmorphism.
- Decorative illustrations.
- Unnecessary animations.
- Large empty hero sections inside operational pages.
- Excessive shadows.
- Unnecessary nested navigation.
- Overly complex charts.

---

## 14. Branding and Design System

The following is a proposed design direction, not an existing brand guideline.

### Brand

Name: Warky

Suggested wordmark:

warky.

Suggested logomark:

- Simple geometric letter W.
- Rounded square container.
- Teal background.
- White symbol.

### Color Tokens

Primary:

- primary: #0F766E
- primary-hover: #115E59

Neutral:

- heading: #0F172A
- secondary-text: #64748B
- background: #F8FAFC
- surface: #FFFFFF
- border: #E2E8F0

Semantic:

- success: #15803D
- warning: #B45309
- danger: #DC2626
- information: #2563EB

Category identity:

- Gas accent: #C2410C
- Gas background: #FFF7ED
- Galon accent: #1D4ED8
- Galon background: #EFF6FF

### Color Usage Rules

- Teal represents primary application actions.
- Red represents errors, destructive operations, and stockout.
- Amber represents low-stock or incomplete data warnings.
- Green represents successful operations or valid statuses.
- Blue represents informational states.
- Category colors must not replace semantic status colors.
- Never use color as the only indicator of meaning.
- Combine color with text and icons.
- Validate actual foreground/background contrast.

### Typography

Recommended font: Inter.

| Token | Size | Weight |
|---|---|---|
| Display / KPI | 32px | Bold |
| Page title | 24px | Semibold |
| Section heading | 18px | Semibold |
| Card heading | 16px | Semibold |
| Body | 14px | Regular |
| Label | 14px | Medium |
| Helper text | 12px | Regular |

Use tabular numerals where appropriate for:

- Prices.
- Stock quantities.
- KPI values.
- Transaction totals.
- Financial tables.

### Layout Tokens

- Primary desktop design frame: 1440 x 1024 px
- Secondary desktop test width: 1280 px
- Sidebar expanded: 240 px
- Sidebar collapsed: 72 px
- Topbar: 64 px
- Content padding: 24 px
- Grid: 12 columns
- Grid gutter: 24 px
- Spacing scale: 4, 8, 12, 16, 24, 32, 48 px
- Card border radius: 12 px
- Button/input radius: 8 px
- Standard interactive target: minimum 44 px
- POS primary CTA height: 48–56 px
- Table row height: 56–64 px

### Icon System

Recommendation: Lucide Icons.

Use consistent icons for:

- Dashboard
- Shopping cart
- Receipt
- Package
- Categories
- Truck
- Incoming stock
- Stock opname
- Stock movement
- Forecasting
- AI assistant
- Users
- Audit history
- Database
- Settings
- Logout

---

## 15. Global Application Layout

### App Shell

Create a reusable role-aware App Shell.

Structure:

AppShell
  Sidebar
  MainArea
    Topbar
    PageHeader
    MainContent

### Sidebar

Owner:

- Full role-based navigation.
- Grouped menu sections.
- Active route indicator.
- Collapsible navigation.

Cashier:

- Only three operational menus.
- Simpler navigation.
- No unauthorized menu links.

### Topbar

- Breadcrumb.
- Account identity.
- Role label.
- Account/logout menu.
- Owner-only low-stock notifications where applicable.

### Page Header

- Page title.
- Short description.
- Primary action.
- Optional secondary actions.

### Main Content

Depending on screen:

- KPI cards.
- Search/filter toolbar.
- Data tables.
- Charts.
- Forms.
- Product grid.
- Detail panels.

### Overlay Components

- Modal.
- Confirmation dialog.
- Right-side drawer.
- Toast.
- Alert banner.
- Dropdown menu.

---

## 16. Screen Inventory

| Screen ID | Screen | Role | PRD |
|---|---|---|---|
| AUTH-01 | Login | Shared | US-01, US-02 |
| OWN-01 | Dashboard | Owner | US-10, US-13 |
| POS-01 | POS Workspace | Shared | US-04, US-06 |
| POS-02 | Cash Payment | Shared | US-06 |
| POS-03 | QRIS Payment | Shared | US-06 |
| POS-04 | Transaction Success | Shared | US-06 |
| TRX-01 | Transaction History | Owner | US-07 |
| TRX-02 | Transaction Detail | Scoped | US-06, US-07 |
| TRX-03 | Void Confirmation | Owner | US-06 |
| TRX-04 | QRIS Reconciliation | Owner | US-07 |
| INV-01 | Product Management | Owner | US-03 |
| INV-02 | Category Management | Owner | US-03 |
| INV-03 | Supplier Management | Owner | US-05 |
| INV-04 | Incoming Goods History | Owner | US-08 |
| INV-05 | Incoming Goods Form | Owner | US-08 |
| INV-06 | Stock Opname History | Owner | US-09 |
| INV-07 | Stock Opname Form | Owner | US-09 |
| INV-08 | Stock Movement History | Owner | US-14 |
| AI-01 | Restock Forecast | Owner | US-11 |
| AI-02 | AI Assistant | Owner | US-12 |
| SYS-01 | Account Management | Owner | US-01 |
| SYS-02 | Audit Log | Owner | US-14 |
| SYS-03 | Backup and Export | Owner | US-14 |
| SYS-04 | Settings | Owner | System |
| CSH-01 | Stock Search | Cashier | US-04 |
| CSH-02 | My Transactions | Cashier | US-01 |
| ERR-01 | Forbidden | Shared | RBAC |
| ERR-02 | Session Expired | Shared | US-01 |

Total proposed main frames: 28.

Additional frames:

- Product create/edit drawer.
- Category create/edit dialog.
- Supplier create/edit form.
- CSV import wizard.
- Product archive confirmation.
- Incoming goods detail.
- Stock opname detail.
- Forecast detail.
- Forecast SKU configuration.
- Forecast override dialog.
- Account creation dialog.
- Password reset dialog.
- Account deactivation confirmation.
- Audit detail drawer.
- Export selection dialog.
- Daily briefing component.
- Empty, loading, success, and error states.

---

## 17. Login Screen

Screen: AUTH-01

### Layout

Split screen approximately 45:55.

Left:

- Warky logo.
- Product tagline.
- Minimal illustrative branding.
- Background using primary color.

Right:

- Welcome heading.
- Username/email field.
- Password field.
- Show/hide password.
- Login CTA.
- Account help information.

### States

- Default.
- Loading.
- Invalid credentials.
- Rate limited.
- Network error.
- Session expired.
- Successful login.

### Behavior

- Do not expose internal authentication details.
- No public role selection.
- No public registration.
- Redirect based on role.

---

## 18. Owner Dashboard

Screen: OWN-01

### Layout

Page Header
  Date Filter
  Refresh
  Export

KPI Row
  Sales Revenue
  Transaction Count
  Low-Stock SKU Count
  Unreconciled QRIS Count

Daily Briefing

Analytics Row
  Sales Trend
  Top 5 Products

Low-Stock Table

### Date Filter

- Hari ini.
- 7 hari terakhir.
- 30 hari terakhir.
- Custom date range.

### KPI Cards

Required:

- Total sales.
- Transaction count.
- Low-stock SKU count.
- Unreconciled QRIS count.

Also display:

- Top 5 products.

### Dashboard Behavior

- Void transactions are excluded from revenue.
- Sales metrics reflect the selected date range.
- Inventory status represents current stock.
- Clearly differentiate historical date filters from current stock.
- Manual refresh button.
- Last-updated timestamp.
- CSV/PDF export.
- KPI cards may link to corresponding source pages.

### Low-Stock Rule

A product is low-stock when:

current_stock <= min_stock

Suggested statuses:

- Habis: stock = 0.
- Menipis: stock > 0 and stock <= min_stock.
- Tersedia: stock > min_stock.
- Diarsipkan: product is archived.

Sort low-stock items by severity.

Alerts must appear within 1 minute of crossing the threshold.

### Daily Briefing

Include:

- Yesterday's sales.
- Comparison with 7-day average.
- Low-stock items.
- One primary restock recommendation.
- Data timestamp.
- Dismiss action.

Show once per day per user.

If LLM fails, use a rule-based briefing.

---

## 19. POS Workspace

Screen: POS-01

### Goal

Allow cashier to record a transaction quickly and accurately.

PRD targets:

- Median transaction completion <= 30 seconds.
- Add product to cart in <= 3 interactions.
- Search response <= 1 second for 500 products.

### Primary Layout

Use a two-panel workspace.

Left: Product Catalog

- Product search.
- Category filters.
- Product cards or list.
- Scrollable catalog.

Right: Cart and Checkout

- Selected items.
- Quantity controls.
- Remove item.
- Order source.
- Payment method.
- Transaction total.
- Checkout CTA.

Suggested desktop proportions:

- Product catalog: 65%.
- Cart: 35%.

Adjust based on viewport and content needs.

### POS Layout Alternatives

#### Alternative A: Product Grid

Initial MVP recommendation.

- Visual product cards.
- Category differentiation.
- Prominent product name.
- Stock quantity.
- Price.
- Add button.

Advantages:

- Easier product recognition.
- Better for distinguishing Gas and Galon.
- Easy for new cashier.
- Simple visual workflow.

#### Alternative B: Product List

- Compact table or list.
- Product icon.
- Name and SKU.
- Category and unit.
- Stock.
- Price.
- Add action.

Advantages:

- Higher information density.
- Efficient for known SKU searches.
- Suitable for large inventories.

#### Alternative C: Hybrid

- Quick-access product cards for best sellers.
- List for all products and search results.
- Persistent cart.

Advantages:

- Fast access to popular products.
- Supports larger catalogs.
- Combines visual recognition and density.

Trade-off:

- More complex implementation.

Do not build all three variants as production features automatically.

Compare wireframes, validate with real master data, and select one
production layout.

### Product Card Specification

Display:

1. Product icon.
2. Category.
3. Unit.
4. Full product name.
5. SKU.
6. Current stock.
7. Selling price.
8. Add button.

Product card states:

- Default.
- Hover.
- Focus.
- In cart.
- Low stock.
- Out of stock.
- Loading.

Out-of-stock products remain searchable.

Disable their add button and display "Stok habis".

Archived products must not appear in POS.

### Search Requirements

Search by:

- Name.
- SKU.
- Category.

Exact matches appear first.

Do not use ambiguous product abbreviations.

### Cart Behavior

- Add product.
- Increase quantity.
- Decrease quantity.
- Remove product.
- Display subtotal per item.
- Calculate transaction total.
- Prevent invalid quantities.
- Prevent quantities exceeding available stock.
- Revalidate price and stock on backend.

Do not allow cashier to edit unit price.

No discount or manual pricing in MVP.

### Order Source

- Walk-in.
- WhatsApp.

WhatsApp orders are entered manually.

Do not integrate WhatsApp API.

### Payment Methods

- Tunai.
- QRIS.

---

## 20. Payment Workflow

### Cash Payment

Screen: POS-02

Display:

- Transaction total.
- Amount received.
- Optional quick amount buttons.
- Change amount.
- Confirm payment button.

Validation:

- Amount received must be sufficient.
- Invalid values must not be accepted.
- Change is calculated automatically.
- Display currency in Rupiah.
- Server validates the final transaction.

### QRIS Payment

Screen: POS-03

Display:

- Transaction total.
- Static QRIS placeholder or configured image.
- Manual verification instructions.
- Confirmation checkbox.
- Confirm payment button.

Required confirmation:

"Saya telah memverifikasi pembayaran QRIS."

No automatic payment gateway.

No claim of automatic payment verification.

### Important Distinction

QRIS payment verification and QRIS reconciliation are separate.

Verification:

- Cashier checks that payment was received.

Reconciliation:

- Owner later checks recorded QRIS transactions against actual payment
  records.

### Checkout Processing

1. Disable repeated submit.
2. Send transaction request with idempotency protection.
3. Backend validates identity, prices, quantities, and current stock.
4. Execute atomic database transaction.
5. Return verified result.
6. Update UI only after confirmed success.

### Transaction Success

Screen: POS-04

Display:

- Success message.
- Transaction code.
- Payment method.
- Transaction total.
- Amount received/change for cash.
- Transaction timestamp.
- New Transaction CTA.
- View transaction detail.

Receipt printer integration is outside MVP.

### Failure States

- Insufficient stock.
- Invalid product.
- Product archived.
- Price changed.
- Network failure.
- Session expired.
- Duplicate request.
- Server error.
- Concurrent stock conflict.

Preserve the cart when safe to do so.

If a request times out and its result is unknown, do not blindly submit
a new transaction. Resolve the original request using its idempotency
identifier or transaction status.

---

## 21. Product Management

Screen: INV-01

Owner only.

### Page Layout

Header:

- Manajemen Barang.
- Tambah Barang.
- Impor CSV.

Optional summary:

- Total products.
- Active products.
- Low-stock products.
- Archived products.

Toolbar:

- Product search.
- Category filter.
- Stock status filter.
- Active/archive filter.

Table:

- Product icon.
- Product name.
- SKU.
- Category.
- Unit.
- Selling price.
- Current stock.
- Minimum stock.
- Product status.
- Actions.

### Product Form

Recommended pattern:

Right-side drawer, approximately 480–560 px wide.

Fields:

- Product name.
- SKU.
- Category.
- Unit.
- Variant.
- Selling price.
- Minimum stock.
- Primary supplier.
- Icon.
- Color.
- Active/archive status.

Required PRD fields:

- Name.
- SKU.
- Category.
- Unit.
- Minimum stock.

Selling price is operationally required for POS.

The logical product schema in PRD does not explicitly list a selling-price
field. Confirm its exact database representation with the backend team.

### Validation

- SKU must be unique, case-insensitive.
- Required fields must not be empty.
- Price and quantity values must follow agreed numeric rules.
- Minimum stock cannot be invalid.
- Product category must exist.
- Supplier relationship must be valid.

### Inventory Rules

Do not allow direct stock editing from product master data.

Stock changes must originate from authorized inventory operations.

### Archive Rules

Products with transaction history must not be permanently deleted.

Archived products:

- Hidden from POS.
- Retained in transaction history.
- Retained in reporting.
- Retained for audit purposes.

### CSV Import

Workflow:

1. Download template.
2. Upload CSV.
3. Validate file and rows.
4. Show preview.
5. Show accepted and rejected rows.
6. Show row-level rejection reasons.
7. Confirm import.
8. Display result summary.

Handle:

- Invalid format.
- Duplicate SKU.
- Missing required fields.
- Unknown category.
- Invalid price.
- Invalid numeric values.
- Partial acceptance.

---

## 22. Category Management

Screen: INV-02

Owner only.

### Layout

Use category cards if category count is small.

Use table/list if category count becomes large.

Display:

- Category name.
- Category icon.
- Category color.
- Product count.
- Active status.
- Actions.

### Form

- Category name.
- Icon.
- Color.
- Active status.

Category names must be unique.

Category deletion behavior when linked to products must be agreed with
the backend team. Avoid destructive deletion that breaks historical data.

---

## 23. Supplier Management

Screen: INV-03

Owner only.

### Table

- Supplier name.
- Contact.
- Lead time.
- Delivery schedule.
- Linked product count.
- Status.
- Actions.

### Supplier Form

- Supplier name.
- Contact.
- Lead time in days.
- Delivery days.
- Notes.
- Active status.

### Business Rules

- Lead time must be greater than zero.
- Each product may have one primary supplier in MVP.
- Supplier changes are audited.
- Lead time changes are audited.
- Forecasting must not produce valid recommendations for products
  missing required supplier or lead time information.

Display:

"Data supplier belum lengkap"

when required supplier information is missing.

---

## 24. Incoming Goods

Screens: INV-04, INV-05

Owner only.

### History Screen

- Receipt/reference code.
- Supplier.
- Receipt date.
- Number of items.
- Total quantity.
- Optional total purchase cost.
- Actor.
- Detail action.

Filters:

- Date.
- Supplier.

### Incoming Goods Form

Use a full-page form.

Fields:

- Supplier.
- Receipt date.
- Multiple product rows.
- Quantity received.
- Optional unit purchase cost.
- Optional note.

### Item Table

- Product.
- Unit.
- Quantity.
- Optional unit cost.
- Optional subtotal.
- Remove row action.

### Business Rules

- Quantity must be positive.
- Record only goods actually received.
- Partial supplier deliveries are supported.
- Remaining goods may be recorded in a later receipt.
- Do not create a purchase order management module unless approved.
- Save receipt, items, stock movements, and audit records atomically.
- Stock increases only after confirmed successful save.

---

## 25. Stock Opname

Screens: INV-06, INV-07

Owner only.

### Purpose

Align system stock with physical stock.

### Form Fields

- Product.
- Current system stock.
- Physical stock count.
- Calculated difference.
- Mandatory adjustment reason.

### Calculation

difference = physical_stock - system_stock

Examples:

- System stock: 24
- Physical stock: 22
- Adjustment: -2

### Business Rules

- Stock adjustment must be recorded as a new movement.
- Reason is mandatory.
- Actor and timestamp must be recorded.
- Previous stock history cannot be overwritten.
- Corrections require a new opname record.
- Physical stock cannot be negative.
- Handle concurrent stock changes between form loading and submission.
- Revalidate stock before committing the adjustment.

### History

- Reference.
- Product.
- Previous stock.
- Physical stock.
- Adjustment quantity.
- Reason.
- User.
- Timestamp.

Filters:

- Date.
- User.

---

## 26. Stock Movement History

Screen: INV-08

Owner only.

Read-only page.

### Columns

- Timestamp.
- Product.
- SKU.
- Movement type.
- Quantity change.
- Reference.
- Actor.
- Reason.
- Previous/new stock where available or reliably derivable.

### Movement Types

Proposed internal values:

- purchase / incoming
- sale
- reversal
- adjustment

Exact enum values must match the backend contract.

### Rules

- Positive values represent stock increases.
- Negative values represent stock decreases.
- Movement references link to source operations.
- No edit action.
- No delete action.
- No direct create movement action from this page.
- All changes originate from authorized business workflows.
- Movement history is append-only.

---

## 27. Transaction History

Screen: TRX-01

Owner only for all transactions.

### Summary

- Sales revenue.
- Transaction count.
- Unreconciled QRIS count.

### Filters

- Date range.
- Payment method.
- Order source.
- Cashier.
- Transaction status.
- QRIS reconciliation status.

### Table

- Transaction code.
- Date/time.
- Cashier.
- Source.
- Payment method.
- Total.
- Transaction status.
- QRIS reconciliation status.
- Actions.

### Transaction Status

Backend PRD values:

- completed
- void

UI labels:

- Selesai.
- Dibatalkan / Void.

### Rules

- Void transactions remain visible.
- Void transactions do not contribute to revenue.
- Transaction totals must match item subtotals.
- Cashier sees only their own transaction history.
- Owner can export recap to CSV/PDF.

### Transaction Detail

Display:

- Transaction code.
- Date.
- Actor.
- Source.
- Payment method.
- Item details.
- Quantity.
- Unit price at transaction time.
- Subtotal.
- Total.
- Payment details.
- Transaction status.
- QRIS reconciliation status if applicable.
- Related activity.
- Void reason if applicable.

Historical transactions must not change when master product prices change.

---

## 28. Transaction Void and Replacement

Screen: TRX-03

Owner only.

### Confirmed Workflow

1. Owner opens completed transaction detail.
2. Owner selects Batalkan Transaksi.
3. Show confirmation modal.
4. Show original transaction information.
5. Show stock restoration preview.
6. Require cancellation reason.
7. Confirm void.
8. Backend verifies authorization and transaction status.
9. Create reversal stock movements.
10. Update transaction status to void.
11. Append audit/void records.
12. Return successful result.
13. Offer optional replacement transaction.

### Void Rules

- Do not delete original transaction.
- Do not edit original transaction items.
- Preserve original amounts and references.
- Reason is mandatory.
- Record actor and timestamp.
- Restore exactly the original sold quantity.
- Prevent duplicate void.
- Exclude void transaction from revenue.
- Void and stock restoration must be atomic.

### Replacement Transaction

Confirmed design decision:

Void original transaction, then create a new transaction.

Proposed UX improvement:

- Provide "Buat Transaksi Pengganti" after successful void.
- Prefill original products as a draft.
- Allow Owner to correct items and quantities.
- Revalidate current product price and availability.
- Save as a new transaction.

Proposed technical enhancement:

- Link replacement transaction to original transaction.

The exact relationship field must be confirmed with the backend team.

### QRIS Refund Limitation

Voiding a recorded QRIS transaction does not automatically refund money.

No automatic refund integration exists in MVP.

The UI should clearly distinguish:

- Voiding the application transaction.
- Restoring inventory.
- Any real-world financial refund that must be handled manually.

The exact refund/reconciliation workflow requires team confirmation.

---

## 29. QRIS Reconciliation

Screen: TRX-04

Owner only.

### Layout

May be implemented as a filtered Transaction History view.

Display:

- Transaction code.
- Transaction date.
- Cashier.
- Amount.
- Payment verification status if stored.
- Reconciliation status.

Actions:

- View transaction detail.
- Mark as reconciled.

### Rules

- Only valid QRIS transactions are eligible.
- Manual reconciliation only.
- Do not claim automatic bank verification.
- Record reconciliation actor and timestamp where supported.
- Define how void transactions interact with reconciliation before
  implementation.

Suggested statuses:

- Belum direkonsiliasi.
- Sudah direkonsiliasi.

Exact field names and allowed state transitions must be agreed with
the backend team.

---

## 30. Forecasting and Restock

Screen: AI-01

Owner only.

### Purpose

Recommend when and how much inventory to replenish.

Forecasting supports decisions.

It does not automatically place supplier orders.

### Coverage

- 10–20 top-selling SKUs.
- Owner can configure monitored SKUs.
- Daily demand aggregation.

### Required Inputs

- Historical daily sales.
- Current stock.
- Supplier lead time.
- Supplier delivery schedule.
- Safety stock.
- Minimum stock.
- Review period where applicable.

### Historical Data

- Preferred minimum: 8 weeks.
- 4 weeks allowed with "Data terbatas" label.
- Insufficient data must trigger fallback.
- Synthetic data must be clearly labeled.

### Candidate Forecasting Methods

- Moving average.
- Exponential smoothing.
- Croston for intermittent demand.
- Naive baseline for comparison.

Do not assume the final DS method.

### Reorder Point Formula

ROP = average_daily_demand
      * (lead_time + review_period)
      + safety_stock

### Required Outputs

- Product/SKU.
- Current stock.
- Average daily demand.
- Supplier.
- Lead time.
- Safety stock.
- Reorder point.
- Recommended restock quantity.
- Recommended order date.
- Data sufficiency status.
- Forecast method/version.
- Generated timestamp.

### Batch Schedule

- Automatically every day at 02:00 WIB.
- Manual execution via "Hitung ulang".
- Store forecast results.
- Read latest available result.

Do not execute forecasting after every POS transaction.

### Forecasting Page Layout

Header:

- Prediksi Restock.
- Atur SKU.
- Hitung Ulang.

Status Banner:

- Last generation timestamp.
- Current batch status.
- Stale/error status if applicable.

Optional KPI Cards:

- Monitored SKUs.
- SKUs needing restock.
- Limited-data SKUs.
- Incomplete-data SKUs.

Toolbar:

- Search by product/SKU.
- Priority filter.
- Data sufficiency filter.

Table:

- Product.
- Current stock.
- Reorder point.
- Lead time.
- Recommended quantity.
- Recommended order date.
- Data status.
- Detail action.

### Forecast Detail

Display:

- Inventory summary.
- Demand history chart.
- Average demand.
- Safety stock.
- Review period.
- Lead time.
- Supplier schedule.
- Recommendation.
- Calculation context.
- Data timestamp.
- Data sufficiency.
- Model method.

### Forecast States

- Data cukup.
- Data terbatas.
- Belum cukup data.
- Data supplier belum lengkap.
- Generating.
- Failed.
- Stale / kedaluwarsa.

### Failure Behavior

- Do not invent forecast values.
- Show missing requirements.
- Use rule-based low-stock fallback.
- Display previous results as stale if a batch fails.
- Do not present stale results as current recommendations.

### Override

Owner may override recommended quantity with mandatory reason.

- Preserve original model output.
- Store overridden value.
- Record actor and timestamp.
- Audit the override.
- Do not automatically order goods.

### Evaluation

- 4-week backtest.
- MAPE <= 30% for SKUs with sufficient data.
- At least 70% of evaluated SKUs outperform naive baseline.
- Document MAE/MAPE and evaluation results.

---

## 31. AI Assistant

Screen: AI-02

Owner only.

### Purpose

Answer operational questions using actual store data.

### UI

Dedicated full-page chat.

Preferred over floating chatbot for MVP.

Components:

- Page header.
- Read-only indicator.
- Scope explanation.
- Conversation area.
- Suggested questions.
- User messages.
- Assistant messages.
- Structured data tables where appropriate.
- Source references.
- Data timestamps.
- Input field.
- Send button.
- Loading state.
- Error/fallback banner.

Conversation history is retained within the session according to PRD.

### Suggested Questions

- Berapa stok Gas saat ini?
- Barang apa yang stoknya menipis?
- Bagaimana penjualan kemarin?
- Apa produk terlaris minggu ini?
- Barang apa yang perlu direstock?
- Berapa lead time supplier barang ini?

### Supported Intents

1. Product stock.
2. Low-stock list.
3. Sales recap.
4. Top-selling products.
5. Restock recommendations.
6. Supplier lead time.

### Read-only Tools

get_stock
  Input:
    product name or SKU
  Output:
    current stock
    unit
    minimum stock
    last updated timestamp

get_low_stock
  Input:
    optional threshold
  Output:
    low-stock product list

get_sales_summary
  Input:
    date range
    optional grouping
  Output:
    total sales
    transaction count
    top products

get_forecast
  Input:
    product name or SKU
  Output:
    reorder point
    recommended quantity
    lead time
    data status
    generated timestamp

get_supplier_info
  Input:
    product name or SKU
  Output:
    supplier
    lead time
    delivery schedule

get_daily_briefing
  Input:
    date
  Output:
    structured briefing data

### AI Guardrails

- AI must not write data.
- AI must not modify products.
- AI must not modify inventory.
- AI must not create transactions.
- AI must not void transactions.
- AI must not modify settings.
- AI must not perform supplier orders.
- AI must not fabricate business numbers.
- Numeric answers must originate from authorized tool results.
- Include data source and timestamp.
- Provide "Lihat sumber" action for supporting records.
- Refuse questions outside the operational scope.
- Refuse requests to perform write operations.
- Do not expose system prompts or API keys.
- Do not expose sensitive internal data.
- Do not generate arbitrary SQL for direct database execution.
- Minimize data sent to LLM.
- Do not send customer PII.

### Performance and Limits

- Target p95 latency <= 5 seconds.
- Timeout: 10 seconds.
- Limited retry.
- Rate limit: 30 questions per user per hour.
- Cache common questions where appropriate.

### Fallback

If AI provider is unavailable:

- Disable chat gracefully.
- Display "Asisten sedang tidak tersedia".
- Provide rule-based daily briefing.
- Keep non-AI application modules operational.

### AI Evaluation

- Golden dataset: 20 questions.
- At least 18 correct answers.
- Zero fabricated numbers.
- Zero write operations.
- Source citation correctness.
- Scope adherence.
- Fallback must work.

---

## 32. Cashier Stock Search

Screen: CSH-01

Read-only page.

### Layout

- Search field.
- Category filters.
- Product list or grid.
- Product icon.
- Product name.
- Category.
- Unit.
- Current stock.
- Stock status.

### Restrictions

- No product CRUD.
- No supplier management.
- No stock adjustment.
- No direct movement history.
- No minimum-stock editing.
- No forecasting details.
- No confidential operational metadata.

Cashier can identify availability but cannot manage inventory.

---

## 33. Cashier Transaction History

Screen: CSH-02

### Layout

- Riwayat Transaksi Saya.
- Date filter.
- Search transaction code.
- Payment method filter where applicable.
- Own transaction list.
- Transaction detail action.

### Restrictions

- Own transactions only.
- No other cashier's transactions.
- No void.
- No QRIS reconciliation.
- No owner-level sales reports.
- No administrative exports.

Enforce ownership in backend queries.

---

## 34. Account Management

Screen: SYS-01

Owner only.

### Table

- User name.
- Username/email.
- Role.
- Account status.
- Actions.

### Actions

- Create cashier account.
- Reset cashier password.
- Deactivate cashier.
- Edit permitted account information.

### Rules

- Owner account cannot deactivate itself.
- Role for newly created cashier accounts is cashier.
- Account changes are audited.
- Password hashes must never be returned to frontend.
- Password reset must not expose existing passwords.

---

## 35. Audit Log

Screen: SYS-02

Owner only.

### Table

- Timestamp.
- Actor.
- Action.
- Entity.
- Entity identifier.
- Detail action.

### Filters

- Date.
- User.
- Action.

### Detail Drawer

- Entity reference.
- Actor.
- Timestamp.
- Before values.
- After values.
- Relevant request metadata.
- Reason where applicable.

### Rules

- Append-only.
- No edit.
- No delete.
- Protect secrets and sensitive data.
- Never display passwords, tokens, or API keys.
- Redact sensitive values from audit metadata.

### Audited Activities

- Login.
- Logout.
- Account creation/modification.
- Product changes.
- Category changes.
- Supplier changes.
- Incoming goods.
- Sales.
- Transaction void.
- Stock opname.
- Forecast override.
- Other required administrative changes.

---

## 36. Backup and Export

Screen: SYS-03

Owner only.

### Backup Requirements

- Automatic daily backup.
- Scheduled at 02:00 WIB.
- Minimum retention: 30 days.
- Target RPO <= 24 hours.
- Target RTO <= 4 hours.
- Restore procedure tested before UAT.

### UI

Status Cards:

- Latest backup.
- Backup status.
- Backup schedule.
- Retention.

Backup History:

- Timestamp.
- Status.
- Failure message where appropriate.

### Manual Export

Formats:

- CSV.
- JSON.

Data coverage:

- Products.
- Suppliers.
- Transactions.
- Stock movements.
- Forecasts.

Never include:

- Password hashes.
- API keys.
- Credentials.
- Environment secrets.

### Restore

Restore through end-user UI is not explicitly required.

Do not implement a dangerous restore action without team approval.

---

## 37. Settings

Screen: SYS-04

Owner only.

Suggested groups:

- Store configuration.
- Default stock threshold.
- Forecast configuration approved by team.
- Timezone.
- Currency.

Timezone: Asia/Jakarta.

Currency: IDR.

Exact editable fields must align with the backend configuration schema.

Avoid inventing unsupported settings.

---

## 38. Logical Database Model

This section describes the PRD logical model.

It is not a confirmed physical schema or migration.

### users

- id
- name
- username/email
- password_hash
- role
- is_active
- created_at

Role:

- owner
- cashier

### categories

- id
- name
- slug
- icon
- color
- is_active

Rules:

- Unique category name.

### products

- id
- sku
- name
- category_id
- unit
- variant
- min_stock
- icon
- color
- is_archived

Additional operational requirement:

- Selling price must be represented in the data model.
- Current stock must be available to the application.

The exact representation of selling price and current stock requires
backend confirmation.

### suppliers

- id
- name
- contact
- lead_time_days
- delivery_days
- notes
- is_active

### product_suppliers

- product_id
- supplier_id
- is_primary

MVP:

- One primary supplier per product.

### transactions

- id
- code
- type
- source
- payment_method
- status
- cashier_id
- total
- created_at
- void_reason

Transaction type:

- sale
- purchase
- adjustment

Transaction status:

- completed
- void

Additional fields or related records are needed for:

- Cash received.
- Change amount.
- QRIS reconciliation.
- Void actor.
- Void timestamp.
- Idempotency.
- Optional replacement relationship.

Confirm their physical representation with the backend team.

### transaction_items

- id
- transaction_id
- product_id
- qty
- unit_price
- subtotal

Rules:

- Quantity > 0.
- Preserve historical unit price.

### stock_movements

- id
- product_id
- type
- qty_delta
- reference_id
- reason
- user_id
- created_at

Rules:

- Append-only.
- Quantity delta may be positive or negative.
- Traceable source reference.

### forecasts

- id
- product_id
- generated_at
- avg_daily_demand
- lead_time_days
- safety_stock
- reorder_point
- recommended_qty
- recommended_date
- data_sufficiency
- method_version

Additional override representation must be agreed by team.

### audit_logs

- id
- user_id
- action
- entity
- entity_id
- before_json
- after_json
- metadata
- created_at

Rules:

- Append-only.
- No destructive modification.

### settings

- key
- value
- updated_at

### Recommended Indexes

- Product SKU.
- Product name.
- Product category.
- Transaction date.
- Stock movement product ID + created_at.
- Forecast generated_at.

### Database Decisions Pending

- Physical table naming.
- Primary key strategy.
- Current stock storage vs derived stock.
- Opening stock initialization.
- Product selling-price field.
- Monetary precision strategy.
- Idempotency-key persistence.
- QRIS reconciliation fields.
- Void event representation.
- Replacement transaction relationship.
- Forecast override representation.
- Backup job metadata.

Do not create destructive migrations before inspecting existing schema.

---

## 39. Data Integrity and Business Invariants

This is the highest-risk implementation area.

### Inventory Invariant

All stock changes must be attributable to a valid stock movement.

Conceptually:

current_stock = opening_stock + sum(valid_stock_movements)

If current stock is cached/materialized:

- Maintain consistency with stock movement records.
- Update both atomically.
- Provide reconciliation checks.

### Sale Transaction

Within one database transaction:

1. Authenticate user.
2. Authorize sale action.
3. Validate products.
4. Validate quantities.
5. Resolve authoritative prices.
6. Validate current stock.
7. Create transaction.
8. Create transaction items.
9. Decrease stock.
10. Create stock movements.
11. Create audit records.
12. Commit.

If any required operation fails:

- Roll back the entire transaction.

### Incoming Goods

Within one database transaction:

1. Validate Owner authorization.
2. Validate supplier and products.
3. Create receipt/purchase record.
4. Create item records.
5. Increase stock.
6. Append stock movements.
7. Append audit records.
8. Commit.

### Void

Within one database transaction:

1. Validate Owner authorization.
2. Retrieve original transaction.
3. Validate completed status.
4. Validate cancellation reason.
5. Prevent duplicate void.
6. Append reversal movements.
7. Restore stock.
8. Mark transaction void using the agreed append-only/event model.
9. Record audit and void metadata.
10. Commit.

### Stock Opname

Within one database transaction:

1. Validate Owner authorization.
2. Validate physical count.
3. Validate adjustment reason.
4. Check latest system stock.
5. Resolve stale/concurrent stock changes.
6. Create adjustment record.
7. Create adjustment movement.
8. Update stock.
9. Append audit record.
10. Commit.

### Concurrency

Example:

- Product stock = 1.
- Cashier A attempts to sell 1.
- Cashier B attempts to sell 1 simultaneously.

Expected:

- Exactly one sale succeeds.
- Other sale fails with "Stok tidak cukup".
- Final stock = 0.
- Stock must not become negative.

Use an appropriate database concurrency strategy:

- Row-level locking.
- Atomic conditional updates.
- Optimistic concurrency.
- Equivalent transaction-safe approach.

### Idempotency

Repeated request, double-click, or network retry must not create
duplicate transactions.

Use persistent backend idempotency protection.

Frontend submit disabling is helpful but insufficient.

---

## 40. Proposed API Contract

Illustrative REST endpoints.

These are not confirmed existing routes.

Adapt to the repository and team API contract.

### Authentication

POST /api/auth/login
POST /api/auth/logout
GET  /api/auth/me

### Dashboard

GET /api/dashboard

### Products

GET   /api/products
GET   /api/products/:id
POST  /api/products
PATCH /api/products/:id
POST  /api/products/:id/archive

POST /api/products/import/validate
POST /api/products/import
GET  /api/products/import/template

### Categories

GET   /api/categories
POST  /api/categories
PATCH /api/categories/:id

### Suppliers

GET   /api/suppliers
GET   /api/suppliers/:id
POST  /api/suppliers
PATCH /api/suppliers/:id

### POS and Transactions

POST /api/transactions
GET  /api/transactions
GET  /api/transactions/:id
POST /api/transactions/:id/void
POST /api/transactions/:id/reconcile

Cashier transaction retrieval must be automatically scoped.

### Incoming Goods

GET  /api/stock-in
POST /api/stock-in
GET  /api/stock-in/:id

### Stock Opname

GET  /api/stock-opname
POST /api/stock-opname
GET  /api/stock-opname/:id

### Stock Movements

GET /api/stock-movements

No direct edit/delete endpoints.

### Forecasting

GET  /api/forecasts
GET  /api/forecasts/:productId
POST /api/forecasts/run
POST /api/forecasts/:id/override

### AI

POST /api/assistant/chat
GET  /api/assistant/briefing

### Accounts

GET   /api/users
POST  /api/users
PATCH /api/users/:id
POST  /api/users/:id/reset-password
POST  /api/users/:id/deactivate

### Audit

GET /api/audit-logs
GET /api/audit-logs/:id

### Backup and Export

GET /api/backups
GET /api/exports

Exact export and job initiation methods depend on implementation.

### Settings

GET   /api/settings
PATCH /api/settings

### Error Handling

Use consistent error codes and human-readable messages.

Suggested categories:

- UNAUTHENTICATED
- FORBIDDEN
- VALIDATION_ERROR
- NOT_FOUND
- INSUFFICIENT_STOCK
- PRODUCT_ARCHIVED
- DUPLICATE_SKU
- TRANSACTION_ALREADY_VOID
- CONFLICT
- RATE_LIMITED
- SERVICE_UNAVAILABLE
- INTERNAL_ERROR

Do not leak stack traces or database implementation details.

---

## 41. Reusable UI Components

Suggested component inventory.

### Layout

- AppShell
- Sidebar
- SidebarItem
- SidebarGroup
- Topbar
- Breadcrumb
- PageHeader
- ContentContainer

### Common

- Button
- IconButton
- Input
- Select
- Textarea
- Checkbox
- RadioGroup
- DateRangePicker
- SearchInput
- FilterBar
- StatusBadge
- DataTable
- Pagination
- DropdownMenu
- Modal
- Drawer
- ConfirmationDialog
- Toast
- AlertBanner
- EmptyState
- ErrorState
- LoadingSkeleton

### Dashboard

- KPICard
- SalesTrendChart
- TopProductsChart
- LowStockTable
- DailyBriefingCard

### POS

- ProductCard
- ProductGrid
- ProductList
- CategoryFilter
- CartPanel
- CartItem
- QuantityStepper
- OrderSourceSelector
- PaymentMethodSelector
- CashPaymentDialog
- QRISPaymentDialog
- TransactionSuccessDialog

### Inventory

- ProductForm
- ProductStatusBadge
- CategoryCard
- SupplierForm
- IncomingGoodsForm
- IncomingGoodsItemRow
- StockOpnameForm
- StockMovementTable
- CSVImportWizard

### Transactions

- TransactionTable
- TransactionDetail
- VoidConfirmationDialog
- StockReversalPreview
- ReconciliationDialog

### AI and Forecasting

- ForecastTable
- ForecastStatusBadge
- ForecastDetail
- DemandChart
- ForecastOverrideDialog
- AssistantChat
- AssistantMessage
- SuggestedQuestion
- SourceReference
- AIUnavailableBanner

### Administration

- UserTable
- AccountForm
- PasswordResetDialog
- AuditLogTable
- AuditDetailDrawer
- BeforeAfterComparison
- BackupStatusCard
- ExportDialog

Use names and locations consistent with the actual repository.

---

## 42. Required UI States

Every relevant asynchronous screen or component must handle:

- Default.
- Hover.
- Focus.
- Active.
- Disabled.
- Loading.
- Empty.
- Success.
- Validation error.
- Network error.
- Server error.
- Unauthorized.
- Forbidden.
- Session expired.

Additional domain states:

- Out of stock.
- Low stock.
- Product archived.
- Duplicate SKU.
- Insufficient payment.
- QRIS not verified.
- QRIS unreconciled.
- Transaction already void.
- Concurrent inventory conflict.
- Forecast insufficient data.
- Forecast stale.
- Forecast batch failure.
- AI unavailable.
- AI rate limited.
- Backup failed.

Use clear Bahasa Indonesia messages.

### Example Messages

Success:

"Data berhasil disimpan."

Insufficient stock:

"Stok tidak cukup. Periksa kembali jumlah barang."

Forbidden:

"Anda tidak memiliki izin untuk mengakses fitur ini."

Session expired:

"Sesi Anda telah berakhir. Silakan masuk kembali."

Forecast:

"Belum cukup data untuk menghasilkan rekomendasi."

Supplier:

"Data supplier belum lengkap."

AI:

"Asisten sedang tidak tersedia. Ringkasan harian tetap dapat diakses."

---

## 43. Responsive Design

### Strategy

Desktop-first.

Primary design:

- 1440 px width.

Additional desktop testing:

- 1280 px.
- Common laptop viewport heights.

Proposed adaptation:

- Tablet: approximately 768–1024 px.
- Mobile: approximately 390 px.

Exact breakpoints should follow the selected frontend framework.

### Desktop

- Expanded sidebar.
- Multi-column dashboard.
- Full-width tables.
- Two-panel POS.
- Centered modal.
- Detail drawers.

### Tablet

- Collapsible sidebar.
- Reduced column count.
- Responsive dashboard cards.
- Adaptive product grid.
- Scrollable tables where necessary.

### Mobile

- Drawer navigation.
- Stacked content.
- Compact product grid.
- Cart bottom sheet or dedicated cart view.
- Full-screen modal when appropriate.
- Simplified tables or horizontal scrolling.

### Important

Desktop-first does not remove responsive requirements.

PRD requires Android/iOS responsive compatibility.

Basic mobile functionality must be tested before MVP sign-off, unless
the team formally changes the requirement.

---

## 44. Accessibility

PRD target:

- WCAG 2.1 AA.
- Lighthouse accessibility score >= 90.
- Interactive touch targets >= 44 px.

Implement:

- Semantic HTML.
- Accessible form labels.
- Visible keyboard focus.
- Keyboard navigation.
- Accessible dialogs.
- Appropriate ARIA attributes.
- Meaningful icon labels.
- Sufficient text contrast.
- Text labels for statuses.
- Screen-reader-friendly errors.
- Focus restoration after dialog close.
- Avoid color-only indicators.
- Accessible charts or equivalent text/table information.

POS must support efficient keyboard navigation where practical.

Do not sacrifice operational accessibility for visual appearance.

---

## 45. Non-Functional Requirements

### Performance

- Page load <= 3 seconds on 10 Mbps connection.
- Login <= 3 seconds.
- Product search <= 1 second for 500 products.
- CRUD API p95 <= 500 ms.
- Stock update <= 1 second.
- Low-stock alert <= 1 minute.
- AI response p95 <= 5 seconds.

### Availability

- Target >= 95% during store operating hours.
- Store operating hours: 09:00–22:00 WIB.
- Graceful degradation for AI and forecasting failures.

### Scalability

MVP scale:

- One store.
- Two simultaneous users.
- Up to 500 SKUs.
- Approximately 10,000 transactions per month.

### Compatibility

- Current Chrome.
- Current Edge.
- Current Safari.
- Android responsive.
- iOS responsive.

### Maintainability

- Clear project structure.
- Versioned migrations.
- Environment separation.
- README.
- Critical automated tests.
- Consistent component patterns.
- Structured error logging.

---

## 46. Security Requirements

- HTTPS.
- Server-side authentication and authorization.
- Least privilege.
- Password hashing.
- Secure session management.
- Login rate limiting.
- Input validation.
- Parameterized database queries or safe ORM operations.
- Output sanitization.
- File upload restrictions.
- CSV input validation.
- CSRF protection where applicable.
- Protection against IDOR.
- Server-only secrets.
- No API keys in frontend bundles.
- No secrets committed to Git.
- Audit metadata redaction.
- Restricted backup access.
- Safe error responses.
- Dependency review.

### Privacy

- Do not store customer identity unnecessarily.
- Avoid storing customer phone numbers.
- If operational notes contain customer information, do not send it to AI.
- Use real business data only with Owner permission.
- Support safe data export and handover.

---

## 47. Testing Strategy

### Critical Inventory Tests

1. Initial stock = 10.
2. Sell quantity = 3.
3. Final stock = 7.
4. Sale movement = -3.
5. Void original transaction.
6. Final stock = 10.
7. Reversal movement = +3.
8. Attempt duplicate void.
9. No additional stock restoration.

### Concurrency Tests

- Two cashier requests compete for the final unit.
- Exactly one succeeds.
- No negative stock.
- No duplicate movements.

### Idempotency Tests

- Double-click checkout.
- Repeat identical request.
- Retry after timeout.
- Ensure only one valid transaction is created.

### Atomicity Tests

- Simulate failure during item insertion.
- Simulate failure during stock update.
- Simulate failure during audit creation.
- Ensure no partial business operation is committed.

### RBAC Tests

- Cashier requests product management endpoint.
- Cashier requests audit endpoint.
- Cashier requests forecasting endpoint.
- Cashier requests another cashier's transaction.
- Cashier attempts void.
- All unauthorized operations are denied.

### Inventory Tests

- Incoming goods increases stock correctly.
- Partial supplier delivery.
- Stock opname positive adjustment.
- Stock opname negative adjustment.
- Mandatory reason validation.
- Archived product unavailable in POS.
- Low-stock threshold includes equality.

### Payment Tests

- Cash payment with exact amount.
- Cash payment with change.
- Insufficient cash.
- QRIS without manual confirmation.
- QRIS with manual confirmation.
- Owner reconciliation.
- Void excluded from revenue.

### AI Tests

- Stock question.
- Low-stock question.
- Sales recap.
- Top products.
- Forecast question.
- Supplier lead time question.
- Missing data.
- Out-of-scope question.
- Write request.
- Provider failure.
- Rate limit.
- Correct numeric source and timestamp.

### Backup Tests

- Automatic backup execution.
- Export data.
- Backup failure status.
- Restore procedure.
- No secrets in exported data.

---

## 48. User Acceptance Testing

Proposed UX/UAT scenarios:

1. Owner logs in and sees Dashboard.
2. Cashier logs in and sees only authorized menus.
3. Cashier records a cash transaction.
4. Cashier records a manually verified QRIS transaction.
5. Cashier identifies similar Gas and Galon products correctly.
6. Sale with insufficient stock is rejected.
7. Owner records incoming goods.
8. Owner performs stock opname with reason.
9. Owner voids a transaction and stock is restored.
10. Owner uses AI assistant and verifies its data source.

These are proposed UX scenarios.

Additional technical acceptance tests remain mandatory.

### PRD Success Criteria

- Zero stock discrepancies across 50 test transactions.
- 100% stock adjustments contain reason and audit trail.
- Median transaction recording <= 30 seconds.
- Daily recap <= 2 minutes.
- At least 50% operational improvement from measured baseline.
- 100% low-stock threshold violations trigger alert <= 1 minute.
- Forecast MAPE <= 30% for sufficient-data SKUs.
- At least 70% of evaluated SKUs outperform naive baseline.
- AI answers at least 18/20 golden questions correctly.
- Zero fabricated AI numbers.
- Zero AI write actions.
- 10 UAT scenarios completed without assistance.
- Zero critical bugs.
- Owner sign-off.

Do not report these targets as achieved without test evidence.

---

## 49. Seed Data

PRD requirements:

- 30–50 sample products.
- 8 weeks of sample historical sales.
- Owner demo account.
- Cashier demo account.
- Clearly labeled synthetic data.

### Important

Actual Toko Warky master data has not yet been supplied to this
design specification.

Do not assume product names, prices, quantities, supplier information,
or historical sales are real.

Example placeholders such as:

- Gas LPG 3 kg.
- Gas 12 kg.
- Galon A.
- Galon B.
- Agen A.
- Agen B.

are illustrative only.

Do not hardcode demonstration credentials in production.

### Required Real Data

- Actual product names.
- SKU.
- Categories.
- Variants.
- Units.
- Selling prices.
- Minimum stock.
- Opening/current inventory.
- Suppliers.
- Lead times.
- Delivery schedules.
- Historical daily sales.

---

## 50. Development Timeline

### Week 1: 20–26 November 2026

UX and Architecture:

- Project plan.
- Repository setup.
- Environment setup.
- API contract.
- Database schema.
- User flow.
- Wireframes.
- Seed data planning.
- Technology stack decisions.

### Week 2: 27 November–3 December 2026

Core UI and API:

- Authentication.
- RBAC.
- App Shell.
- Dashboard.
- POS.
- Product/category management.
- Supplier management.
- Core inventory APIs.
- DS data preparation.
- Initial forecasting/AI service.

### Week 3: 4–10 December 2026

End-to-End Integration:

- Frontend/backend integration.
- Inventory transaction integration.
- Forecasting integration.
- AI assistant integration.
- End-to-end testing.
- Checkpoint report.

### Week 4: 11–20 December 2026

Testing and Refinement:

- Bug fixing.
- Data integrity testing.
- Security testing.
- UAT.
- Responsive adaptation.
- Backup/restore testing.
- Parallel run with manual bookkeeping.
- README.
- Technical documentation.
- Demo video.
- Presentation.
- Owner sign-off.
- Final deployment.

### Deadline

20 December 2026.

---

## 51. Current Project Status

Confirmed planning decisions:

- Latest PRD is the primary reference.
- Two roles.
- Restricted cashier navigation.
- Owner-only void.
- Void and replacement strategy.
- Desktop-first design.
- Modern clean SaaS visual direction.
- Proposed teal branding.
- Three POS wireframe alternatives.
- Product Grid as initial MVP candidate.
- Dedicated AI assistant page.
- Proposed 28 primary UI frames.

Not yet verified:

- Repository implementation.
- Final tech stack.
- Current codebase architecture.
- Database migrations.
- Final API contract.
- Actual master data.
- Actual UI implementation.
- Forecast model performance.
- AI service integration.
- Deployment.
- Test results.
- UAT results.

Do not infer project completion from design documentation.

---

## 52. Recommended Implementation Priority

### Phase A: Foundation

1. Audit existing repository.
2. Confirm stack and architecture.
3. Establish design tokens.
4. Create/reuse App Shell.
5. Authentication.
6. RBAC.
7. Route protection.
8. Shared UI components.

### Phase B: Master Data

1. Products.
2. Categories.
3. Suppliers.
4. CSV import.
5. Product stock search.

### Phase C: Operational Core

1. POS catalog.
2. Cart.
3. Cash payment.
4. QRIS payment.
5. Atomic transaction service.
6. Stock movements.
7. Transaction history.
8. Void and replacement flow.
9. QRIS reconciliation.

### Phase D: Inventory Management

1. Incoming goods.
2. Stock opname.
3. Stock movement history.
4. Low-stock rules and alerts.

### Phase E: Intelligence

1. Dashboard.
2. Forecast result integration.
3. Forecasting UI.
4. AI read-only tools.
5. AI assistant.
6. Daily briefing.
7. Failure fallbacks.

### Phase F: Administration

1. Cashier account management.
2. Audit log.
3. Backup.
4. Export.
5. Settings.

### Phase G: Validation

1. Unit tests.
2. Integration tests.
3. Concurrency tests.
4. RBAC tests.
5. End-to-end tests.
6. Accessibility.
7. Responsive testing.
8. UAT.
9. Deployment.
10. Documentation.

The exact order can change based on existing repository progress
and team dependencies.

---

## 53. Suggested Figma Structure

00 - Cover & Project Overview
01 - Product Research & PRD
02 - Information Architecture
03 - User Flow
04 - Design System & Foundations
05 - Reusable Components
06 - Wireframe Shared & Auth
07 - Wireframe Owner
08 - Wireframe Cashier
09 - High Fidelity Owner
10 - High Fidelity Cashier
11 - Interactive Prototype
12 - Responsive Adaptation
13 - Developer Handoff
14 - Usability Testing & Iteration

### Naming Convention

OWN/Dashboard/Default
POS/Workspace/Grid
POS/Workspace/List
POS/Workspace/Hybrid
POS/Payment/Cash
POS/Payment/QRIS
POS/ProductCard/OutOfStock
INV/ProductForm/Default
INV/ProductForm/Error
TRX/Void/Confirmation
AI/Forecast/InsufficientData
AI/Assistant/Unavailable

### Figma Principles

- Auto Layout.
- Component variants.
- Design variables.
- Shared color tokens.
- Shared typography.
- Reusable table components.
- Reusable application layout.
- Accessible component states.

---

## 54. Open Questions and Decisions Pending

### Business and Master Data

- What are the actual product names and categories?
- How many SKUs are managed?
- What are the actual selling prices?
- Which product variants exist?
- What are the actual supplier lead times?
- What is the actual delivery schedule?
- Is sufficient historical sales data available?
- How is opening stock established?

### Technical

- What is the final stack?
- What is the current repository structure?
- What ORM/database library is used?
- What authentication strategy is used?
- What is the final API contract?
- How is current stock represented?
- How are monetary values stored?
- How are idempotency keys stored?
- How are void events recorded?
- How is QRIS reconciliation represented?
- How is forecast override represented?
- What is the final AI provider?
- How are background jobs scheduled?

### UX

- Which POS layout performs best with real master data?
- Is a separate report page necessary?
- What exact system settings are editable?
- What is the final QRIS confirmation workflow?
- How are real-world refunds handled after void?
- Should replacement transactions link to original transactions?
- How should category deactivation affect linked products?
- Should initial inventory be created through an opening-stock movement
  or a dedicated initialization workflow?

### Documents Still Needed

- Actual master data document.
- Supplier data.
- Historical transaction samples.
- Use Case document.
- Final API Contract.
- Existing repository README.
- Current database schema.

Use PRD defaults and safe assumptions for planning.

Do not silently treat unresolved decisions as confirmed requirements.

---

## 55. Weekly Progress Review Format

Every weekly review should include:

### Completed

Only features supported by implementation evidence.

### In Progress

Features with actual ongoing work.

### Delayed / Risks

Blocked, incomplete, or high-risk features.

### Schedule Alignment

Compare actual progress against weekly milestones.

### Critical Checks

- Inventory consistency.
- Atomic transactions.
- Void and reversal.
- Audit trail.
- Backend RBAC.
- Cashier resource ownership.

### Next Three Priorities

Provide exactly three actionable priorities.

### Evidence

Use:

- Repository files.
- Commit information.
- Test output.
- Screenshots.
- Deployment results.
- Team-provided progress reports.

Never invent status.

If evidence is missing, report:

"Progress belum dapat diverifikasi."

---

## 56. Definition of Done

The MVP is complete only when:

- All P0 user stories meet acceptance criteria.
- Application is deployed over HTTPS.
- Owner and cashier demo accounts work.
- Actual RBAC enforcement is tested.
- Inventory remains consistent.
- Transaction idempotency works.
- Void and reversal are tested.
- Audit records are traceable.
- Forecasting requirements are evaluated.
- AI guardrails and fallback are tested.
- Backup and restore procedures are tested.
- Seed data is available and clearly labeled.
- Required responsive compatibility is tested.
- UAT is completed.
- No critical bugs remain.
- Documentation is available.
- Demo video is available.
- Owner sign-off is obtained.

---

## 57. Initial Task for OpenCode

Do not start by rewriting the entire application.

Perform a repository audit first.

Required output:

1. Repository overview.
2. Detected technology stack.
3. Existing folder structure.
4. Existing routes and components.
5. Existing database schema.
6. Implemented functionality.
7. Partially implemented functionality.
8. Missing PRD requirements.
9. Conflicts with PRD.
10. Security and data integrity risks.
11. Reusable components.
12. Recommended implementation order.
13. Questions requiring team confirmation.

Use this status classification:

- VERIFIED
- PARTIAL
- MISSING
- CONFLICT
- UNVERIFIED

For each finding, reference the relevant file path and supporting
code when available.

After the audit, propose a small, reviewable implementation plan.

Do not perform major modifications until the existing architecture,
team conventions, and implementation priorities have been understood.

---

END OF PROJECT CONTEXT