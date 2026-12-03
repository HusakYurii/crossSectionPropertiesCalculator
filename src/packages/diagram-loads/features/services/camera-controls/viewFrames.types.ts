import type { Vector3 } from 'three';
import type { GridPlane } from '@packages-diagram-loads/canvas';

export type ViewFrame = {
	/** unit vector from the orbit target to the camera; never mutate */
	readonly direction: Readonly<Vector3>;
	/** world direction that points up on screen; never mutate */
	readonly screenUp: Readonly<Vector3>;
	readonly gridPlane: GridPlane;
};
