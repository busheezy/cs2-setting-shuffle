import type { Shuffle } from '$lib/shuffles/sensitivity';

type Range = Pick<Shuffle['roll'], 'min' | 'max' | 'dpi'>;

type Snapshot = { range: Range; shuffle: Shuffle | null; executeKey: string };

export async function requestShuffle() {
	const response = await fetch('/api/shuffle', {
		method: 'POST',
		headers: { 'x-setting-shuffle': 'local' }
	});
	if (!response.ok) {
		const body = (await response.json()) as { message?: string };
		throw new Error(body.message ?? 'Could not start the shuffle.');
	}
	return (await response.json()) as Shuffle;
}

export function watchShuffle(
	update: (snapshot: Snapshot) => void,
	onError: (message: string) => void
) {
	const controller = new AbortController();
	let timer: ReturnType<typeof setTimeout>;

	async function poll() {
		try {
			const response = await fetch('/api/shuffle', { signal: controller.signal });
			if (!response.ok) {
				const body = (await response.json()) as { message?: string };
				throw new Error(body.message ?? 'Could not read shuffle status.');
			}
			const snapshot = (await response.json()) as Snapshot;
			if (!controller.signal.aborted) {
				update(snapshot);
			}
		} catch (error) {
			if (!controller.signal.aborted) {
				let message = 'Could not connect to the shuffle server.';
				if (error instanceof Error) {
					message = error.message;
				}
				onError(message);
			}
		} finally {
			if (!controller.signal.aborted) {
				timer = setTimeout(() => void poll(), 180);
			}
		}
	}

	void poll();
	return () => {
		controller.abort();
		clearTimeout(timer);
	};
}
