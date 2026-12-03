import { Vector3, type Vector3Like } from 'three';
import { getPlaneNormalAxis, getScalePoint, type GridPlane } from '@packages-diagram-loads/canvas';
import type { AlignedViewSide, ViewSide, ViewState } from '@packages-diagram-loads/store/createSessionState.types';
import { AlignedViewStrategy } from './AlignedViewStrategy';
import { FreeOrbitStrategy } from './FreeOrbitStrategy';
import { DEFAULT_FRAME, VIEW_TRANSITION_MS, getCornerFrame, getFrame } from './viewFrames';
import type { ViewFrame } from './viewFrames.types';
import type { CameraControlStrategy, CameraControlsServiceProps } from './CameraControlsService.types';

const _pivot = new Vector3();

/**
 * Of `planes`, the one the camera looking from `direction` (from the target to the camera) sees most face-on. During a
 * turn between two views the grid shows that one, so it changes plane where both are seen equally slanted (45°), not
 * edge-on at the start or the end of the turn.
 */
export function pickFacingPlane(direction: Vector3Like, planes: readonly GridPlane[]): GridPlane {
	let best = planes[0];
	let bestFacing = -1;
	for (const plane of planes) {
		const facing = Math.abs(direction[getPlaneNormalAxis(plane)]);
		if (facing > bestFacing) {
			best = plane;
			bestFacing = facing;
		}
	}
	return best;
}

/**
 * How the camera moves around the scene, the one place that changes it besides the orbit controls themselves. It aligns
 * the camera to a view side or a cube corner, and swaps the strategy that decides what the mouse does to the camera
 * (free orbit, or pan and zoom only on an aligned side). The UI (the cube, Esc) calls it, and it reports the new view to
 * the store through onViewChange. The store is never watched back, so a change is never applied twice.
 *
 * The side views are orthographic, with the target on their grid plane, so 1 m is the same length everywhere on screen
 * and the scale bar holds for the whole view; the free view is perspective. The projection changes where it does not
 * show on the grid plane:
 * - into a side view, on arrival, when the camera looks straight at the plane: the zoom is the scale the perspective
 *   camera showed on the plane in the middle of the screen
 * - out of a side view, at departure, still looking straight at the plane: the distance gives the same scale there
 * - between two side views, the camera stays orthographic and keeps its zoom
 */
export class CameraControlsService {
	private _props: CameraControlsServiceProps;
	private _strategies: Record<ViewSide, CameraControlStrategy> = {
		top: new AlignedViewStrategy(),
		front: new AlignedViewStrategy(),
		right: new AlignedViewStrategy(),
		mixed: new FreeOrbitStrategy(),
	};
	private _view: ViewState | null = null;

	constructor(props: CameraControlsServiceProps) {
		this._props = props;
	}

	get view(): Readonly<ViewState> | null {
		return this._view;
	}

	/** on mount: puts the camera and the controls in the stored view at once, without calling onViewChange */
	restore(view: ViewState): void {
		this._strategies[view.side].enter(this._props);
		if (view.side === 'mixed') {
			this._props.grid.setPlane(DEFAULT_FRAME.gridPlane);
		} else {
			this._turn(view, getFrame(view), 0);
		}
		this._view = { ...view };
	}

	/**
	 * a face of the cube was clicked. The face of the side already showing flips to the opposite side (Right to Left);
	 * any other face goes to its own pose
	 */
	selectFace(side: AlignedViewSide, reversed: boolean): void {
		if (this._view?.side === side && this._view.reversed === reversed) {
			reversed = !reversed;
		}
		const view = { side, reversed };
		this._apply(view, getFrame(view));
	}

	/** a corner of the cube was clicked: free orbit, looking from that corner */
	selectCorner(direction: Vector3Like): void {
		this._apply({ side: 'mixed', reversed: false }, getCornerFrame(direction));
	}

	/** Esc: free orbit from the default direction; false when already free */
	exitToFree(): boolean {
		if (this._view?.side === 'mixed') {
			return false;
		}
		this._apply({ side: 'mixed', reversed: false }, DEFAULT_FRAME);
		return true;
	}

	private _apply(view: ViewState, frame: ViewFrame): void {
		if (this._view?.side !== view.side) {
			this._strategies[view.side].enter(this._props);
		}
		this._turn(view, frame, VIEW_TRANSITION_MS);
		this._view = { ...view };
		this._props.onViewChange({ ...view });
	}

	private _turn(view: ViewState, frame: ViewFrame, durationMS: number): void {
		const { orbit, grid } = this._props;
		// leaving the orthographic side views: this lands a turn still running (side to side), whose arrival sets its
		// target plane, so the plane is cleared after it
		if (view.side === 'mixed') {
			orbit.setProjection('perspective');
		}
		// the target turns with the camera around it: it is put on the new plane on arrival
		orbit.setTargetPlane(null);
		const planes = [grid.plane, frame.gridPlane] as const;
		orbit.lookFrom(frame.direction, frame.screenUp, durationMS, {
			onTurn: (direction) => grid.setPlane(pickFacingPlane(direction, planes)),
			onArrive: () => this._arrive(view, frame),
		});
	}

	private _arrive(view: ViewState, frame: ViewFrame): void {
		const { orbit, grid } = this._props;
		grid.setPlane(frame.gridPlane);
		if (view.side === 'mixed') {
			return;
		}
		const axis = getPlaneNormalAxis(frame.gridPlane);
		// where the middle of the screen meets the plane: the scale there is kept, and the target goes there. Only when
		// the view cannot reach the plane (the camera behind it, or a hit too far off) is it the target, and the scale bar
		// then changes on landing
		const pivot = getScalePoint(orbit.camera.position, orbit.controls.target, _pivot, axis);
		orbit.setProjection('orthographic', pivot);
		orbit.setTargetPlane(axis);
	}
}
