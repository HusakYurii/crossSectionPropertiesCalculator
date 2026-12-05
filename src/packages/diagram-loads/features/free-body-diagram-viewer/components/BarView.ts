import { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';
import type { ElementViewProps, VisualState } from './ElementView.types';
import { ElementView } from './ElementView';
import { writeSegment } from './segmentGeometry';

/**
 * A bar: a fat line between its two joints. Its thickness is in CSS px (the material's linewidth), so it keeps its size
 * on screen with no per-frame work.
 */
export class BarView extends ElementView {
	readonly object: LineSegments2;
	private _geometry: LineSegmentsGeometry;
	private _last: number[] = [NaN, NaN, NaN, NaN, NaN, NaN];

	constructor(props: ElementViewProps) {
		super(props);
		this._geometry = new LineSegmentsGeometry();
		this.object = new LineSegments2(this._geometry, this._resources.barMaterials.normal);
	}

	exists(): boolean {
		const bar = this._raw.bars[this.id];
		return !!bar && bar[0] in this._raw.joints && bar[1] in this._raw.joints;
	}

	updateFromStore(): boolean {
		const bar = this._raw.bars[this.id];
		const a = bar ? this._raw.joints[bar[0]] : undefined;
		const b = bar ? this._raw.joints[bar[1]] : undefined;
		// a joint is gone, as in the middle of an undo: hide it, the collection drops the view on its next sync
		this.object.visible = !!a && !!b;
		if (!a || !b) {
			return false;
		}
		const last = this._last;
		if (a.x === last[0] && a.y === last[1] && a.z === last[2] && b.x === last[3] && b.y === last[4] && b.z === last[5]) {
			return false;
		}
		last[0] = a.x;
		last[1] = a.y;
		last[2] = a.z;
		last[3] = b.x;
		last[4] = b.y;
		last[5] = b.z;
		writeSegment(this._geometry, a.x, a.y, a.z, b.x, b.y, b.z);
		return true;
	}

	/** a bar is a fat line: its thickness is in px already */
	updateScreenSize(): void {}

	/** frees the geometry of the bar; the material is shared */
	dispose(): void {
		this._geometry.dispose();
	}

	protected _applyState(state: VisualState): void {
		this.object.material = this._resources.barMaterials[state];
	}
}
