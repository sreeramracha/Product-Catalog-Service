import { LoaderCircle, Minus, Plus, ShoppingCart, X } from "lucide-react";
import type { Dispatch, SetStateAction } from "react";
import { formatPrice } from "../lib/format-price";
import type { CartItem, Payment, PaymentGateway } from "../types";

type Props = {
	isOpen: boolean;
	setIsOpen: Dispatch<SetStateAction<boolean>>;
	items: CartItem[];
	isAuthenticated: boolean;
	payment: Payment | null;
	selectedGateway: PaymentGateway;
	setSelectedGateway: (gateway: PaymentGateway) => void;
	isCreatingPayment: boolean;
	checkoutError: string;
	setCheckoutError: Dispatch<SetStateAction<string>>;
	createPayment: (forceNewAttempt?: boolean) => void | Promise<void>;
	syncPayment: () => void | Promise<void>;
	isSyncingPayment: boolean;
	updateQuantity: (productId: string, quantity: number) => void;
	onSignIn: () => void;
};

export function CartDialog({
	isOpen,
	setIsOpen,
	items,
	isAuthenticated,
	payment,
	selectedGateway,
	setSelectedGateway,
	isCreatingPayment,
	checkoutError,
	setCheckoutError,
	createPayment,
	syncPayment,
	isSyncingPayment,
	updateQuantity,
	onSignIn,
}: Props) {
	if (!isOpen) return null;

	const totalCents = items.reduce(
		(total, item) =>
			total + Math.round(item.product.price * 100) * item.quantity,
		0,
	);
	const isBusy = isCreatingPayment || isSyncingPayment;
	const canCreatePayment =
		!payment ||
		["FAILED", "EXPIRED", "CANCELLED"].includes(payment.status);
	const gatewayLabel =
		selectedGateway === "STRIPE" ? "Stripe" : "Razorpay";

	return (
		<div
			className="fixed inset-0 z-20 flex items-center justify-center bg-[#16231d]/40 p-4"
			onMouseDown={(event) => {
				if (!isBusy && event.target === event.currentTarget)
					setIsOpen(false);
			}}
		>
			<section
				aria-labelledby="cart-title"
				aria-modal="true"
				className="modal-enter max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
				role="dialog"
			>
				<div className="mb-5 flex items-start justify-between">
					<div>
						<p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.13em] text-[var(--green)]">
							<ShoppingCart size={15} /> Your order
						</p>
						<h3
							className="mt-2 text-xl font-semibold tracking-[-0.04em]"
							id="cart-title"
						>
							Shopping cart
						</h3>
					</div>
					<button
						aria-label="Close cart"
						className="rounded-lg p-2 text-[#859087] hover:bg-[#f3f5f1]"
						disabled={isBusy}
						onClick={() => setIsOpen(false)}
						type="button"
					>
						<X size={17} />
					</button>
				</div>

				{items.length === 0 ? (
					<p className="rounded-xl bg-[#f7f8f5] px-4 py-8 text-center text-sm text-[#77817b]">
						Your cart is empty. Add products from the catalog to
						start an order.
					</p>
				) : (
					<div className="divide-y divide-[var(--line)]">
						{items.map(({ product, quantity }) => (
							<div
								className="flex items-center justify-between gap-4 py-3"
								key={product.id}
							>
								<div className="min-w-0">
									<p className="truncate text-sm font-semibold">
										{product.name}
									</p>
									<p className="mt-1 text-xs text-[#77817b]">
										{formatPrice(product.price)} each
									</p>
								</div>
								<div className="flex items-center gap-3">
									<div className="flex items-center gap-2 rounded-lg border border-[var(--line)] p-1">
										<button
											aria-label={`Decrease ${product.name} quantity`}
											className="rounded p-1 text-[#647168] hover:bg-[#f3f5f1]"
											disabled={isBusy}
											onClick={() =>
												updateQuantity(
													product.id,
													quantity - 1,
												)
											}
											type="button"
										>
											<Minus size={13} />
										</button>
										<span className="min-w-4 text-center text-xs">
											{quantity}
										</span>
										<button
											aria-label={`Increase ${product.name} quantity`}
											className="rounded p-1 text-[#647168] hover:bg-[#f3f5f1]"
											disabled={isBusy}
											onClick={() =>
												updateQuantity(
													product.id,
													quantity + 1,
												)
											}
											type="button"
										>
											<Plus size={13} />
										</button>
									</div>
									<p className="w-20 text-right text-sm font-semibold">
										{formatPrice(
											Math.round(product.price * 100) *
												quantity /
												100,
										)}
									</p>
								</div>
							</div>
						))}
					</div>
				)}

				{items.length > 0 && (
					<>
						<div className="mt-4 flex justify-between border-t border-[var(--line)] pt-4 text-sm">
							<span className="font-semibold">Total (USD)</span>
							<span className="font-semibold text-[var(--green)]">
								{formatPrice(totalCents / 100)}
							</span>
						</div>
						<label className="mt-4 block text-xs font-medium text-[#59665e]">
							Payment gateway
							<select
								aria-label="Choose a payment gateway"
								className="mt-1.5 w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-sm outline-none focus:border-[#a7c3ad] disabled:bg-[#f5f6f2]"
								disabled={
									isBusy || payment?.status === "PENDING"
								}
								onChange={(event) => {
									const gateway = event.target.value;
									if (
										gateway === "STRIPE" ||
										gateway === "RAZORPAY"
									) {
										setSelectedGateway(gateway);
									}
								}}
								value={selectedGateway}
							>
								<option value="STRIPE">Stripe</option>
								<option value="RAZORPAY">Razorpay</option>
							</select>
						</label>
						<p className="mt-2 text-xs leading-5 text-[#77817b]">
							Checkout is handled by {gatewayLabel}; prices are
							charged in USD. Razorpay must be enabled for USD in
							your merchant account.
						</p>
						{!isAuthenticated && (
							<p className="mt-2 text-xs text-[#923f2e]">
								Sign in or create an account before checkout.
							</p>
						)}
						{totalCents < 100 && (
							<p className="mt-2 text-xs text-[#923f2e]">
								The payment service requires an order total of at
								least $1.00.
							</p>
						)}
						{checkoutError && (
							<p className="mt-3 rounded-lg bg-[#fff7f4] px-3 py-2 text-xs text-[#923f2e]">
								{checkoutError}
							</p>
						)}
						<div className="mt-5 flex flex-wrap justify-end gap-2">
							<button
								className="rounded-xl border border-[var(--line)] px-4 py-2.5 text-xs font-semibold text-[#647168] hover:bg-[#f4f6f2]"
								disabled={isBusy}
								onClick={() => setIsOpen(false)}
								type="button"
							>
								Continue shopping
							</button>
							{!isAuthenticated ? (
								<button
									className="rounded-xl bg-[var(--green)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--green-dark)]"
									onClick={onSignIn}
									type="button"
								>
									Sign in to checkout
								</button>
							) : canCreatePayment ? (
								<button
									className="flex items-center gap-2 rounded-xl bg-[var(--green)] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[var(--green-dark)] disabled:cursor-not-allowed disabled:opacity-60"
									disabled={
										totalCents < 100 || isCreatingPayment
									}
									onClick={() =>
										void createPayment(Boolean(payment))
									}
									type="button"
								>
									{isCreatingPayment && (
										<LoaderCircle
											className="animate-spin"
											size={14}
										/>
									)}
									{payment
										? "Try payment again"
										: `Pay with ${gatewayLabel}`}
								</button>
							) : null}
						</div>
					</>
				)}

				{payment && (
					<div className="mt-5 rounded-xl border border-[var(--line)] bg-[#fbfcfa] p-4">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<div>
								<p className="text-sm font-semibold">
									Payment {payment.status.toLowerCase()}
								</p>
								<p className="mt-1 text-xs text-[#77817b]">
									Order {payment.orderRef} ·{" "}
									{formatPrice(payment.amount / 100)} via{" "}
									{payment.gateway}
								</p>
							</div>
							{payment.status === "PENDING" && (
								<button
									className="rounded-lg border border-[var(--line)] px-3 py-2 text-xs font-semibold text-[#59665e] hover:bg-white disabled:opacity-60"
									disabled={isSyncingPayment}
									onClick={() => void syncPayment()}
									type="button"
								>
									{isSyncingPayment
										? "Checking…"
										: "Check payment status"}
								</button>
							)}
						</div>
						{payment.failureReason && (
							<p className="mt-2 text-xs text-[#923f2e]">
								{payment.failureReason}
							</p>
						)}
						{payment.paymentUrl &&
							payment.status === "PENDING" && (
								<a
									className="mt-3 inline-flex rounded-lg bg-[var(--green)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--green-dark)]"
									href={payment.paymentUrl}
									rel="noreferrer"
									target="_blank"
								>
									Continue to secure payment
								</a>
							)}
					</div>
				)}
			</section>
		</div>
	);
}
