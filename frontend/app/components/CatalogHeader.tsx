import {
	Download,
	LoaderCircle,
	LogIn,
	LogOut,
	Plus,
	ShoppingCart,
	ShieldCheck,
} from "lucide-react";
import type { Dispatch, SetStateAction } from "react";

type Props = {
	isAdmin: boolean;
	isAuthenticated: boolean;
	authChecking: boolean;
	logoutAdmin: () => void;
	importProducts: () => void | Promise<void>;
	isImporting: boolean;
	setIsCreateOpen: Dispatch<SetStateAction<boolean>>;
	setIsLoginOpen: Dispatch<SetStateAction<boolean>>;
	setIsCartOpen: Dispatch<SetStateAction<boolean>>;
	cartCount: number;
};

export function CatalogHeader({
	isAdmin,
	isAuthenticated,
	authChecking,
	logoutAdmin,
	importProducts,
	isImporting,
	setIsCreateOpen,
	setIsLoginOpen,
	setIsCartOpen,
	cartCount,
}: Props) {
	return (

		<header className="flex items-center justify-between border-b border-[var(--line)] bg-white px-5 py-4 sm:px-8">
			<div>
				<p className="text-xs text-[#929b95]">
					Workspace / Catalog
				</p>
				<h1 className="mt-1 text-[15px] font-semibold tracking-[-0.02em]">
					Overview
				</h1>
			</div>
			<div className="flex items-center gap-3">
				<span className="hidden items-center gap-2 rounded-full bg-[#f2f5f1] px-3 py-1.5 text-[11px] font-medium text-[#627168] sm:flex">
					<span className="h-1.5 w-1.5 rounded-full bg-[#58a66f]" />
					API connected
				</span>
				<button
					aria-label={`Open cart, ${cartCount} items`}
					onClick={() => setIsCartOpen(true)}
					className="relative flex items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-xs font-semibold text-[#56635b] hover:bg-[#fafbf8]"
				>
					<ShoppingCart size={15} /> Cart
					{cartCount > 0 && (
						<span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--green)] px-1 text-[10px] text-white">
							{cartCount}
						</span>
					)}
				</button>
				{isAuthenticated ? (
					<>
						{isAdmin && (
							<span className="hidden items-center gap-1.5 rounded-full bg-[#edf4ee] px-3 py-1.5 text-[11px] font-semibold text-[var(--green)] sm:flex">
								<ShieldCheck size={13} /> Admin
							</span>
						)}
						<button
							onClick={logoutAdmin}
							className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-xs font-semibold text-[#56635b] hover:bg-[#fafbf8]"
						>
							<LogOut size={14} /> Sign out
						</button>
						{isAdmin && (
							<>
								<button
									disabled={isImporting}
									onClick={() => void importProducts()}
									className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 py-2.5 text-xs font-semibold text-[#56635b] hover:bg-[#fafbf8] disabled:opacity-60"
								>
									{isImporting ? (
										<LoaderCircle
											className="animate-spin"
											size={14}
										/>
									) : (
										<Download size={14} />
									)}
									Import data
								</button>
								<button
									onClick={() => setIsCreateOpen(true)}
									className="flex items-center gap-2 rounded-xl bg-[var(--green)] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[var(--green-dark)]"
								>
									<Plus size={15} />
									Add product
								</button>
							</>
						)}
					</>
				) : (
					<button
						disabled={authChecking}
						onClick={() => setIsLoginOpen(true)}
						className="flex items-center gap-2 rounded-xl bg-[var(--green)] px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-[var(--green-dark)] disabled:opacity-60"
					>
						{authChecking ? (
							<LoaderCircle
								className="animate-spin"
								size={14}
							/>
						) : (
							<LogIn size={14} />
						)}
						Sign in / Create account
					</button>
				)}
			</div>
		</header>
	);
}
