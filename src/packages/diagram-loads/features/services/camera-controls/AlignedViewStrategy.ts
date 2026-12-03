import { MOUSE, TOUCH } from 'three';
import type { CameraControlsContext, CameraControlStrategy } from './CameraControlsService.types';

/**
 * a side view: no rotation, the same mouse as the cs-calculator canvas. The orthographic camera, the grid plane and the
 * target on it are CameraControlsService's, set when the camera arrives
 */
export class AlignedViewStrategy implements CameraControlStrategy {
	enter({ orbit }: CameraControlsContext): void {
		const { controls } = orbit;
		controls.enableRotate = false;
		// the cs-calculator mapping: right pans, and left stays free for future tools
		controls.mouseButtons = { LEFT: null, MIDDLE: null, RIGHT: MOUSE.PAN };
		controls.touches = { ONE: TOUCH.PAN, TWO: TOUCH.DOLLY_PAN };
		// zooms toward the cursor like the cs-calculator canvas: with the orthographic camera the point under the cursor
		// stays exactly there, and the target keeps its depth, so it stays on the grid plane
		controls.zoomToCursor = true;
		// panning in the screen plane is panning in the side plane
		controls.screenSpacePanning = true;
		// the orthographic pan of the controls is exact in the side plane, 1:1 with the cursor
		orbit.setPanPlane(null);
	}
}
