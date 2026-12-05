import { Mesh, type Vector3 } from 'three';
import type { ElementViewProps, VisualState } from './ElementView.types';
import { ElementView } from './ElementView';
import { STRUCTURE_STYLE } from './structureStyle';

/** A joint: a unit sphere scaled to a constant size on screen. */
export class JointView extends ElementView {
	readonly object: Mesh;
	private _lastX = NaN;
	private _lastY = NaN;
	private _lastZ = NaN;

	constructor(props: ElementViewProps) {
		super(props);
		this.object = new Mesh(this._resources.jointGeometry, this._resources.jointMaterials.normal);
	}

	exists(): boolean {
		return this.id in this._raw.joints;
	}

	updateFromStore(): boolean {
		const point = this._raw.joints[this.id];
		if (!point || (point.x === this._lastX && point.y === this._lastY && point.z === this._lastZ)) {
			return false;
		}
		this._lastX = point.x;
		this._lastY = point.y;
		this._lastZ = point.z;
		this.object.position.set(point.x, point.y, point.z);
		return true;
	}

	updateScreenSize(getPxPerUnitAt: (point: Vector3) => number): void {
		const pxPerUnit = getPxPerUnitAt(this.object.position);
		// no viewport yet, or behind the camera: keep the previous size
		if (Number.isFinite(pxPerUnit) && pxPerUnit > 0) {
			this.object.scale.setScalar(STRUCTURE_STYLE.JOINT_DIAMETER_PX / 2 / pxPerUnit);
		}
	}

	protected _applyState(state: VisualState): void {
		this.object.material = this._resources.jointMaterials[state];
	}
}
