import { Group, Vector3 } from 'three';
import type { SupportType } from '@packages-diagram-loads/store/fbdStore.types';
import type { VisualState } from './ElementView.types';
import { ElementView } from './ElementView';
import { STRUCTURE_STYLE } from './structureStyle';
import { createSupportGlyph } from './supportGlyphs/createSupportGlyph';
import type { SupportGlyph } from './supportGlyphs/SupportGlyph';

const _center = new Vector3();

/**
 * A support: a group at its joint that holds the glyph of its type. It has a SupportGlyph (createSupportGlyph) rather than
 * branching on the type, so a new type touches no view code. A type change swaps the glyph in place, the view stays.
 */
export class SupportView extends ElementView {
	readonly object = new Group();
	private _glyph: SupportGlyph | null = null;
	private _type: SupportType | null = null;
	private _down = new Vector3(0, -1, 0);
	private _lastX = NaN;
	private _lastY = NaN;
	private _lastZ = NaN;

	/** the direction the glyph points to, in world space; written to `out` */
	getGlyphDown(out: Vector3): Vector3 {
		return out.copy(this._down);
	}

	exists(): boolean {
		const support = this._raw.supports[this.id];
		return !!support && support.point in this._raw.joints;
	}

	updateFromStore(): boolean {
		const support = this._raw.supports[this.id];
		const joint = support ? this._raw.joints[support.point] : undefined;
		if (!support || !joint) {
			return false;
		}
		let changed = false;
		if (support.type !== this._type) {
			this._swapGlyph(support.type);
			changed = true;
		}
		if (joint.x !== this._lastX || joint.y !== this._lastY || joint.z !== this._lastZ) {
			this._lastX = joint.x;
			this._lastY = joint.y;
			this._lastZ = joint.z;
			this.object.position.set(joint.x, joint.y, joint.z);
			changed = true;
		}
		return changed;
	}

	updateScreenSize(getPxPerUnitAt: (point: Vector3) => number): void {
		const pxPerUnit = getPxPerUnitAt(this.object.position);
		// no viewport yet, or behind the camera: keep the previous size
		if (Number.isFinite(pxPerUnit) && pxPerUnit > 0) {
			this.object.scale.setScalar(STRUCTURE_STYLE.SUPPORT_SIZE_PX / pxPerUnit);
		}
	}

	/** turns the glyph to point along `down` (a unit vector in world space); the renderer gives the screen-down of the view */
	setGlyphDown(down: Vector3): void {
		this._down.copy(down);
		this._glyph?.setDown(this._down);
	}

	/** the middle of the glyph in world space, where the pointer hits the support; written to `out` */
	getHitCenter(out: Vector3): Vector3 {
		if (!this._glyph) {
			return out.copy(this.object.position);
		}
		this._glyph.object.updateWorldMatrix(true, false);
		return this._glyph.object.localToWorld(out.copy(this._glyph.getCenter(_center)));
	}

	protected _applyState(state: VisualState): void {
		this._glyph?.setState(state);
	}

	private _swapGlyph(type: SupportType): void {
		if (this._glyph) {
			this.object.remove(this._glyph.object);
		}
		this._type = type;
		this._glyph = createSupportGlyph(type, this._resources);
		this._glyph.setDown(this._down);
		this._glyph.setState(this.state);
		this.object.add(this._glyph.object);
	}
}
