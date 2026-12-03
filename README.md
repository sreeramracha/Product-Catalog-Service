# Product Catalog Service

The storefront and catalog backend for the ShopNest ecosystem. It is one of three
Spring Boot services that share a single identity provider:

| Service                               | Port   | Role                                        |
| ------------------------------------- | ------ | ------------------------------------------- |
| **ProductCatalogService** (this repo) | `8080` | Products, categories, search, AI pitches    |
| **UserAuthService**                   | `8081` | Sign-up, login, JWT issuing, JWKS           |
| **PaymentService**                    | `8082` | Checkout links via Razorpay, payment status |

This repository contains a Spring Boot backend and a Next.js frontend:

- [`backend/`](./backend/) — Spring Boot REST API and Maven project. See [`backend/README.md`](./backend/README.md) for API details.
- [`frontend/`](./frontend/) — Next.js App Router UI with Tailwind CSS. See [`frontend/README.md`](./frontend/README.md).

## How the three services connect

```
                          ┌──────────────────────────────┐
                          │       UserAuthService        │
                          │            :8081             │
                          │  POST /api/auth/signup       │
                          │  POST /api/auth/login        │
                          │  GET  /.well-known/jwks.json │
                          └───────────┬──────────────────┘
                                      │ RS256 public key (JWKS)
                     ┌────────────────┴────────────────┐
                     │                                 │
        validate JWT │                                 │ validate JWT
                     ▼                                 ▼
     ┌───────────────────────────┐     ┌───────────────────────────┐
     │  ProductCatalogService    │     │      PaymentService       │
     │          :8080            │     │          :8082            │
     │  products, categories,    │     │  POST /payments           │
     │  search, pitches          │     │  GET  /payments/{id}      │
     └─────────────┬─────────────┘     └───────────────────────────┘
                   │                                 ▲
                   │ product / order data            │ checkout handoff
                   └───────── (orderRef) ────────────┘
                              planned, not yet coded
```

### Connection 1 — Catalog → UserAuthService (active)

UserAuthService is the only identity provider. The catalog does **not** call
`/auth/validateToken` on every request. Instead it behaves as an OAuth2 resource
server:

1. UserAuthService signs an RS256 JWT and publishes the public key at
   `http://localhost:8081/.well-known/jwks.json`.
2. The catalog fetches that key set once and validates tokens locally
   (`backend/src/main/java/.../config/SecurityConfig.java`).
3. Every request carries `Authorization: Bearer <jwt>`.

Token contract shared by both resource servers:

| Claim  | Value                            |
| ------ | -------------------------------- |
| `iss`  | `userauthservice`                |
| `aud`  | `productcatalog-api`             |
| `sub`  | user ID                          |
| `role` | `USER` or `ADMIN`                |
| `exp`  | 900 seconds after issue          |
| `kid`  | key ID, matched against the JWKS |

Catalog authorization rules (`SecurityConfig`):

| Request                                                  | Rule             |
| -------------------------------------------------------- | ---------------- |
| `GET /**`                                                | public           |
| `POST /products/v1/search`                               | public           |
| `DELETE /products/**`                                    | requires `ADMIN` |
| Everything else (`POST`/`PUT`/`PATCH` products, imports) | any valid token  |

The frontend signs in through a Next.js rewrite: `/auth-api/*` → `:8081`,
`/api/*` → `:8080`. The returned token is kept in `sessionStorage` and its role
is checked before admin controls are shown.

> Note: `clients/AuthClient.java` and `security/TokenValidationFilter.java` are
> commented out. They are the legacy per-request validation path and are not
> used; the JWKS decoder above is the active mechanism.

