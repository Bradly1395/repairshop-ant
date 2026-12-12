/** Transient UI state: toasts and a promise-based confirm dialog. */

export interface Toast {
	id: number;
	kind: 'success' | 'error' | 'info';
	text: string;
}

export interface ConfirmRequest {
	title: string;
	message: string;
	confirmLabel?: string;
	danger?: boolean;
	resolve: (ok: boolean) => void;
}

class UiState {
	toasts = $state<Toast[]>([]);
	confirmRequest = $state<ConfirmRequest | null>(null);
	private seq = 0;

	toast(text: string, kind: Toast['kind'] = 'success', ms = 3200): void {
		const id = ++this.seq;
		this.toasts.push({ id, kind, text });
		setTimeout(() => this.dismiss(id), ms);
	}
	error(text: string): void {
		this.toast(text, 'error', 6000);
	}
	dismiss(id: number): void {
		this.toasts = this.toasts.filter((t) => t.id !== id);
	}

	confirm(opts: Omit<ConfirmRequest, 'resolve'>): Promise<boolean> {
		return new Promise((resolve) => {
			this.confirmRequest = {
				...opts,
				resolve: (ok) => {
					this.confirmRequest = null;
					resolve(ok);
				}
			};
		});
	}
}

export const ui = new UiState();
