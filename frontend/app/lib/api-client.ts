async function request<T>(
	url: string,
	path: string,
	init?: RequestInit,
	token?: string,
): Promise<T> {
	const response = await fetch(`${url}${path}`, {
		...init,
		headers: {
			...(init?.body ? { "Content-Type": "application/json" } : {}),
			...(token ? { Authorization: `Bearer ${token}` } : {}),
			...init?.headers,
		},
	});

	if (!response.ok) {
		const detail = await response.text();
		throw new Error(detail || `Request failed (${response.status})`);
	}

	if (response.status === 204) {
		return undefined as T;
	}

	const contentType = response.headers.get("content-type") ?? "";
	if (contentType.includes("application/json")) {
		return response.json() as Promise<T>;
	}

	return (await response.text()) as T;
}

export function apiRequest<T>(
	path: string,
	init?: RequestInit,
	token?: string,
): Promise<T> {
	return request<T>("/api", path, init, token);
}

export function paymentRequest<T>(
	path: string,
	init?: RequestInit,
	token?: string,
): Promise<T> {
	return request<T>("/payment-api", path, init, token);
}
