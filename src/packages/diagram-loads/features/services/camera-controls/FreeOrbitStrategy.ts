import { MOUSE, TOUCH } from 'three';
import type { CameraControlsContext, CameraControlStrategy } from './CameraControlsService.types';

/**
 * 'mixed': left rotates, the wheel and the middle button zoom toward the target, and the right button drags the floor
 * itself (PlanePanService): the target stays on the floor and the scale on screen stays, however far the view pans
 */
export class FreeOrbitStrategy implements CameraControlStrategy {
	enter({ orbit }: CameraControlsContext): void {
		const { controls } = orbit;
		controls.enableRotate = true;
		// the right button is the plane pan's, not the controls'
		controls.mouseButtons = { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: null };
		controls.touches = { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN };
		controls.zoomToCursor = false;
		// the touch pan of the controls moves parallel to the floor too, never off it
		controls.screenSpacePanning = false;
		orbit.setPanPlane('y');
	}
}
