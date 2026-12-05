import { Ray, Vector2, Vector3 } from 'three';
import type { GridAxis } from '../primitives/Grid3D.types';
import { snapVector3 } from '../gridSnap';
import { clientToNdc, getPointerRay, intersectAxisPlane, intersectViewPlane, worldToClient } from '../viewportMath';
import type { ViewCamera } from '../viewportMath.types';

type WorkPlanePickerProps = {
	/** the active camera, read on every pick */
	getCamera: () => ViewCamera;
	/** the canvas the camera renders to: the client px are measured against it */
	domElement: HTMLElement;
	/** the axis the work plane (the grid) is perpendicular to, read on every pick */
	getPlaneAxis: () => GridAxis;
};

/**
 * The pointer on the work plane, in metres, and back: what the tools that place and drag things in a 3D view build
 * on. The work plane is the grid's plane through the origin (the floor in the free view, the plane looked at in a side
 * view), so a picked point lies on the grid the user sees and snaps to its steps.
 */
export class WorkPlanePicker {
	private _getCamera: () => ViewCamera;
	private _domElement: HTMLElement;
	private _getPlaneAxis: () => GridAxis;
	private _ndc = new Vector2();
	private _ray = new Ray();
	private _hit = new Vector3();

	constructor(props: WorkPlanePickerProps) {
		this._getCamera = props.getCamera;
		this._domElement = props.domElement;
		this._getPlaneAxis = props.getPlaneAxis;
	}

	/**
	 * The point of the work plane under the client px, into `out`, snapped to `snapStep` (m) or, with null, rounded to
	 * 1 mm (see snapValue). null where the pointer ray misses the plane: off its side, or along it.
	 */
	pick(clientX: number, clientY: number, snapStep: number | null, out: Vector3): Vector3 | null {
		const hit = this.pickExact(clientX, clientY, this._hit);
		return hit ? snapVector3(hit, snapStep, out) : null;
	}

	/** like pick, but neither snapped nor rounded: the exact hit on the work plane */
	pickExact(clientX: number, clientY: number, out: Vector3): Vector3 | null {
		const ndc = clientToNdc(this._domElement.getBoundingClientRect(), clientX, clientY, this._ndc);
		if (!ndc) {
			return null;
		}
		const camera = this._getCamera();
		camera.updateMatrixWorld();
		getPointerRay(camera, ndc, this._ray);
		return intersectAxisPlane(this._ray, this._getPlaneAxis(), 0, out);
	}

	/**
	 * The point under the client px on the view plane through `through` (the plane facing the camera, see
	 * intersectViewPlane), into `out`, snapped like pick. What the free view places on: x, y and z all follow the
	 * pointer as the camera faces them. null where the pointer ray misses the plane.
	 */
	pickOnViewPlane(clientX: number, clientY: number, through: Vector3, snapStep: number | null, out: Vector3): Vector3 | null {
		const hit = this.pickOnViewPlaneExact(clientX, clientY, through, this._hit);
		return hit ? snapVector3(hit, snapStep, out) : null;
	}

	/** like pickOnViewPlane, but neither snapped nor rounded */
	pickOnViewPlaneExact(clientX: number, clientY: number, through: Vector3, out: Vector3): Vector3 | null {
		const ndc = clientToNdc(this._domElement.getBoundingClientRect(), clientX, clientY, this._ndc);
		if (!ndc) {
			return null;
		}
		const camera = this._getCamera();
		camera.updateMatrixWorld();
		getPointerRay(camera, ndc, this._ray);
		return intersectViewPlane(this._ray, camera, through, out);
	}

	/** the client px a world point shows at, into `out`; null behind the camera */
	toClient(point: Vector3, out: Vector2): Vector2 | null {
		const camera = this._getCamera();
		camera.updateMatrixWorld();
		return worldToClient(camera, point, this._domElement.getBoundingClientRect(), out);
	}
}
