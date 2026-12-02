import { z } from 'zod';
import { getExecuteKey } from './hotkeys';
import { pressPicoKey } from './pico';
import { startShuffle } from './shuffle';

export const gameStateSchema = z.object({
	auth: z.object({ token: z.string() }),
	provider: z.object({ timestamp: z.number(), steamid: z.string() }),
	map: z
		.object({ name: z.string(), phase: z.string(), round: z.number().int().nonnegative() })
		.optional(),
	round: z.object({ phase: z.string() }).optional(),
	player: z.object({ steamid: z.string(), activity: z.string() }).optional()
});

type GameState = z.infer<typeof gameStateSchema>;
let latest: GameState | undefined;
let receivedAt = 0;
let lastTimestamp = 0;
const startedRounds = new Set<number>();

function isPlaying(state: GameState) {
	return (
		state.map?.phase === 'live' &&
		state.player?.activity === 'playing' &&
		state.player.steamid === state.provider.steamid
	);
}

function canExecute(state: GameState) {
	if (!latest || Date.now() - receivedAt > 5000) {
		return false;
	}
	return (
		isPlaying(latest) &&
		roundIdentity(latest) === roundIdentity(state) &&
		(latest.round?.phase === 'freezetime' || latest.round?.phase === 'live')
	);
}

function roundIdentity(state: GameState) {
	return JSON.stringify([state.provider.steamid, state.map?.name, state.map?.round]);
}

function updateSnapshot(state: GameState) {
	if (state.map?.name !== latest?.map?.name || state.map?.phase !== 'live') {
		startedRounds.clear();
	}
	latest = state;
	receivedAt = Date.now();
}

export function receiveGameState(state: GameState) {
	if (state.provider.timestamp < lastTimestamp) {
		return;
	}
	lastTimestamp = state.provider.timestamp;
	updateSnapshot(state);
	if (!isPlaying(state) || state.round?.phase !== 'freezetime' || !state.map) {
		return;
	}
	const round = state.map.round;
	if (startedRounds.has(round)) {
		return;
	}
	const key = getExecuteKey();
	const shuffle = startShuffle(() => pressPicoKey(key, () => canExecute(state)));
	if (shuffle) {
		startedRounds.add(round);
	}
}