> Caveat: UserAuthService generates a **new RSA key pair on every restart**, so
> all tokens (and the catalog's cached JWKS) become invalid when it restarts.

### Connection 2 — Catalog → PaymentService (planned)

There is currently **no HTTP client from the catalog to PaymentService**. The
link is a data contract, intended for checkout:

1. The catalog (or the user's cart) produces an order reference and an amount.
2. The same user's JWT is sent to `POST http://localhost:8082/payments` with an
   `Idempotency-Key` header and a body of
   `{ "orderRef": "...", "amount": 49900, "description": "..." }`
   (`amount` is paise, minimum `100`).
3. PaymentService validates the JWT with the same UserAuthService JWKS, sets
   `userId = jwt.sub`, and returns a Razorpay `paymentUrl`.
4. The browser is redirected to that URL; the customer returns to
   `/payments/callback` (public, untrusted).
5. The catalog/frontend polls `GET /payments/{id}` for the authoritative status.

Because `orderRef` is a free-form string (max 64 chars), it is the join key
between a catalog order and a payment. Adding a catalog-to-payment client
(`PaymentClient`, mirroring the old `AuthClient` shape) is the natural next step.

### Connection 3 — PaymentService → UserAuthService (active)

PaymentService trusts the same issuer, audience, and JWKS as the catalog, so a
token minted for the catalog works for payments without a second login. Only
`GET /payments/callback` and `/error` are public; everything else needs a token.

## Service summary

| Concern     | ProductCatalogService   | UserAuthService   | PaymentService   |
| ----------- | ----------------------- | ----------------- | ---------------- |
| Database    | `productcatalogservice` | `userauthservice` | `paymentservice` |
| Auth role   | resource server         | issuer            | resource server  |
| Token check | JWKS                    | signs tokens      | JWKS             |
| Spring port | `8080`                  | `8081`            | `8082`           |

Each service owns its own database; they share **no tables**, only the JWT.

## Run all three locally

Start in this order (auth first, so the JWKS endpoint exists):

```powershell
# 1. Identity provider
cd UserAuthService
.\mvnw.cmd spring-boot:run                    # :8081

# 2. Catalog backend (this repo)
cd ProductCatalogService\backend
.\mvnw.cmd spring-boot:run                    # :8080

# 3. Payments
cd PaymentService
.\mvnw.cmd spring-boot:run                    # :8082

# 4. Storefront
cd ProductCatalogService\frontend
npm install
npm run dev                                   # :3000
```

### Environment variables

ProductCatalogService (required):

| Variable                      | Purpose                                                   |
| ----------------------------- | --------------------------------------------------------- |
| `DB_USERNAME` / `DB_PASSWORD` | MySQL credentials                                         |
| `GROQ_API_KEY`                | product pitch generation                                  |
| `GEMINI_API_KEY`              | embeddings (optional)                                     |
| `AUTH_JWKS_URL`               | defaults to `http://localhost:8081/.well-known/jwks.json` |
| `AUTH_SERVICE_URL`            | only used by the legacy commented-out client              |

UserAuthService:

| Variable                                    | Purpose            |
| ------------------------------------------- | ------------------ |
| `DB_USERNAME` / `DB_PASSWORD`               | MySQL credentials  |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | OAuth social login |

PaymentService:

| Variable                                  | Purpose                                               |
| ----------------------------------------- | ----------------------------------------------------- |
| `DB_PASSWORD`                             | MySQL password                                        |
| `AUTH_JWKS_URL`                           | same JWKS as the catalog                              |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | Razorpay credentials                                  |
| `PAYMENT_CALLBACK_URL`                    | defaults to `http://localhost:8082/payments/callback` |

Public sign-up creates `USER` accounts only. To exercise catalog admin actions,
promote an account to `ADMIN` in the `userauthservice` database before logging in.

## Run tests

From `backend/`:

```powershell
.\mvnw.cmd -q test -Dtest='ProductMapperTest,ArrayUtilTest'
```

Do not run a plain `mvn test`: the Spring context test needs a live MySQL instance.

## Troubleshooting

| Symptom                          | Likely cause                                                                                 |
| -------------------------------- | -------------------------------------------------------------------------------------------- |
| `401` on catalog writes          | missing/expired token, or UserAuthService restarted and rotated its key                      |
| `403` on `DELETE /products/{id}` | token is valid but `role` is not `ADMIN`                                                     |
| `401` with a fresh token         | `iss`/`aud` mismatch — both resource servers expect `userauthservice` / `productcatalog-api` |
| JWKS fetch fails                 | UserAuthService not running on `:8081`, or `AUTH_JWKS_URL` points elsewhere                  |
