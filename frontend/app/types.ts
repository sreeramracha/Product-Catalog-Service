export type Category = {
	name: string;
	description?: string | null;
};

export type Product = {
	id: string;
	name: string;
	price: number;
	description?: string | null;
	category?: Category | null;
	imageUrl?: string | null;
};

export type CartItem = {
	product: Product;
	quantity: number;
};

export type PaymentGateway = "STRIPE" | "RAZORPAY";

export type Payment = {
	id: string;
	orderRef: string;
	amount: number;
	currency: string;
	gateway: PaymentGateway;
	status: string;
	paymentUrl: string | null;
	failureReason: string | null;
};

export type SearchResults = {
	content: Product[];
};

export type MeaningHit = {
	name: string;
	score: number;
};

export type Toast = {
	message: string;
	type: "success" | "error";
};

export type ProductPitch = {
	name: string;
	text: string;
};

export type AuthUser = {
	email: string;
	role: string;
};
