import { describe, expect, it } from 'vitest';
import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { getLookQuaternion } from '@packages-diagram-loads/canvas/cameraMath';
import { ALIGNED_FRAMES, DEFAULT_FRAME, getCornerFrame, getFrame } from '@packages-diagram-loads/features/services/camera-controls/viewFrames';
import type { ViewFrame } from '@packages-diagram-loads/features/services/camera-controls/viewFrames.types';

type Case = { name: string; frame: ViewFrame; right?: Vector3; up?: Vector3 };

const V = (x: number, y: number, z: number) => new Vector3(x, y, z);

// the "Screen right" and "Screen up" columns of the plan table
const CASES: Case[] = [
	// the top view has the front (+Z) at the bottom of the screen, the bottom view at the top
	{ name: 'top', frame: ALIGNED_FRAMES.top[0], right: V(1, 0, 0), up: V(0, 0, -1) },
	{ name: 'bottom', frame: ALIGNED_FRAMES.top[1], right: V(1, 0, 0), up: V(0, 0, 1) },
	{ name: 'front', frame: ALIGNED_FRAMES.front[0], right: V(1, 0, 0), up: V(0, 1, 0) },
	{ name: 'back', frame: ALIGNED_FRAMES.front[1], right: V(-1, 0, 0), up: V(0, 1, 0) },
	{ name: 'right', frame: ALIGNED_FRAMES.right[0], right: V(0, 0, -1), up: V(0, 1, 0) },
	{ name: 'left', frame: ALIGNED_FRAMES.right[1], right: V(0, 0, 1), up: V(0, 1, 0) },
	{ name: 'default', frame: DEFAULT_FRAME },
	{ name: 'corner', frame: getCornerFrame(V(1, 1, 1)) },
];

const CLOSE = 1e-3; // the pole tilt is 1e-4 rad

describe('view frames', () => {
	for (const { name, frame, right, up } of CASES) {
		describe(name, () => {
			const q = getLookQuaternion(frame.direction, frame.screenUp, new Quaternion());
			const screenRight = V(1, 0, 0).applyQuaternion(q);
			const screenUp = V(0, 1, 0).applyQuaternion(q);

			it('looks at the origin from its direction', () => {
				const forward = V(0, 0, -1).applyQuaternion(q);
				expect(forward.distanceTo(frame.direction.clone().negate())).toBeLessThan(CLOSE);
			});

			if (!right) {
				it('keeps Y up on screen: right is level and up leans to +Y', () => {
					expect(Math.abs(screenRight.y)).toBeLessThan(CLOSE);
					expect(screenUp.y).toBeGreaterThan(0);
				});
			}

			if (right && up) {
				it('has the screen right and up of the table', () => {
					expect(screenRight.distanceTo(right)).toBeLessThan(CLOSE);
					expect(screenUp.distanceTo(up)).toBeLessThan(CLOSE);
				});

				it('keeps that roll through real OrbitControls updates with up = Y (the pole tilt for top and bottom)', () => {
					const camera = new PerspectiveCamera();
					camera.position.copy(frame.direction).multiplyScalar(7);
					camera.quaternion.copy(q);
					// no DOM element: the controls only do the spherical round trip
					const controls = new OrbitControls(camera, null);
					controls.enableDamping = true;
					for (let i = 0; i < 100; i++) {
						controls.update();
					}
					const r = V(1, 0, 0).applyQuaternion(camera.quaternion);
					const u = V(0, 1, 0).applyQuaternion(camera.quaternion);
					expect(r.distanceTo(right)).toBeLessThan(CLOSE);
					expect(u.distanceTo(up)).toBeLessThan(CLOSE);
					expect(camera.position.length()).toBeCloseTo(7, 6);
				});
			}
		});
	}

	it('getFrame picks the frame of a stored view', () => {
		expect(getFrame({ side: 'right', reversed: true })).toBe(ALIGNED_FRAMES.right[1]);
		expect(getFrame({ side: 'top', reversed: false })).toBe(ALIGNED_FRAMES.top[0]);
		expect(getFrame({ side: 'mixed', reversed: false })).toBe(DEFAULT_FRAME);
	});

	it('normalizes a corner direction', () => {
		expect(getCornerFrame(V(1, -1, 1)).direction.length()).toBeCloseTo(1, 12);
	});
});
