import { describe, expect, it, vi } from 'vitest';
import { MOUSE, MathUtils, TOUCH, Vector3 } from 'three';
import { Grid3D } from '@packages-diagram-loads/canvas/primitives/Grid3D';
import { getCssPxPerUnitAt, getCssPxPerUnitForGridStep } from '@packages-diagram-loads/canvas/viewportMath';
import { getGridSpacing } from '@packages-diagram-loads/canvas/services/CanvasTransformService';
import { CameraControlsService, pickFacingPlane } from '@packages-diagram-loads/features/services/camera-controls/CameraControlsService';
import { ALIGNED_FRAMES, DEFAULT_FRAME, DEFAULT_SCALE_BAR_STEP } from '@packages-diagram-loads/features/services/camera-controls/viewFrames';
import { VIEWPORT, makeRig } from '../canvas/viewTestRig';

const CLOSE = 1e-3;
// a turn is VIEW_TRANSITION_MS (300) long: 40 frames of 16 ms land it
const LAND = 40;

const setup = (options: { position?: Vector3; target?: Vector3 } = {}) => {
	const rig = makeRig(options);
	const grid = new Grid3D();
	const onViewChange = vi.fn();
	const service = new CameraControlsService({ orbit: rig.orbit, grid, onViewChange });
	service.restore({ side: 'mixed', reversed: false });
	return { ...rig, grid, onViewChange, service };
};

describe('pickFacingPlane', () => {
	it('picks the plane the direction looks at most face-on', () => {
		expect(pickFacingPlane(new Vector3(0, 0.9, 0.1), ['xz', 'xy'])).toBe('xz');
		expect(pickFacingPlane(new Vector3(0, 0.1, -0.9), ['xz', 'xy'])).toBe('xy');
		expect(pickFacingPlane(new Vector3(0.8, 0.1, 0.1), ['xz', 'yz'])).toBe('yz');
	});
});

