<script module lang="ts">
	import { sampleWheel, simulateWheel } from './wheel-physics';
	import { drawWheelPockets, wheelPocketCount as pocketCount } from './wheel-pockets';

	const pocketAngle = 360 / pocketCount;
</script>

<script lang="ts">
	import { dropDuration, formatSensitivity, spinDuration, type Shuffle } from './sensitivity';

	const {
		min,
		max,
		dpi,
		shuffle = null,
		sound = false,
		showHeading = true
	}: {
		min: number;
		max: number;
		dpi: number;
		shuffle?: Shuffle | null;
		sound?: boolean;
		showHeading?: boolean;
	} = $props();

	const pockets = Array.from({ length: pocketCount }, (_, index) => index);
	const roll = $derived(shuffle?.roll);
	const status = $derived(shuffle?.status);
	const startedAt = $derived(roll?.startedAt);
	const rollId = $derived(roll?.id);
	const landing = $derived(roll?.value);
	const layout = $derived(drawWheelPockets(min, max, rollId));
	const winner = $derived(roll?.winningPocket ?? 0);

	let rotation = $state(0);

	let stopperDeflection = $state(0);
	let audio: AudioContext | undefined;
	let tickBuffer: AudioBuffer | undefined;
	let tickBus: DynamicsCompressorNode | undefined;

	const pocket = $derived(
		(pocketCount - (Math.round(rotation / pocketAngle) % pocketCount)) % pocketCount
	);
	const displayedValue = $derived.by(() => {
		if (!roll) {
			return undefined;
		}
		if (status !== 'rolling') {
			return roll.value;
		}
		return pocketValue(pocket);
	});

	function pocketValue(index: number) {
		return layout[index] ?? min;
	}

	function pocketHue(index: number) {
		const value = Math.abs(pocketValue(index));
		const fraction = (value - min) / (max - min);
		return 120 * (1 - fraction);
	}

	async function prepareTick(signal: AbortSignal) {
		try {
			const context = new AudioContext();
			audio = context;
			if (context.state === 'suspended') {
				void context.resume().catch(() => undefined);
			}

			const response = await fetch('/audio/roulette-tick.wav', { signal });
			if (!response.ok) {
				return;
			}

			const buffer = await context.decodeAudioData(await response.arrayBuffer());
			signal.throwIfAborted();

			const bus = context.createDynamicsCompressor();
			bus.threshold.value = -12;
			bus.knee.value = 10;
			bus.ratio.value = 5;
			bus.attack.value = 0.002;
			bus.release.value = 0.065;
			bus.connect(context.destination);
			tickBuffer = buffer;
			tickBus = bus;
		} catch {
			return;
		}
	}

	function scheduleTicks(simulation: ReturnType<typeof simulateWheel>, start: number) {
		const context = audio;
		const buffer = tickBuffer;
		const bus = tickBus;
		if (context?.state !== 'running' || !buffer || !bus) {
			return false;
		}

		const now = Date.now();
		const audioNow = context.currentTime;
		const frameDuration = spinDuration / (simulation.frames.length - 1);
		let previousReleases = 0;

		for (const [index, frame] of simulation.frames.entries()) {
			const releases = frame.releases - previousReleases;
			previousReleases = frame.releases;
			const delay = start + index * frameDuration - now;
			if (releases === 0 || delay < 0) {
				continue;
			}

			const speed = (frame.speed * simulation.duration * 1000) / spinDuration;
			const impact = Math.min(speed / 540, 1);
			const playAt = audioNow + delay / 1000;
			for (let hit = 0; hit < releases; hit++) {
				const click = context.createBufferSource();
				const gain = context.createGain();
				click.buffer = buffer;
				gain.gain.value = 0.25 + impact * 0.16;
				click.connect(gain).connect(bus);
				click.start(playAt);
			}
		}

		return true;
	}

	$effect(() => {
		if (startedAt === undefined || rollId === undefined) {
			return;
		}
		const launchSeed = Number.parseInt(rollId.slice(-8), 16);
		const launchVelocity = 0.165 + 0.06 * (launchSeed / 4294967296);
		const simulation = simulateWheel(pocketAngle, launchVelocity);
		const start = startedAt + dropDuration;
		const restPocket = Math.round(simulation.rest.angle / pocketAngle) % pocketCount;
		const offset = ((2 * pocketCount - winner - restPocket) % pocketCount) * pocketAngle;
		const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

		let ticksScheduled = false;

		function animate() {
			const now = Date.now();
			const time = Math.min(1, Math.max(0, (now - start) / spinDuration));
			let sample = simulation.rest;
			if (!reduceMotion) {
				sample = sampleWheel(simulation, time);
			}
			rotation = offset + sample.angle;
			stopperDeflection = sample.deflection;

			if (time === 1) {
				return;
			}

			if (sound && !reduceMotion && !ticksScheduled) {
				ticksScheduled = scheduleTicks(simulation, start);
			}
			frame = requestAnimationFrame(animate);
		}

		let frame = requestAnimationFrame(animate);
		return () => {
			cancelAnimationFrame(frame);
		};
	});

	$effect(() => {
		if (!sound) {
			return;
		}
		const controller = new AbortController();
		void prepareTick(controller.signal);

		return () => {
			controller.abort();
			if (audio) {
				void audio.close().catch(() => undefined);
			}
			audio = undefined;
			tickBuffer = undefined;
			tickBus = undefined;
		};
	});
</script>

