import { Group, Mesh, MeshBasicMaterial, SphereGeometry, type Vector3 } from 'three';
import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { emptyBounds, writeSegment, writeSegmentDistance } from './segmentGeometry';
import { STATE_COLORS, STRUCTURE_STYLE } from './structureStyle';
import type { JointLabels } from './JointLabels';

type StructureOverlaysProps = {
	/** CSS px per world unit at a point: the cursor preview keeps the joint size on screen */
	getPxPerUnitAt: (point: Vector3) => number;
	/** the labels; the cursor preview shows its X, Y, Z in the preview label. None in a view without labels */
	labels?: JointLabels | null;
};

/**
 * The helpers the editor and the tools drive: the rubber band of the Bar tool (a dashed line from the pending joint to
 * the cursor) and the cursor preview of the Joint tool (a see-through joint where a click would place one). Each is
 * hidden by default and written only when its value changes.
 */
export class StructureOverlays {
	/** both lines; added to the renderer's group */
	readonly object = new Group();
	private _rubberGeometry = new LineSegmentsGeometry();
	private _rubberMaterial = new LineMaterial({
		color: STATE_COLORS.pending,
		linewidth: STRUCTURE_STYLE.RUBBER_BAND_WIDTH_PX,
		dashed: true,
		dashSize: STRUCTURE_STYLE.RUBBER_BAND_DASH,
		gapSize: STRUCTURE_STYLE.RUBBER_BAND_GAP,
	});
	private _rubber: LineSegments2;
	private _rubberValues = [NaN, NaN, NaN, NaN, NaN, NaN];
	private _cursorGeometry = new SphereGeometry(1, 16, 12);
	private _cursorMaterial = new MeshBasicMaterial({
		color: STATE_COLORS.hover,
		transparent: true,
		opacity: STRUCTURE_STYLE.CURSOR_PREVIEW_OPACITY,
		depthWrite: false,
	});
	private _cursor: Mesh;
	private _getPxPerUnitAt: (point: Vector3) => number;
	private _labels: JointLabels | null;

	constructor(props: StructureOverlaysProps) {
		this._getPxPerUnitAt = props.getPxPerUnitAt;
		this._labels = props.labels ?? null;
		this._rubber = new LineSegments2(this._rubberGeometry, this._rubberMaterial);
		this._rubber.visible = false;
		// added to the group only while it shows
		this._cursor = new Mesh(this._cursorGeometry, this._cursorMaterial);
		this.object.add(this._rubber);
	}

	/** shows the line from `from` to `to`, or hides it with null */
	setRubberBand(from: Vector3 | null, to?: Vector3): void {
		if (!from || !to) {
			this._hide(this._rubber, this._rubberGeometry, this._rubberValues);
			return;
		}
		const values = this._rubberValues;
		const same = this._rubber.visible && from.x === values[0] && from.y === values[1] && from.z === values[2]
			&& to.x === values[3] && to.y === values[4] && to.z === values[5];
		if (same) {
			return;
		}
		values[0] = from.x; values[1] = from.y; values[2] = from.z;
		values[3] = to.x; values[4] = to.y; values[5] = to.z;
		writeSegment(this._rubberGeometry, from.x, from.y, from.z, to.x, to.y, to.z);
		// the dashes follow the distance along the line
		writeSegmentDistance(this._rubber, from.x, from.y, from.z, to.x, to.y, to.z);
		this._rubber.visible = true;
	}

	/**
	 * shows the cursor preview of the Joint tool, a see-through joint, at `point`, with its label; null hides both.
	 * The point is copied
	 */
	setCursorPoint(point: Vector3 | null): void {
		this._labels?.setPreview(point);
		if (!point) {
			// out of the group, not only hidden: a fit to screen measures hidden objects too
			this._cursor.removeFromParent();
			return;
		}
		this._cursor.position.copy(point);
		if (!this._cursor.parent) {
			this.object.add(this._cursor);
		}
		this.updateScreenSize();
	}

	/** where the cursor preview is, or null while it is hidden */
	get cursorPoint(): Vector3 | null {
		return this._cursor.parent ? this._cursor.position : null;
	}

	/** keeps the cursor preview at the joint size on screen; called when the camera changed */
	updateScreenSize(): void {
		if (!this._cursor.parent) {
			return;
		}
		const pxPerUnit = this._getPxPerUnitAt(this._cursor.position);
		if (Number.isFinite(pxPerUnit) && pxPerUnit > 0) {
			this._cursor.scale.setScalar(STRUCTURE_STYLE.JOINT_DIAMETER_PX / 2 / pxPerUnit);
		}
	}

	/** frees the geometries and materials of the helpers */
	dispose(): void {
		this._rubberGeometry.dispose();
		this._rubberMaterial.dispose();
		this._cursorGeometry.dispose();
		this._cursorMaterial.dispose();
	}

	private _hide(line: LineSegments2, geometry: LineSegmentsGeometry, values: number[]): void {
		if (!line.visible) {
			return;
		}
		line.visible = false;
		values.fill(NaN);
		// a hidden line must not count in a fit to screen
		emptyBounds(geometry);
	}
}
