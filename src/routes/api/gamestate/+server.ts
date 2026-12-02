import { timingSafeEqual } from 'node:crypto';
import { env } from '$env/dynamic/private';
import { error, json } from '@sveltejs/kit';
import { gameStateSchema, receiveGameState } from '$lib/server/game-state';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ request }) => {
	const settings: Record<string, string | undefined> = env;
	const token = settings.GSI_TOKEN?.trim();
	if (!token) {
		error(503, 'Set GSI_TOKEN to enable automatic round shuffles.');
	}
	const body: unknown = await request.json().catch(() => null);
	const result = gameStateSchema.safeParse(body);
	if (!result.success) {
		error(400, 'Invalid game state payload.');
	}
	const supplied = Buffer.from(result.data.auth.token);
	const expected = Buffer.from(token);
	if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
		error(403, 'Invalid game state token.');
	}
	receiveGameState(result.data);
	return json({ status: 'ok' });
};