<section class="roulette" aria-label="Mouse sensitivity roulette">
	{#if showHeading}
		<h2>Mouse Sensitivity Shuffle</h2>
	{/if}

	<div class="wheel-stage" aria-hidden="true">
		<div class="stopper">
			<span class="flapper" style:--deflection={String(stopperDeflection) + 'deg'}></span>
		</div>
		<div class="rim">
			<div class="rotor" style:--rotation={String(rotation) + 'deg'}>
				{#each pockets as index (index)}
					<span
						class="wedge"
						class:inverted={pocketValue(index) < 0}
						style:--pocket-hue={pocketHue(index)}
						style:--angle={String(index * pocketAngle) + 'deg'}
					></span>
				{/each}
				{#each pockets as index (index)}
					<span class="pocket" style:--angle={String(index * pocketAngle) + 'deg'}>
						{formatSensitivity(Math.abs(pocketValue(index)))}
					</span>
				{/each}
				{#each pockets as index (index)}
					<span class="peg" style:--angle={String((index + 0.5) * pocketAngle) + 'deg'}></span>
				{/each}
			</div>
			<div class="hub">
				{#if displayedValue === undefined}
					<strong>--.--</strong>
				{:else}
					<strong>{formatSensitivity(Math.abs(displayedValue))}</strong>
				{/if}
				<span class="dpi">{dpi} DPI</span>
				<span class="dpi">
					{#if displayedValue === undefined}
						— eDPI
					{:else}
						{Number((Math.abs(displayedValue) * dpi).toFixed(2))} eDPI
					{/if}
				</span>
				{#if status === 'ready' && landing !== undefined && landing < 0}
					<span class="dpi inverted-label">Inverted Y</span>
				{/if}
			</div>
		</div>
	</div>

	{#if status === 'ready' && landing !== undefined}
		<span class="result" role="status">
			Sensitivity {formatSensitivity(Math.abs(landing))}
			{#if landing < 0}
				(vertical aim inverted)
			{/if}
		</span>
	{:else if status === 'failed'}
		<span class="result" role="status">Could not save the sensitivity config.</span>
	{/if}
</section>

<style>
	.roulette {
		width: 100%;
		color: #edf3fa;
		font-family: 'Segoe UI', sans-serif;
	}

	h2 {
		margin: 0;
		color: #fff;
		font-size: clamp(19px, 4vw, 28px);
		font-weight: 800;
		letter-spacing: -0.045em;
		text-align: center;
		-webkit-text-stroke: 4px #0c1119;
		paint-order: stroke fill;
	}

	.result {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.wheel-stage {
		position: relative;
		container-type: inline-size;
		max-width: 340px;
		margin: 34px auto 12px;
	}
	h2 + .wheel-stage {
		margin-top: 54px;
	}

	.rim {
		position: relative;
		display: grid;
		place-items: center;
		width: 100%;
		aspect-ratio: 1;
		border: 5px solid #111721;

		border-radius: 50%;
		background: #293442;
		box-shadow: 0 8px 18px #0008;
	}
	.rotor {
		position: absolute;
		inset: 0;
		overflow: hidden;
		border-radius: 50%;
		transform: rotate(var(--rotation));
	}
	.pocket {
		position: absolute;
		inset: 50% auto auto 50%;
		color: #fff;
		font:
			800 clamp(9px, 4cqw, 14px)/1 Consolas,
			monospace;
		transform: translate(-50%, -50%) rotate(var(--angle)) translateY(-36cqw) rotate(90deg);
	}
	.wedge {
		position: absolute;
		inset: 0;
		clip-path: polygon(50% 50%, 43.35% 0, 56.65% 0);
		background: hsl(var(--pocket-hue) 64% 31%);
		transform: rotate(var(--angle));
	}

	.wedge.inverted {
		background: repeating-linear-gradient(135deg, #66218a 0 5px, #963dbb 5px 10px);
	}

	.peg {
		position: absolute;
		inset: 50% auto auto 50%;
		width: clamp(6px, 3cqw, 11px);
		aspect-ratio: 1;
		border: 2px solid #101722;
		border-radius: 50%;
		background: #dce5f1;
		transform: translate(-50%, -50%) rotate(var(--angle)) translateY(-46.7cqw);
	}
	.stopper {
		position: absolute;
		z-index: 1;
		top: -13.5%;
		left: 50%;
		width: 16%;
		height: 23%;
		transform: translateX(-50%);
	}
	.flapper {
		position: absolute;
		inset: 12% 34% 31%;
		clip-path: polygon(12% 0, 88% 0, 100% 10%, 77% 76%, 50% 100%, 23% 76%, 0 10%);
		background: #0c1119;
		transform: rotate(var(--deflection));
		transform-origin: 50% 8%;
	}
	.flapper::before {
		position: absolute;
		inset: 3px;
		clip-path: inherit;
		background: #bfe3ff;
		content: '';
	}
	.hub {
		position: relative;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: 4px;
		width: 54%;
		aspect-ratio: 1;
		border: 4px solid #8295ae;
		border-radius: 50%;
		background: #171f2d;
	}
	.hub strong {
		font:
			800 clamp(24px, 16cqw, 54px)/1 Consolas,
			monospace;
		letter-spacing: -0.08em;
	}
	.dpi {
		color: #edf3fa;
		font:
			700 clamp(10px, 4cqw, 14px)/1 'Segoe UI',
			sans-serif;
	}

	.inverted-label {
		color: #e8b6ff;
	}
</style>
