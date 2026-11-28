export const wheelPocketCount = 24;

export function drawWheelPockets(min: number, max: number, id?: string) {
	const lower = Math.round(min * 100);
	const upper = Math.round(max * 100);
	const remaining = Array.from({ length: wheelPocketCount }, (_, index) => {
		const fraction = index / (wheelPocketCount - 1);
		return (lower + Math.round((upper - lower) * fraction)) / 100;
	});

	let seed = 847292;
	if (id !== undefined) {
		seed = Number.parseInt(id.slice(0, 8), 16);
	}
	const pockets = Array.from({ length: wheelPocketCount }, () => {
		seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
		const index = Math.floor((seed / 4294967296) * remaining.length);
		const [value] = remaining.splice(index, 1);
		return value ?? min;
	});

	const invertedSeed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
	const invertedPocket = Math.floor((invertedSeed / 4294967296) * wheelPocketCount);
	return pockets.map((value, index) => {
		if (index === invertedPocket) {
			return -value;
		}
		return value;
	});
}
