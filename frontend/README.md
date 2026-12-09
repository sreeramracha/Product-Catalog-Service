# Product Catalog frontend

Next.js App Router UI styled with Tailwind CSS. The frontend calls the existing Spring API through a Next.js rewrite:

- `GET /products` loads catalog products.
- `GET /products/search` filters products by a minimum and maximum price.
- `POST /products/v1/search` performs backend keyword search.
- `GET /products/v1/search/meaning` performs semantic search.
- `POST /products` creates a product.
- `PATCH /products/{id}` updates a product.
- `DELETE /products/{id}` removes a product.
- `GET /products/{id}/pitch` generates a product pitch.
- `GET /categories/{category}` loads the average price for a category.
- `POST /internal/products/import` imports products from DummyJSON.
- `POST /api/auth/signup`, `POST /api/auth/login`, and `GET /api/auth/validateToken` provide customer and administrator access.
- Google sign-in starts at the User Auth service's `/oauth2/authorization/google` endpoint and returns a verified JWT to the frontend popup.
- `POST /payments` creates an authenticated Stripe or Razorpay payment; `POST /payments/{id}/sync` verifies its status.

## Catalog features

- Search by keyword or meaning, filter by category and price, and sort results. Search returns up to 50 matches per request.
- Browse results with eight products per page.
- Save favorites in this browser; favorites are not synced between devices or to the backend.
- Open a product's details from its name or the view button.
- See loading skeletons, action notifications, and reduced-motion-aware transitions.
- Browse the catalog without signing in; product creation, editing, and deletion are available only to authenticated administrators.
- Authenticated administrators can import the DummyJSON sample catalog.
- Create an account or sign in through the User Auth service. All signed-in users can check out; administrator-only catalog controls remain role-gated.
- Sign in or create a customer account with Google OAuth; the auth service sends the token only to the configured frontend origin.
- Add products to a cart, choose Stripe or Razorpay for an idempotent USD payment, open the secure payment link, and ask the Payment service to verify the payment status. Razorpay must be enabled for USD in the merchant account.

## Run locally

1. Start the User Auth service on port `8081`. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in the auth service's server environment, and add `http://localhost:8081/login/oauth2/code/google` as an authorized redirect URI in Google Cloud. `FRONTEND_ORIGIN` defaults to `http://localhost:3000`; set it to the exact frontend origin when deployed. Keep Google credentials out of the frontend `.env`. Public signup and Google sign-in create `USER` accounts only; create/promote an `ADMIN` account separately to manage products.
2. Configure the catalog backend's required `DB_USERNAME`, `DB_PASSWORD`, and `GROQ_API_KEY` environment variables, then start Spring from `backend/`:

    ```powershell
    cd backend
    .\mvnw.cmd spring-boot:run
    ```

3. Start PaymentService on port `8082` with its database configured and credentials for the gateway(s) you want to offer (`STRIPE_SECRET_KEY`, or `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`). Its auth JWKS URL defaults to the User Auth service at `http://localhost:8081/.well-known/jwks.json`.
4. If a service uses a different address, set `BACKEND_URL`, `AUTH_SERVICE_URL`, or `PAYMENT_SERVICE_URL` in the frontend environment. Razorpay checkout requires USD support on the merchant account.
5. Install dependencies and start the frontend from `frontend/`:

    ```powershell
    cd frontend
    npm install
    npm run dev
    ```

Open [http://localhost:3000](http://localhost:3000).
