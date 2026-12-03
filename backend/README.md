# ProductCatalogService — backend

The Spring Boot REST API for the ShopNest product catalog. It owns product and
category data and exposes CRUD, search, AI-generated product pitches, bulk import,
and observability endpoints.

- Java 17, Spring Boot 4.1.1, Maven
- Spring Web MVC, Spring Data JPA, MySQL, Flyway
- Spring Security OAuth2 resource server (JWT via a JWKS endpoint)
- Resilience4j circuit breaker for the Groq call
- Actuator health and circuit-breaker endpoints
- JaCoCo line-coverage gate (90%)

## Tech stack

| Layer            | Choice                                        |
| ---------------- | --------------------------------------------- |
| Language / build | Java 17, Maven wrapper                        |
| Web              | Spring Web MVC                                |
| Persistence      | Spring Data JPA, Hibernate, MySQL             |
| Schema           | Flyway migrations (`db/migration`)            |
| Security         | OAuth2 resource server, stateless bearer JWTs |
| Resilience       | Resilience4j `@CircuitBreaker`                |
| AI               | Groq chat completions; Gemini embeddings      |
| Observability    | Spring Boot Actuator                          |
| Tests            | JUnit 5, Mockito, AssertJ, Spring Boot Test   |

## Requirements

- Java 17 or later
- MySQL 8 (the schema uses `utf8mb4_0900_ai_ci` and `UUID_TO_BIN`)
- A Groq API key for product pitches
- Optional: a Gemini API key for semantic search

Create the database before starting:

```sql
CREATE DATABASE productcatalogservice;
```

Flyway creates and migrates the tables on startup.

## Configuration

Settings live in [`src/main/resources/application.properties`](./src/main/resources/application.properties).
Set these environment variables before starting:

| Variable           | Required | Purpose                                                                                |
| ------------------ | -------- | -------------------------------------------------------------------------------------- |
| `DB_USERNAME`      | yes      | MySQL username                                                                         |
| `DB_PASSWORD`      | yes      | MySQL password                                                                         |
| `GROQ_API_KEY`     | yes      | Groq key used by `PitchService`                                                        |
| `GROQ_URL`         | yes      | Full Groq chat-completions URL, e.g. `https://api.groq.com/openai/v1/chat/completions` |
| `GEMINI_API_KEY`   | no       | Gemini key for embeddings; defaults to empty                                           |
| `AUTH_JWKS_URL`    | no       | Defaults to `http://localhost:8081/.well-known/jwks.json`                              |
| `AUTH_SERVICE_URL` | no       | Only read by the commented-out `AuthClient`                                            |

> `GroqClient` reads `${groq.url}` **without a default**, so the app fails to start
> if `GROQ_URL` is missing.

Fixed settings:

| Property                                               | Value                                               |
| ------------------------------------------------------ | --------------------------------------------------- |
| `spring.datasource.url`                                | `jdbc:mysql://localhost:3306/productcatalogservice` |
| `spring.jpa.hibernate.ddl-auto`                        | `update`                                            |
| `spring.flyway.baseline-on-migrate`                    | `true`                                              |
| `spring.flyway.baseline-version`                       | `1`                                                 |
| `productcatalog.auth.issuer`                           | `userauthservice`                                   |
| `productcatalog.auth.audience`                         | `productcatalog-api`                                |
| `spring.http.clients.connect-timeout` / `read-timeout` | `2s` / `5s`                                         |
| `management.endpoints.web.exposure.include`            | `health,circuitbreakers`                            |

For production, prefer `ddl-auto=validate` (Flyway owns the schema) and keep secrets
in the environment, never in the file.

## Run locally

From `ProductCatalogService/backend`:

```powershell
$env:DB_USERNAME = "root"
$env:DB_PASSWORD = "your-password"
$env:GROQ_API_KEY = "your-groq-key"
$env:GROQ_URL    = "https://api.groq.com/openai/v1/chat/completions"

.\mvnw.cmd spring-boot:run
```

The API is available at `http://localhost:8080`.

To backfill embeddings at startup:

```powershell
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.arguments=--search.embed-on-start=true"
```

## API

All resource IDs are UUIDs. Deletes are soft: the row is kept and its `state` becomes
`INACTIVE`, so it disappears from normal reads.

### Products — `/products`

| Method   | Path                    | Auth    | Description                        |
| -------- | ----------------------- | ------- | ---------------------------------- |
| `GET`    | `/products`             | public  | List active products with category |
| `GET`    | `/products/{id}`        | public  | Get one active product             |
| `GET`    | `/products/search`      | public  | Filter by price range (pageable)   |
| `GET`    | `/products/{id}/pitch`  | public  | Generate a marketing pitch         |
| `POST`   | `/products`             | token   | Create a product                   |
| `PUT`    | `/products/{id}`        | token   | Replace a product                  |
| `PATCH`  | `/products/{id}`        | token   | Partially update a product         |
| `DELETE` | `/products/{id}`        | `ADMIN` | Soft-delete a product              |
| `GET`    | `/products/healthcheck` | public  | Returns `Up and running`           |

