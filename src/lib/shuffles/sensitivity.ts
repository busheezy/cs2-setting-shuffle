export const dropDuration = 650;
export const spinDuration = 8500;
export const rollDuration = dropDuration + spinDuration;
export const resultDuration = 2500;

export type SensitivityRoll = {
	kind: 'sensitivity';
	id: string;
	min: number;
	max: number;
	dpi: number;
	value: number;
	winningPocket: number;
	startedAt: number;
};

export type Shuffle = {
	roll: SensitivityRoll;
	status: 'rolling' | 'ready' | 'failed';
	completedAt?: number;
	confirmedAt?: number;
	sentAt?: number | undefined;
	executionError?: string | undefined;
};

export function formatSensitivity(value: number) {
	return value.toFixed(2);
}
