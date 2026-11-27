import Matter from 'matter-js';

const { Bodies, Body, Composite, Constraint, Engine, Events, Vector } = Matter;
const stepMilliseconds = 1000 / 240;
const degreesPerRadian = 180 / Math.PI;
const framesPerSecond = 60;

type WheelFrame = {
	angle: number;
	speed: number;
	deflection: number;
	releases: number;
};

function createRotor(pocketAngle: number, launchVelocity: number) {
	const count = Math.round(360 / pocketAngle);
	const pegs = Array.from({ length: count }, (_, index) => {
		const angle = ((index + 0.5) * pocketAngle) / degreesPerRadian;
		return Bodies.circle(93.4 * Math.sin(angle), -93.4 * Math.cos(angle), 3);
	});

	const hub = Bodies.circle(0, 0, 30, { density: 0.18 });
	const wheel = Body.create({
		parts: [hub, ...pegs],
		friction: 0.28,
		frictionStatic: 0.35,
		frictionAir: 0.0034
	});
	Body.setPosition(wheel, Vector.create(0, 0));
	Body.setAngularVelocity(wheel, launchVelocity);
	return wheel;
}

function pin(body: Matter.Body, x: number, y: number, offsetY = 0) {
	return Constraint.create({
		bodyB: body,
		pointA: Vector.create(x, y),
		pointB: Vector.create(0, offsetY),
		length: 0,
		stiffness: 0.98
	});
}

export function simulateWheel(pocketAngle: number, launchVelocity: number) {
	const engine = Engine.create({ gravity: { scale: 0 }, constraintIterations: 8 });
	const wheel = createRotor(pocketAngle, launchVelocity);
	const flapperPivot = -119.4;
	const halfFlapperLength = 12.25;
	const flapper = Bodies.rectangle(
		0,
		flapperPivot + halfFlapperLength,
		5.6,
		2 * halfFlapperLength,
		{
			density: 0.005,
			friction: 0.44,
			restitution: 0.08,
			frictionAir: 0.46
		}
	);
	Composite.add(engine.world, [
		wheel,
		flapper,
		pin(wheel, 0, 0),
		pin(flapper, 0, flapperPivot, -halfFlapperLength)
	]);

	let releases = 0;
	let lastReleasedPocket = 0;
	Events.on(engine, 'collisionEnd', ({ pairs }) => {
		for (const pair of pairs) {
			let peg = pair.bodyA;
			if (peg === flapper) {
				peg = pair.bodyB;
			}
			if (peg.position.x <= wheel.position.x) {
				continue;
			}

			const pocket = Math.floor((wheel.angle * degreesPerRadian) / pocketAngle + 0.5);
			if (pocket <= lastReleasedPocket) {
				continue;
			}

			lastReleasedPocket = pocket;
			releases++;
		}
	});

	const frames: WheelFrame[] = [];
	function recordFrame() {
		frames.push({
			angle: wheel.angle * degreesPerRadian,
			speed: Math.abs(Body.getAngularVelocity(wheel)) * framesPerSecond * degreesPerRadian,
			deflection: flapper.angle * degreesPerRadian,
			releases
		});
	}

	function advance() {
		flapper.torque = -flapper.inertia * flapper.angle * 0.004;
		Engine.update(engine, stepMilliseconds);
	}

	let quietFrames = 0;
	for (let step = 0; step < 240 * 15; step++) {
		recordFrame();
		const velocity = Body.getAngularVelocity(wheel);
		const bearingTorque = Math.min(0.00000045, Math.abs(velocity) * 0.00015);
		wheel.torque = -wheel.inertia * Math.sign(velocity) * bearingTorque;
		advance();

		const wheelAtRest = Math.abs(Body.getAngularVelocity(wheel)) < 0.0002;
		const stopperAtRest = Math.abs(Body.getAngularVelocity(flapper)) < 0.0002;
		if (!wheelAtRest || !stopperAtRest) {
			quietFrames = 0;
			continue;
		}
		quietFrames++;
		if (quietFrames >= 12) {
			break;
		}
	}

	const rest = {
		angle: wheel.angle * degreesPerRadian,
		speed: 0,
		deflection: flapper.angle * degreesPerRadian,
		releases
	};
	frames.push(rest);
	return { frames, rest, duration: ((frames.length - 1) * stepMilliseconds) / 1000 };
}

export function sampleWheel(simulation: ReturnType<typeof simulateWheel>, progress: number) {
	const frameIndex = progress * (simulation.frames.length - 1);
	const index = Math.floor(frameIndex);
	const fraction = frameIndex - index;
	const from = simulation.frames[index] ?? simulation.rest;
	const to = simulation.frames[index + 1] ?? simulation.rest;
	return {
		angle: from.angle + (to.angle - from.angle) * fraction,
		speed: from.speed + (to.speed - from.speed) * fraction,
		deflection: from.deflection + (to.deflection - from.deflection) * fraction,
		releases: from.releases
	};
}