`GET /products/search` accepts `minPrice`, `maxPrice`, `page`, `size`, and `sort`
(e.g. `sort=price,asc`). It returns a Spring `PagedModel`:

```json
{
	"content": [
		{
			"id": "3f1c…",
			"name": "Pen",
			"price": 50.0,
			"description": "Blue ink",
			"imageUrl": null,
			"category": { "name": "stationery", "description": null }
		}
	],
	"page": { "size": 20, "number": 0, "totalElements": 1, "totalPages": 1 }
}
```

### Search — `/products/v1/search`

| Method | Path                          | Auth   | Description                      |
| ------ | ----------------------------- | ------ | -------------------------------- |
| `POST` | `/products/v1/search`         | public | Body-based search                |
| `GET`  | `/products/v1/search`         | public | Query-string search              |
| `GET`  | `/products/v1/search/meaning` | public | Semantic search (`query`, top 5) |

Request body / parameters (`SearchRequestDto`):

```json
{ "query": "lamp", "maxPrice": 500, "page": 0, "size": 20, "sortBy": "price" }
```

- `sortBy` may be `name` or `price`; anything else returns `400`.
- `size` defaults to `20` and is clamped to `1..50`.
- Only `ACTIVE` products are searched.
- `query` is a `LIKE` match on name or description.
- `/meaning` embeds the query with Gemini and ranks products by cosine similarity.
  If the embedding call fails, it falls back to the plain `LIKE` search.

### Categories — `/categories`

| Method | Path                     | Auth   | Description                       |
| ------ | ------------------------ | ------ | --------------------------------- |
| `GET`  | `/categories/{category}` | public | Average price for a category name |

There is no `GET /categories` list endpoint.

### Internal — `/internal/products`

| Method | Path                        | Auth  | Description                        |
| ------ | --------------------------- | ----- | ---------------------------------- |
| `POST` | `/internal/products/import` | token | Import all products from DummyJSON |

The import reads `https://dummyjson.com/products?limit=0`, maps each item, and creates
categories by name if they do not exist. It needs outbound internet access and is
protected only by "any valid token", not by `ADMIN`.

### Examples

```bash
# Public read
curl http://localhost:8080/products

# Create (any valid token)
curl -X POST http://localhost:8080/products \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"name":"Pen","price":50.00,"description":"Blue ink","category":{"name":"stationery"}}'

# Delete (ADMIN only)
curl -X DELETE http://localhost:8080/products/<uuid> \
  -H "Authorization: Bearer $ADMIN_TOKEN"

# Average category price
curl http://localhost:8080/categories/stationery
```

## Request flow

```
HTTP request
   │
   ▼
Controller  (ProductController, SearchController, CategoryController,
             InternalProductController)
   │  DTO in / DTO out
   ▼
Service     (IProductService → StorageProductService, SearchService,
             MeaningSearchService, PitchService, ProductImportService)
   │
   ▼
Repository  (ProductRepository, CategoryRepository)
   │
   ▼
MySQL
```

Conventions (from `AGENTS.md`):

- Controller → `IProductService` → repository.
- DTOs only at the controller boundary.
- Constructor injection only.

## Security

`config/SecurityConfig.java` configures a stateless OAuth2 resource server:

| Request                    | Rule                    |
| -------------------------- | ----------------------- |
| `GET /**`                  | permit all              |
| `POST /products/v1/search` | permit all              |
| `DELETE /products/**`      | role `ADMIN`            |
| Everything else            | any authenticated token |

Validated JWT claims:

| Claim  | Value                    |
| ------ | ------------------------ |
| `iss`  | `userauthservice`        |
| `aud`  | `productcatalog-api`     |
| `sub`  | user ID                  |
| `role` | mapped to `ROLE_*`       |
| `kid`  | matched against the JWKS |
| `exp`  | enforced                 |

The decoder fetches `AUTH_JWKS_URL` and validates tokens locally. The legacy
`clients/AuthClient.java` and `security/TokenValidationFilter.java` are commented out.

> **Known authorization gap:** create, update, and import require only a valid token,
> while delete is `ADMIN`-gated. The API itself allows any authenticated user to
> mutate products.

## Data model and migrations

`Product` and `Category` extend `BaseEntity`:

- `id` — UUID v7, generated by Hibernate
- `createdAt`, `updatedAt` — `Date`
- `state` — `ACTIVE` / `INACTIVE` (soft delete)

