"use client";

import { ArrowDownWideNarrow, X } from "lucide-react";
import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { CatalogContent } from "./components/CatalogContent";
import { CatalogHeader } from "./components/CatalogHeader";
import { CatalogSidebar } from "./components/CatalogSidebar";
import { CartDialog } from "./components/CartDialog";
import { ProductDialogs } from "./components/ProductDialogs";
import {
	AUTH_EMAIL_STORAGE_KEY,
	AUTH_TOKEN_STORAGE_KEY,
} from "./constants";
import { useCatalogView } from "./hooks/useCatalogView";
import { useFavorites } from "./hooks/useFavorites";
import { apiRequest, paymentRequest } from "./lib/api-client";
import { formatPrice } from "./lib/format-price";
import type {
	AuthUser,
	CartItem,
	MeaningHit,
	Payment,
	PaymentGateway,
	Product,
	ProductPitch,
	SearchResults,
	Toast,
} from "./types";

export default function CatalogDashboard() {
	const [products, setProducts] = useState<Product[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [query, setQuery] = useState("");
	const [appliedQuery, setAppliedQuery] = useState("");
	const [searchMode, setSearchMode] = useState<"keyword" | "meaning">(
		"keyword",
	);
	const [appliedSearchMode, setAppliedSearchMode] = useState<
		"keyword" | "meaning"
	>("keyword");
	const [categoryFilter, setCategoryFilter] = useState("All categories");
	const [minPrice, setMinPrice] = useState("");
	const [maxPrice, setMaxPrice] = useState("");
	const [appliedRange, setAppliedRange] = useState<{
		min: string;
		max: string;
	} | null>(null);
	const [isCreateOpen, setIsCreateOpen] = useState(false);
	const [isSaving, setIsSaving] = useState(false);
	const [isImporting, setIsImporting] = useState(false);
	const [pitch, setPitch] = useState<ProductPitch | null>(null);
	const [pitchLoading, setPitchLoading] = useState<string | null>(null);
	const [average, setAverage] = useState<number | null>(null);
	const [averageLoading, setAverageLoading] = useState(false);
	const [sortOrder, setSortOrder] = useState("name-asc");
	const [currentPage, setCurrentPage] = useState(1);
	const [showFavorites, setShowFavorites] = useState(false);
	const [selectedProduct, setSelectedProduct] = useState<Product | null>(
		null,
	);
	const [toast, setToast] = useState<Toast | null>(null);
	const { favoriteIds, setFavoriteIds, toggleFavorite } =
		useFavorites(setToast);
	const [adminToken, setAdminToken] = useState("");
	const [adminUser, setAdminUser] = useState<AuthUser | null>(null);
	const [authChecking, setAuthChecking] = useState(true);
	const [isLoginOpen, setIsLoginOpen] = useState(false);
	const [isSignUp, setIsSignUp] = useState(false);
	const [isLoginLoading, setIsLoginLoading] = useState(false);
	const [isGoogleLoading, setIsGoogleLoading] = useState(false);
	const [isCartOpen, setIsCartOpen] = useState(false);
	const [cartItems, setCartItems] = useState<CartItem[]>([]);
	const [payment, setPayment] = useState<Payment | null>(null);
	const [selectedGateway, setSelectedGateway] =
		useState<PaymentGateway>("STRIPE");
	const [isCreatingPayment, setIsCreatingPayment] = useState(false);
	const [isSyncingPayment, setIsSyncingPayment] = useState(false);
	const [checkoutError, setCheckoutError] = useState("");
	const [editingProduct, setEditingProduct] = useState<Product | null>(null);
	const productRequestId = useRef(0);
	const idempotencyKey = useRef<{
		fingerprint: string;
		key: string;
		orderRef: string;
	} | null>(null);
	const googlePopup = useRef<Window | null>(null);
	const googlePopupTimer = useRef<number | null>(null);

	const isAdmin = adminUser?.role === "ADMIN";
	const cartCount = cartItems.reduce((count, item) => count + item.quantity, 0);
	const { categories, visibleProducts, pageCount, paginatedProducts } =
		useCatalogView({
			products,
			query: "",
			categoryFilter,
			appliedRange,
			showFavorites,
			favoriteIds,
			sortOrder,
			currentPage,
			setCurrentPage,
		});

	const loadProducts = useCallback(async () => {
		const requestId = ++productRequestId.current;
		setLoading(true);
		setError("");
		try {
			if (appliedQuery && appliedSearchMode === "meaning") {
				const hits = await apiRequest<MeaningHit[]>(
					`/products/v1/search/meaning?query=${encodeURIComponent(appliedQuery)}`,
				);
				if (requestId !== productRequestId.current) return;
				const catalog = await apiRequest<Product[]>("/products");
				const productsByName = new Map(
					catalog.map((product) => [
						product.name.toLocaleLowerCase(),
						product,
					]),
				);
				if (requestId !== productRequestId.current) return;
				setProducts(
					hits
						.map((hit) =>
							productsByName.get(hit.name.toLocaleLowerCase()),
						)
						.filter((product): product is Product =>
							Boolean(product),
						),
				);
			} else if (appliedQuery) {
				const result = await apiRequest<SearchResults>(
					"/products/v1/search",
					{
						method: "POST",
						body: JSON.stringify({
							query: appliedQuery,
							maxPrice: appliedRange
								? Number(appliedRange.max)
								: null,
							page: 0,
							size: 50,
							sortBy: "name",
						}),
					},
				);
				if (requestId !== productRequestId.current) return;
				setProducts(result.content ?? []);
			} else if (appliedRange) {
				const path = `/products/search?minPrice=${encodeURIComponent(appliedRange.min)}&maxPrice=${encodeURIComponent(appliedRange.max)}&page=0&size=100&sort=price,asc`;
				const result = await apiRequest<SearchResults>(path);
				if (requestId !== productRequestId.current) return;
				setProducts(result.content ?? []);
			} else {
				const result = await apiRequest<Product[]>("/products");
				if (requestId !== productRequestId.current) return;
				setProducts(result);
			}
		} catch (requestError) {
			if (requestId !== productRequestId.current) return;
			setError(
				requestError instanceof Error
					? requestError.message
					: "Could not load products from the catalog service.",
			);
		} finally {
			if (requestId === productRequestId.current) setLoading(false);
		}
	}, [appliedQuery, appliedRange, appliedSearchMode]);

	function stopGooglePopupPolling() {
		if (googlePopupTimer.current !== null) {
			window.clearInterval(googlePopupTimer.current);
			googlePopupTimer.current = null;
		}
		googlePopup.current = null;
	}

	function startGoogleSignIn() {
		if (googlePopup.current && !googlePopup.current.closed) {
			googlePopup.current.focus();
			return;
		}

		setError("");
		const popup = window.open(
			"/auth-api/oauth2/authorization/google",
			"google-sign-in",
			"popup=yes,width=500,height=650,resizable=yes,scrollbars=yes",
		);
		if (!popup) {
			const message =
				"Your browser blocked the Google sign-in window. Allow popups and try again.";
			setError(message);
			setToast({ message, type: "error" });
			return;
		}

		googlePopup.current = popup;
		setIsGoogleLoading(true);
		googlePopupTimer.current = window.setInterval(() => {
			if (!popup.closed) return;
			stopGooglePopupPolling();
			setIsGoogleLoading(false);
		}, 250);
	}

	useEffect(() => {
		const expectedAuthOrigin = new URL(
			process.env.NEXT_PUBLIC_AUTH_SERVICE_ORIGIN ??
				"http://localhost:8081",
		).origin;
		const handleGoogleMessage = (event: MessageEvent<unknown>) => {
			const popup = googlePopup.current;
			if (
				!popup ||
				event.origin !== expectedAuthOrigin ||
				event.source !== popup ||
				typeof event.data !== "object" ||
				event.data === null
			) {
				return;
			}

			const message = event.data as {
				type?: unknown;
				token?: unknown;
			};
			if (
				message.type !== "shopnest:google-oauth-success" ||
				typeof message.token !== "string" ||
				!message.token
			) {
				return;
			}

			const token = message.token;
			stopGooglePopupPolling();
			setIsGoogleLoading(false);
			void (async () => {
				try {
					const validationResponse = await fetch(
						"/auth-api/api/auth/validateToken",
						{
							headers: { Authorization: `Bearer ${token}` },
						},
					);
					if (!validationResponse.ok) {
						throw new Error(
							"Google sign-in succeeded, but the account could not be verified.",
						);
					}

					const validatedUser =
						(await validationResponse.json()) as AuthUser;
					if (!validatedUser.role) {
						throw new Error(
							"The auth service returned an invalid account.",
						);
					}
					const user = {
						...validatedUser,
						email: "Google account",
					};
					window.sessionStorage.setItem(
						AUTH_TOKEN_STORAGE_KEY,
						token,
					);
					window.sessionStorage.setItem(
						AUTH_EMAIL_STORAGE_KEY,
						user.email,
					);
					setAdminToken(token);
					setAdminUser(user);
					setIsLoginOpen(false);
					setIsSignUp(false);
					setToast({
						message: "Signed in with Google.",
						type: "success",
					});
				} catch (authError) {
					const errorMessage =
						authError instanceof Error
							? authError.message
							: "Could not complete Google sign-in.";
					setError(errorMessage);
					setToast({ message: errorMessage, type: "error" });
				}
			})();
		};

		window.addEventListener("message", handleGoogleMessage);
		return () => {
			window.removeEventListener("message", handleGoogleMessage);
			if (googlePopupTimer.current !== null) {
				window.clearInterval(googlePopupTimer.current);
				googlePopupTimer.current = null;
			}
			googlePopup.current?.close();
			googlePopup.current = null;
		};
	}, []);

	useEffect(() => {
		void loadProducts();
	}, [loadProducts]);

	useEffect(() => {
		let ignored = false;
		const savedToken = window.sessionStorage.getItem(
			AUTH_TOKEN_STORAGE_KEY,
		);
		const savedEmail = window.sessionStorage.getItem(
			AUTH_EMAIL_STORAGE_KEY,
		);
		if (!savedToken) {
			setAuthChecking(false);
			return;
		}

		fetch("/auth-api/api/auth/validateToken", {
			headers: { Authorization: `Bearer ${savedToken}` },
		})
			.then(async (response) => {
				if (!response.ok) {
					throw new Error(
						"Your saved session has expired. Please sign in again.",
					);
				}
				return (await response.json()) as AuthUser;
			})
			.then((user) => {
				if (ignored) return;
				if (!user.role) {
					throw new Error("The auth service returned an invalid account.");
				}
				setAdminToken(savedToken);
				setAdminUser({ ...user, email: savedEmail ?? "" });
			})
			.catch((authError: unknown) => {
				window.sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
				window.sessionStorage.removeItem(AUTH_EMAIL_STORAGE_KEY);
				if (!ignored && authError instanceof Error) {
					setToast({ message: authError.message, type: "error" });
				}
			})
			.finally(() => {
				if (!ignored) setAuthChecking(false);
			});

		return () => {
			ignored = true;
		};
	}, []);

	useEffect(() => {
		if (!toast) return;
		const timeoutId = window.setTimeout(() => setToast(null), 3500);
		return () => window.clearTimeout(timeoutId);
	}, [toast]);

	useEffect(() => {
		if (categoryFilter !== "All categories") {
			let ignored = false;
			setAverageLoading(true);
			setAverage(null);
			apiRequest<number | null>(
				`/categories/${encodeURIComponent(categoryFilter)}`,
			)
				.then((value) => {
					if (!ignored) setAverage(value);
				})
				.catch((requestError: unknown) => {
					if (ignored) return;
					setError(
						requestError instanceof Error
							? requestError.message
							: "Could not load the category average.",
					);
				})
				.finally(() => {
					if (!ignored) setAverageLoading(false);
				});
			return () => {
				ignored = true;
			};
		} else {
			setAverage(null);
		}
	}, [categoryFilter]);

	async function applyPriceRange(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const min = Number(minPrice);
		const max = Number(maxPrice);
		if (
			!minPrice ||
			!maxPrice ||
			!Number.isFinite(min) ||
			!Number.isFinite(max) ||
			min > max
		) {
			setError(
				"Enter a valid minimum and maximum price, with the minimum no greater than the maximum.",
			);
			return;
		}
		setError("");
		setAppliedRange({ min: minPrice, max: maxPrice });
	}

	function searchProducts(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		setError("");
		setCurrentPage(1);
		setAppliedQuery(query.trim());
		setAppliedSearchMode(searchMode);
		setSortOrder(
			query.trim() && searchMode === "meaning"
				? "relevance"
				: "name-asc",
		);
	}

	function clearPriceRange() {
		setAppliedRange(null);
		setMinPrice("");
		setMaxPrice("");
	}

	async function createProduct(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const formData = new FormData(event.currentTarget);
		const categoryName = String(formData.get("category") ?? "").trim();
		const payload = {
			name: String(formData.get("name") ?? "").trim(),
			price: Number(formData.get("price")),
			description: String(formData.get("description") ?? "").trim(),
			imageUrl: String(formData.get("imageUrl") ?? "").trim(),
			category: categoryName ? { name: categoryName } : null,
		};

		setIsSaving(true);
		setError("");
		try {
			await apiRequest<Product>(
				"/products",
				{
					method: "POST",
					body: JSON.stringify(payload),
				},
				adminToken,
			);
			setIsCreateOpen(false);
			await loadProducts();
			setToast({
				message: "Product added to your catalog.",
				type: "success",
			});
		} catch (requestError) {
			setError(
				requestError instanceof Error
					? requestError.message
					: "Could not create the product.",
			);
		} finally {
			setIsSaving(false);
		}
	}

	async function generatePitch(product: Product) {
		setPitchLoading(product.id);
		setError("");
		try {
			const response = await apiRequest<{ id: string; pitch: string }>(
				`/products/${product.id}/pitch`,
			);
			setPitch({ name: product.name, text: response.pitch });
		} catch (requestError) {
			setError(
				requestError instanceof Error
					? requestError.message
					: "Could not generate a product pitch.",
			);
		} finally {
			setPitchLoading(null);
		}
	}

	async function importProducts() {
		if (
			!window.confirm(
				"Import all available products from DummyJSON into this catalog?",
			)
		) {
			return;
		}
		setIsImporting(true);
		setError("");
		try {
			const message = await apiRequest<string>(
				"/internal/products/import",
				{ method: "POST" },
				adminToken,
			);
			await loadProducts();
			setToast({ message, type: "success" });
		} catch (requestError) {
			setError(
				requestError instanceof Error
					? requestError.message
					: "Could not import products.",
			);
		} finally {
			setIsImporting(false);
		}
	}

	async function deleteProduct(product: Product) {
		if (!window.confirm(`Remove "${product.name}" from the catalog?`))
			return;
		setError("");
		try {
			await apiRequest<void>(
				`/products/${product.id}`,
				{ method: "DELETE" },
				adminToken,
			);
			setProducts((current) =>
				current.filter((item) => item.id !== product.id),
			);
			setFavoriteIds((current) =>
				current.filter((id) => id !== product.id),
			);
			if (selectedProduct?.id === product.id) setSelectedProduct(null);
			setToast({
				message: "Product removed from your catalog.",
				type: "success",
			});
		} catch (requestError) {
			setError(
				requestError instanceof Error
					? requestError.message
					: "Could not remove the product.",
			);
		}
	}

	async function authenticate(email: string, password: string) {
		const loginResponse = await fetch("/auth-api/api/auth/login", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ email, password }),
		});
		if (!loginResponse.ok) {
			throw new Error(
				loginResponse.status === 401
					? "Email or password is incorrect."
					: (await loginResponse.text()) || "Could not sign in.",
			);
		}

		const loginResult = (await loginResponse.json()) as { token: string };
		const validationResponse = await fetch(
			"/auth-api/api/auth/validateToken",
			{
				headers: { Authorization: `Bearer ${loginResult.token}` },
			},
		);
		if (!validationResponse.ok) {
			throw new Error(
				"Sign-in succeeded, but the account role could not be verified.",
			);
		}
		const validatedUser = (await validationResponse.json()) as AuthUser;
		if (!validatedUser.role) {
			throw new Error("The auth service returned an invalid account.");
		}
		return {
			token: loginResult.token,
			user: { ...validatedUser, email },
		};
	}

	async function login(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const formData = new FormData(event.currentTarget);
		const email = String(formData.get("email") ?? "").trim();
		setIsLoginLoading(true);
		setError("");
		try {
			const { token, user } = await authenticate(
				email,
				String(formData.get("password") ?? ""),
			);

			window.sessionStorage.setItem(
				AUTH_TOKEN_STORAGE_KEY,
				token,
			);
			window.sessionStorage.setItem(AUTH_EMAIL_STORAGE_KEY, email);
			setAdminToken(token);
			setAdminUser(user);
			setIsLoginOpen(false);
			setIsSignUp(false);
			setToast({
				message: `Signed in as ${user.email}.`,
				type: "success",
			});
		} catch (requestError) {
			const message =
				requestError instanceof Error
					? requestError.message
					: "Could not sign in.";
			setError(
				message,
			);
			setToast({ message, type: "error" });
		} finally {
			setIsLoginLoading(false);
		}
	}

	async function signUp(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		const formData = new FormData(event.currentTarget);
		const email = String(formData.get("email") ?? "").trim();
		const password = String(formData.get("password") ?? "");
		setIsLoginLoading(true);
		setError("");
		try {
			const signupResponse = await fetch("/auth-api/api/auth/signup", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ email, password }),
			});
			if (!signupResponse.ok) {
				throw new Error(
					signupResponse.status === 400
						? "Account creation failed. Check your email and password; the email may already be registered."
						: (await signupResponse.text()) ||
								"Could not create your account.",
				);
			}
			const { token, user } = await authenticate(email, password);
			window.sessionStorage.setItem(
				AUTH_TOKEN_STORAGE_KEY,
				token,
			);
			window.sessionStorage.setItem(AUTH_EMAIL_STORAGE_KEY, email);
			setAdminToken(token);
			setAdminUser(user);
			setIsLoginOpen(false);
			setIsSignUp(false);
			setToast({
				message: `Account created. Welcome, ${user.email}.`,
				type: "success",
			});
		} catch (requestError) {
			const message =
				requestError instanceof Error
					? requestError.message
					: "Could not create your account.";
			setError(
				message,
			);
			setToast({ message, type: "error" });
		} finally {
			setIsLoginLoading(false);
		}
	}

	function logoutAdmin() {
		window.sessionStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
		window.sessionStorage.removeItem(AUTH_EMAIL_STORAGE_KEY);
		setAdminToken("");
		setAdminUser(null);
		setPayment(null);
		idempotencyKey.current = null;
		setCheckoutError("");
		setEditingProduct(null);
		setIsCreateOpen(false);
		setToast({ message: "You have signed out.", type: "success" });
	}

	function addToCart(product: Product) {
		setCartItems((current) => {
			const existing = current.find(
				(item) => item.product.id === product.id,
			);
			return existing
				? current.map((item) =>
						item.product.id === product.id
							? { ...item, quantity: item.quantity + 1 }
							: item,
					)
				: [...current, { product, quantity: 1 }];
		});
		setPayment(null);
		setCheckoutError("");
		setToast({ message: `${product.name} added to cart.`, type: "success" });
	}

	function updateCartQuantity(productId: string, quantity: number) {
		setCartItems((current) =>
			quantity <= 0
				? current.filter((item) => item.product.id !== productId)
				: current.map((item) =>
						item.product.id === productId
							? { ...item, quantity }
							: item,
					),
		);
		setPayment(null);
		setCheckoutError("");
	}

	function changePaymentGateway(gateway: PaymentGateway) {
		if (payment?.status === "PENDING") return;
		setSelectedGateway(gateway);
		setPayment(null);
		idempotencyKey.current = null;
		setCheckoutError("");
	}

	async function createPayment(forceNewAttempt = false) {
		if (!adminToken || cartItems.length === 0) return;
		const amount = cartItems.reduce(
			(total, item) =>
				total + Math.round(item.product.price * 100) * item.quantity,
			0,
		);
		if (amount < 100) {
			setCheckoutError(
				"The payment service requires an order total of at least $1.00.",
			);
			return;
		}

		const fingerprint = cartItems
			.map((item) => `${item.product.id}:${item.quantity}`)
			.sort()
			.join("|") + `:${selectedGateway}`;
		if (
			forceNewAttempt ||
			idempotencyKey.current?.fingerprint !== fingerprint
		) {
			idempotencyKey.current = {
				fingerprint,
				key: window.crypto.randomUUID(),
				orderRef: `order-${window.crypto.randomUUID()}`,
			};
		}
		const paymentAttempt = idempotencyKey.current;
		if (!paymentAttempt) return;

		setIsCreatingPayment(true);
		setCheckoutError("");
		try {
			const result = await paymentRequest<Payment>(
				"/payments",
				{
					method: "POST",
					headers: {
						"Idempotency-Key": paymentAttempt.key,
					},
					body: JSON.stringify({
						orderRef: paymentAttempt.orderRef,
						amount,
						description: `Catalog order with ${cartCount} item${cartCount === 1 ? "" : "s"}`,
						gateway: selectedGateway,
						currency: "USD",
					}),
				},
				adminToken,
			);
			setPayment(result);
		} catch (requestError) {
			setCheckoutError(
				requestError instanceof Error
					? requestError.message
					: "Could not start the payment.",
			);
		} finally {
			setIsCreatingPayment(false);
		}
	}

	async function syncPayment() {
		if (!payment || !adminToken) return;
		setIsSyncingPayment(true);
		setCheckoutError("");
		try {
			const updatedPayment = await paymentRequest<Payment>(
				`/payments/${payment.id}/sync`,
				{ method: "POST" },
				adminToken,
			);
			setPayment(updatedPayment);
			if (updatedPayment.status === "PAID") {
				setCartItems([]);
				setToast({
					message: "Payment confirmed. Thank you for your order!",
					type: "success",
				});
			}
		} catch (requestError) {
			setCheckoutError(
				requestError instanceof Error
					? requestError.message
					: "Could not check the payment status.",
			);
		} finally {
			setIsSyncingPayment(false);
		}
	}

	async function updateProduct(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!editingProduct) return;
		const formData = new FormData(event.currentTarget);
		const categoryName = String(formData.get("category") ?? "").trim();
		const payload = {
			name: String(formData.get("name") ?? "").trim(),
			price: Number(formData.get("price")),
			description: String(formData.get("description") ?? "").trim(),
			imageUrl: String(formData.get("imageUrl") ?? "").trim(),
			category: categoryName ? { name: categoryName } : null,
		};

		setIsSaving(true);
		setError("");
		try {
			await apiRequest<Product>(
				`/products/${editingProduct.id}`,
				{
					method: "PATCH",
					body: JSON.stringify(payload),
				},
				adminToken,
			);
			setEditingProduct(null);
			await loadProducts();
			setToast({ message: "Product updated.", type: "success" });
		} catch (requestError) {
			setError(
				requestError instanceof Error
					? requestError.message
					: "Could not update the product.",
			);
		} finally {
			setIsSaving(false);
		}
	}

	const averageLabel = averageLoading
		? "Loading…"
		: average === null
			? "No average available"
			: formatPrice(average);

	return (
		<main className="page-enter min-h-screen md:flex">
			<CatalogSidebar
				categories={categories}
				showFavorites={showFavorites}
				setShowFavorites={setShowFavorites}
				favoriteIds={favoriteIds}
				setCategoryFilter={setCategoryFilter}
				adminUser={adminUser}
				isAdmin={isAdmin}
			/>

			<section className="min-w-0 flex-1">
				<CatalogHeader
					isAdmin={isAdmin}
					isAuthenticated={Boolean(adminUser)}
					authChecking={authChecking}
					logoutAdmin={logoutAdmin}
					importProducts={importProducts}
					isImporting={isImporting}
					setIsCreateOpen={setIsCreateOpen}
					setIsLoginOpen={setIsLoginOpen}
					setIsCartOpen={setIsCartOpen}
					cartCount={cartCount}
				/>

				<div className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8 lg:px-10">
					<div className="mb-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
						<div>
							<p className="mb-2 text-xs font-semibold uppercase tracking-[0.13em] text-[var(--green)]">
								Monday, your catalog is looking good
							</p>
							<h2 className="text-3xl font-semibold tracking-[-0.055em] sm:text-[38px]">
								Product overview
								<span className="text-[#91ad98]">.</span>
							</h2>
							<p className="mt-2 text-sm text-[#79837d]">
								Keep every detail in one considered place.
							</p>
						</div>
						<button
							onClick={() => void loadProducts()}
							className="flex w-fit items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#56635b] hover:bg-[#fafbf8]"
						>
							<ArrowDownWideNarrow size={15} />
							Refresh catalog
						</button>
					</div>

					{error && (
						<div
							role="alert"
							className="mb-6 flex items-start justify-between gap-4 rounded-xl border border-[#f1d2c8] bg-[#fff7f4] px-4 py-3 text-sm text-[#923f2e]"
						>
							<span>{error}</span>
							<button
								aria-label="Dismiss error"
								onClick={() => setError("")}
							>
								<X size={16} />
							</button>
						</div>
					)}

					<CatalogContent
						products={products}
						loading={loading}
						categories={categories}
						categoryFilter={categoryFilter}
						setCategoryFilter={setCategoryFilter}
						averageLabel={averageLabel}
						showFavorites={showFavorites}
						visibleProducts={visibleProducts}
						appliedRange={appliedRange}
						query={query}
						setQuery={setQuery}
						searchMode={searchMode}
						setSearchMode={setSearchMode}
						searchProducts={searchProducts}
						sortOrder={sortOrder}
						setSortOrder={setSortOrder}
						minPrice={minPrice}
						setMinPrice={setMinPrice}
						maxPrice={maxPrice}
						setMaxPrice={setMaxPrice}
						applyPriceRange={applyPriceRange}
						clearPriceRange={clearPriceRange}
						paginatedProducts={paginatedProducts}
						currentPage={currentPage}
						setCurrentPage={setCurrentPage}
						pageCount={pageCount}
						favoriteIds={favoriteIds}
						toggleFavorite={toggleFavorite}
						setSelectedProduct={setSelectedProduct}
						isAdmin={isAdmin}
						setEditingProduct={setEditingProduct}
						pitchLoading={pitchLoading}
						generatePitch={generatePitch}
						deleteProduct={deleteProduct}
						addToCart={addToCart}
					/>
				</div>
			</section>

			<ProductDialogs
				isCreateOpen={isCreateOpen}
				setIsCreateOpen={setIsCreateOpen}
				categories={categories}
				isSaving={isSaving}
				createProduct={createProduct}
				isLoginOpen={isLoginOpen}
				setIsLoginOpen={setIsLoginOpen}
				isLoginLoading={isLoginLoading}
				loginAsAdmin={login}
				isGoogleLoading={isGoogleLoading}
				startGoogleSignIn={startGoogleSignIn}
				isSignUp={isSignUp}
				setIsSignUp={setIsSignUp}
				signUp={signUp}
				editingProduct={editingProduct}
				setEditingProduct={setEditingProduct}
				updateProduct={updateProduct}
				pitch={pitch}
				setPitch={setPitch}
				selectedProduct={selectedProduct}
				setSelectedProduct={setSelectedProduct}
				favoriteIds={favoriteIds}
				toggleFavorite={toggleFavorite}
				addToCart={addToCart}
				toast={toast}
				setToast={setToast}
			/>
			<CartDialog
				isOpen={isCartOpen}
				setIsOpen={setIsCartOpen}
				items={cartItems}
				isAuthenticated={Boolean(adminUser)}
				payment={payment}
				selectedGateway={selectedGateway}
				setSelectedGateway={changePaymentGateway}
				isCreatingPayment={isCreatingPayment}
				checkoutError={checkoutError}
				setCheckoutError={setCheckoutError}
				createPayment={createPayment}
				syncPayment={syncPayment}
				isSyncingPayment={isSyncingPayment}
				updateQuantity={updateCartQuantity}
				onSignIn={() => {
					setIsSignUp(false);
					setIsLoginOpen(true);
				}}
			/>
		</main>
	);
}
