import { Vector3, type Vector3Like } from 'three';
import type { AlignedViewSide, ViewState } from '@packages-diagram-loads/store/createSessionState.types';
import type { ViewFrame } from './viewFrames.types';

/**
 * the direction (from the orbit target to the camera) the 3D view opens with, and goes back to when it leaves a side
 * view. The world is three.js's own: right-handed and Y-up, X right, Y up, Z toward the viewer of the Front view
 */
export const DEFAULT_VIEW_DIRECTION = [5, 5, 10] as const;

/**
 * the scale bar step (the grid step), in m, the view opens with and "reset zoom" goes back to. The camera distance that
 * shows it depends on the canvas height, so it is worked out when needed, not fixed
 */
export const DEFAULT_SCALE_BAR_STEP = 1;

/**
 * a view straight down or up looks along camera.up (Y), where lookAt and OrbitControls cannot tell the roll. A tilt this
 * small toward +Z (the front) is invisible, stays above OrbitControls' polar clamp (1e-6), and makes OrbitControls keep
 * the wanted roll: -Z up on screen from the top (the front at the bottom), +Z up from the bottom, X right in both
 */
export const POLE_TILT = 1e-4; // radians
export const VIEW_TRANSITION_MS = 300;

const s = Math.sin(POLE_TILT);
const c = Math.cos(POLE_TILT);

/** the camera pose of each aligned side, [normal, reversed]: the view cube faces Top / Bottom, Front / Back, Right / Left */
export const ALIGNED_FRAMES: Readonly<Record<AlignedViewSide, readonly [ViewFrame, ViewFrame]>> = {
	top: [
		{ direction: new Vector3(0, c, s), screenUp: new Vector3(0, 0, -1), gridPlane: 'xz' },
		{ direction: new Vector3(0, -c, s), screenUp: new Vector3(0, 0, 1), gridPlane: 'xz' },
	],
	front: [
		{ direction: new Vector3(0, 0, 1), screenUp: new Vector3(0, 1, 0), gridPlane: 'xy' },
		{ direction: new Vector3(0, 0, -1), screenUp: new Vector3(0, 1, 0), gridPlane: 'xy' },
	],
	right: [
		{ direction: new Vector3(1, 0, 0), screenUp: new Vector3(0, 1, 0), gridPlane: 'yz' },
		{ direction: new Vector3(-1, 0, 0), screenUp: new Vector3(0, 1, 0), gridPlane: 'yz' },
	],
};

export const DEFAULT_FRAME: ViewFrame = {
	direction: new Vector3(...DEFAULT_VIEW_DIRECTION).normalize(),
	screenUp: new Vector3(0, 1, 0),
	gridPlane: 'xz',
};

/** an isometric pose from a corner of the cube; direction is any non-zero vector, normalized here */
export function getCornerFrame(direction: Vector3Like): ViewFrame {
	return {
		direction: new Vector3().copy(direction).normalize(),
		screenUp: new Vector3(0, 1, 0),
		gridPlane: 'xz',
	};
}

/** the frame of a stored view; 'mixed' gives the default 3D one */
export function getFrame(view: ViewState): ViewFrame {
	if (view.side === 'mixed') {
		return DEFAULT_FRAME;
	}
	return ALIGNED_FRAMES[view.side][view.reversed ? 1 : 0];
}