`Product` holds `name`, `price` (`decimal(19,3)`), `description`, `imageUrl`, a
`@ManyToOne` `Category` (cascade all), and `embedding` — a comma-separated string of
768 floats stored as `MEDIUMTEXT`. `Category.name` is unique and not null.

Flyway migrations in [`src/main/resources/db/migration`](./src/main/resources/db/migration):

| Version                 | Change                                          |
| ----------------------- | ----------------------------------------------- |
| `V1__baseline.sql`      | `category` and `product` tables with BIGINT ids |
| `V2__ids_to_uuids.sql`  | migrate ids to `BINARY(16)` UUIDs               |
| `V3__add_embedding.sql` | add `product.embedding` `MEDIUMTEXT`            |

With `baseline-on-migrate=true` and `baseline-version=1`, an existing non-empty
database starts at V1 and then applies V2 and V3.

## Project layout

```
src/main/java/com/project/productcatalogservice/
├── ProductCatalogServiceApplication.java   # @EnableResilientMethods
├── config/SecurityConfig.java              # resource server + rules
├── controller/                             # Product, Search, Category, Internal
├── service/                                # IProductService, StorageProductService,
│                                           # SearchService, MeaningSearchService,
│                                           # PitchService, ProductImportService,
│                                           # ProductEmbedder, DummyProductService
├── repository/                             # ProductRepository, CategoryRepository
├── model/                                  # Product, Category, BaseEntity, enums/State
├── mapper/ProductMapper.java               # entity <-> DTO
├── dto/                                    # request/response DTOs
├── clients/                                # GroqClient, EmbeddingClient, AuthClient*
├── security/                               # TokenValidationFilter*
└── util/ArrayUtils.java

src/main/resources/
├── application.properties
└── db/migration/                           # V1..V3
```

\* commented out.

## Testing

Unit tests (no database):

```powershell
.\mvnw.cmd -q test -Dtest='ProductMapperTest,ArrayUtilTest'
```

Other unit-style tests include `StorageProductServiceTests` and `PitchServiceTests`
(Mockito). `ProductControllersTests` is entirely commented out.

Integration and context tests (`ProductServiceIntegrationTests`,
`ProductCatalogServiceApplicationTests`) boot Spring and need MySQL. The integration
test uses the `test` profile and deletes all products, so it asserts the JDBC URL
contains `_test` and expects a `productcatalogservicetest` schema.

Do not run a bare `mvn test` unless that database exists. `mvn verify` also runs
JaCoCo and enforces **90% line coverage**; it needs the same database.

## Observability

Actuator endpoints exposed:

- `GET /actuator/health`
- `GET /actuator/circuitbreakers` (the `groq` breaker)

`GroqClient.chat` is wrapped in `@CircuitBreaker(name = "groq")`, configured for a
5-call sliding window, 50% failure threshold, and a 15 s open state. When the breaker
is open or Groq fails, `PitchService` returns a deterministic fallback pitch instead
of failing the request.

## AI features

| Feature       | Client                                            | Details                                                                                                               |
| ------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Product pitch | `GroqClient` → `openai/gpt-oss-20b`               | 25-word push notification, max 300 completion tokens; circuit breaker; fallback text on failure                       |
| Embeddings    | `EmbeddingClient` → Gemini `gemini-embedding-001` | 768 dimensions, stored as CSV text; `search.embed-on-start=true` backfills 100 at a time and retries `429` after 62 s |

Semantic search (`/products/v1/search/meaning`) compares the query embedding against
stored product embeddings with cosine similarity.

## Gotchas

- `GROQ_URL` has no default and is required at startup.
- Only `DELETE /products/**` is admin-only; other writes accept any valid token.
- `GET /categories` does not exist; only `/categories/{category}` does.
- `clients/AuthClient.java` and `security/TokenValidationFilter.java` are dead code.
- `spring.jpa.hibernate.ddl-auto=update` and Flyway both touch the schema; use
  `validate` in production.
- The `/internal/products/import` endpoint depends on DummyJSON being reachable.

## Troubleshooting

| Symptom                         | Likely cause                                                  |
| ------------------------------- | ------------------------------------------------------------- |
| Startup fails on `groq.url`     | `GROQ_URL` not set                                            |
| `401` on a write                | missing or expired bearer token                               |
| `403` on delete                 | token has no `ADMIN` role                                     |
| `401` with a fresh token        | wrong issuer/audience or `AUTH_JWKS_URL`                      |
| `429` during embedding backfill | Gemini rate limit; the embedder retries after 62 s            |
| `mvn test` fails on datasource  | integration tests need the `productcatalogservicetest` schema |