describe('CameraControlsService', () => {
	it('selecting a face from mixed enters the side mode, turns in perspective and lands orthographic on the plane', () => {
		const t = setup();
		t.service.selectFace('right', false);
		const { controls } = t.orbit;
		expect(controls.enableRotate).toBe(false);
		expect(controls.mouseButtons).toEqual({ LEFT: null, MIDDLE: null, RIGHT: MOUSE.PAN });
		expect(controls.touches).toEqual({ ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN });
		expect(controls.zoomToCursor).toBe(true);
		expect(controls.screenSpacePanning).toBe(true);
		// the side views pan with the controls, exact in orthographic
		expect(t.orbit.planePan.axis).toBeNull();
		expect(t.onViewChange).toHaveBeenCalledWith({ side: 'right', reversed: false });

		t.frames(5);
		expect(t.orbit.projection).toBe('perspective');
		t.frames(LAND);
		expect(t.orbit.projection).toBe('orthographic');
		expect(t.grid.plane).toBe('yz');
		expect(t.orbit.targetPlane).toBe('x');
		expect(controls.target.x).toBe(0);
		expect(t.viewDirection().distanceTo(ALIGNED_FRAMES.right[0].direction)).toBeLessThan(CLOSE);
	});

	it('keeps the scale the perspective view showed on the plane in the middle of the screen', () => {
		// the target 2 m above the floor: the top view measures on the floor, 2 m further from the camera
		const target = new Vector3(1, 2, 3);
		const t = setup({ position: new Vector3(1, 12, 3.001), target });
		const distance = t.orbit.camera.position.distanceTo(target);
		t.service.selectFace('top', false);
		t.frames(LAND);
		const fov = t.cameras.perspective.fov;
		// the floor seen straight down from distance + 2 (the pole tilt of the top view is 1e-4 rad)
		const expected = VIEWPORT.height / (2 * (distance + 2) * Math.tan(MathUtils.degToRad(fov) / 2));
		expect(t.orbit.scale / expected).toBeCloseTo(1, 6);
		expect(t.orbit.controls.target.y).toBe(0);
		expect(t.orbit.controls.target.x).toBeCloseTo(1, 3);
		expect(t.orbit.controls.target.z).toBeCloseTo(3, 3);
	});

	it('from one side to another: stays orthographic, keeps the zoom, and moves the target onto the new plane', () => {
		const t = setup();
		t.service.selectFace('top', false);
		t.frames(LAND);
		t.orbit.zoomTo(55);
		t.orbit.controls.target.set(4, 0, -6);
		t.service.selectFace('front', false);
		t.frames(LAND);
		expect(t.orbit.projection).toBe('orthographic');
		expect(t.orbit.scale).toBeCloseTo(55, 9);
		expect(t.grid.plane).toBe('xy');
		expect(t.orbit.controls.target.z).toBe(0);
		expect(t.orbit.controls.target.x).toBeCloseTo(4, 9);
	});

	it('switches the grid plane mid-turn, where the camera sees both planes equally slanted', () => {
		const t = setup();
		t.service.selectFace('top', false);
		t.frames(LAND);
		t.service.selectFace('front', false);
		t.frames(3);
		expect(t.grid.plane).toBe('xz');
		t.frames(15);
		expect(t.grid.plane).toBe('xy');
	});

	it('leaving a side view for free orbit goes back to perspective at the same scale, on the floor grid', () => {
		const t = setup();
		t.service.selectFace('front', false);
		t.frames(LAND);
		t.orbit.zoomTo(42);
		expect(t.service.exitToFree()).toBe(true);
		// switched at departure, while still looking straight at the plane
		expect(t.orbit.projection).toBe('perspective');
		expect(getCssPxPerUnitAt(t.orbit.camera, t.orbit.controls.target, VIEWPORT.height)).toBeCloseTo(42, 9);
		expect(t.orbit.targetPlane).toBeNull();
		t.frames(LAND);
		expect(t.grid.plane).toBe('xz');
		expect(t.viewDirection().distanceTo(DEFAULT_FRAME.direction)).toBeLessThan(CLOSE);
		expect(t.orbit.controls.enableRotate).toBe(true);
		expect(t.orbit.controls.zoomToCursor).toBe(false);
	});

	it('clicking the face of the side showing flips to the opposite side and back', () => {
		const t = setup();
		t.service.selectFace('right', false);
		t.frames(LAND);
		t.service.selectFace('right', false);
		expect(t.onViewChange).toHaveBeenLastCalledWith({ side: 'right', reversed: true });
		t.frames(LAND);
		expect(t.viewDirection().distanceTo(ALIGNED_FRAMES.right[1].direction)).toBeLessThan(CLOSE);
		t.service.selectFace('right', false);
		expect(t.onViewChange).toHaveBeenLastCalledWith({ side: 'right', reversed: false });
	});

	it('goes straight to Left from another side', () => {
		const t = setup();
		t.service.selectFace('front', false);
		t.service.selectFace('right', true);
		expect(t.onViewChange).toHaveBeenLastCalledWith({ side: 'right', reversed: true });
		t.frames(LAND);
		expect(t.viewDirection().distanceTo(ALIGNED_FRAMES.right[1].direction)).toBeLessThan(CLOSE);
	});

	it('a corner from a side enters free orbit on the XZ floor grid, looking from the normalized corner', () => {
		const t = setup();
		t.service.selectFace('top', false);
		t.frames(LAND);
		t.service.selectCorner(new Vector3(1, -1, 1));
		// the right button drags the floor (PlanePanService), not the controls
		expect(t.orbit.controls.mouseButtons).toEqual({ LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: null });
		expect(t.orbit.controls.screenSpacePanning).toBe(false);
		expect(t.orbit.planePan.axis).toBe('y');
		expect(t.orbit.controls.touches).toEqual({ ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN });
		t.frames(LAND);
		expect(t.grid.plane).toBe('xz');
		expect(t.orbit.projection).toBe('perspective');
		expect(t.viewDirection().distanceTo(new Vector3(1, -1, 1).normalize())).toBeLessThan(CLOSE);
		expect(t.onViewChange).toHaveBeenLastCalledWith({ side: 'mixed', reversed: false });
	});

	it('Esc during a turn between two side views leaves for perspective with no target plane left behind', () => {
		const t = setup();
		t.service.selectFace('top', false);
		t.frames(LAND);
		t.service.selectFace('front', false);
		t.frames(5);
		t.service.exitToFree();
		expect(t.orbit.projection).toBe('perspective');
		expect(t.orbit.targetPlane).toBeNull();
		t.frames(LAND);
		expect(t.orbit.targetPlane).toBeNull();
		expect(t.grid.plane).toBe('xz');
		expect(t.viewDirection().distanceTo(DEFAULT_FRAME.direction)).toBeLessThan(CLOSE);
	});

	it('a side view restored before the canvas has a size opens at the reset zoom on the first resize', () => {
		const reset = getCssPxPerUnitForGridStep(DEFAULT_SCALE_BAR_STEP);
		const rig = makeRig({ sized: false, getResetScale: () => reset });
		const grid = new Grid3D();
		const service = new CameraControlsService({ orbit: rig.orbit, grid, onViewChange: vi.fn() });
		service.restore({ side: 'top', reversed: false });
		expect(rig.orbit.projection).toBe('orthographic');
		// the first resize, then the viewer's opening reset zoom
		rig.cameras.setViewport(VIEWPORT.width, VIEWPORT.height);
		rig.orbit.resetZoom();
		rig.frames(1);
		expect(rig.orbit.scale).toBeCloseTo(reset, 9);
		expect(getGridSpacing(rig.orbit.scale).step).toBe(DEFAULT_SCALE_BAR_STEP);
		expect(rig.orbit.controls.target.y).toBe(0);
	});

	it('exitToFree does nothing when already free', () => {
		const t = setup();
		expect(t.service.exitToFree()).toBe(false);
		expect(t.onViewChange).not.toHaveBeenCalled();
	});

	it('restore puts a side in at once, orthographic, without reporting it', () => {
		const t = setup();
		t.service.restore({ side: 'front', reversed: true });
		expect(t.orbit.projection).toBe('orthographic');
		expect(t.grid.plane).toBe('xy');
		expect(t.viewDirection().distanceTo(ALIGNED_FRAMES.front[1].direction)).toBeLessThan(CLOSE);
		expect(t.onViewChange).not.toHaveBeenCalled();

		const mixed = setup();
		const direction = mixed.viewDirection();
		mixed.service.restore({ side: 'mixed', reversed: false });
		expect(mixed.orbit.projection).toBe('perspective');
		expect(mixed.viewDirection().distanceTo(direction)).toBeLessThan(1e-9);
		expect(mixed.onViewChange).not.toHaveBeenCalled();
	});
});
