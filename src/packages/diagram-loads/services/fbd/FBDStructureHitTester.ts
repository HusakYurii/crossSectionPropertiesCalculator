import { toRaw } from 'vue';
import { Vector2, Vector3 } from 'three';
import type { BarUID, FbdStore } from '@packages-diagram-loads/store/fbdStore.types';
import type { ElementRef } from '@packages-diagram-loads/store/createSessionState.types';
import { worldToClient } from '@packages-diagram-loads/canvas/viewportMath';
import type { ClientRect, ViewCamera } from '@packages-diagram-loads/canvas/viewportMath.types';
import { STRUCTURE_STYLE } from '@packages-diagram-loads/features/free-body-diagram-viewer/components/structureStyle';
import type { FBDStructureRenderer } from './FBDStructureRenderer';
import type { FBDStructureHitTesterProps } from './FBDStructureHitTester.types';

/** two joints this close on screen (px) are a tie: the nearer to the camera wins */
const TIE_PX = 0.5;

const _world = new Vector3();
const _worldB = new Vector3();
const _screen = new Vector2();
const _screenB = new Vector2();
const _rect: ClientRect = { left: 0, top: 0, width: 0, height: 0 };

/**
 * What is under the pointer, found in screen space with radii in constant CSS px (STRUCTURE_STYLE), so picking is the
 * same at every zoom and in both projections. Priority: a joint, then a support glyph (it resolves to its joint, as
 * the two act as one), then a bar. Known limit: there is no occlusion test, so a joint behind a bar on screen still
 * wins by priority; that is fine for wireframe structures. The store is read raw: no reactive dependency, no
 * allocation per call except the returned ref.
 */
export class FBDStructureHitTester {
	private _store: FbdStore;
	private _renderer: FBDStructureRenderer;
	private _getCamera: () => ViewCamera;
	private _canvas: HTMLElement;

	constructor(props: FBDStructureHitTesterProps) {
		this._store = props.store;
		this._renderer = props.renderer;
		this._getCamera = props.getCamera;
		this._canvas = props.canvas;
	}

	/** the joint or bar at the client px, or null */
	hitAt(clientX: number, clientY: number): ElementRef | null {
		this._prepare();
		const store = toRaw(this._store);
		const joint = this._hitJoint(store, clientX, clientY);
		if (joint !== null) {
			return { kind: 'joint', id: joint };
		}
		const support = this._hitSupport(store, clientX, clientY);
		if (support !== null) {
			return { kind: 'joint', id: support };
		}
		const bar = this._hitBar(store, clientX, clientY);
		return bar !== null ? { kind: 'bar', id: bar } : null;
	}

	/**
	 * The point of a bar under the client px, written to `out`: where the cursor falls on the projected segment (t in
	 * 0..1), then the lerp of the 3D ends by t. Perspective-approximate, which is fine for a grab point. null when an
	 * end is behind the camera or the bar is missing.
	 */
	getBarGrabPoint(id: BarUID, clientX: number, clientY: number, out: Vector3): Vector3 | null {
		this._prepare();
		const store = toRaw(this._store);
		const bar = store.bars[id];
		const a = bar && store.joints[bar[0]];
		const b = bar && store.joints[bar[1]];
		if (!a || !b) {
			return null;
		}
		const sa = this._project(_world.set(a.x, a.y, a.z), _screen);
		const sb = this._project(_worldB.set(b.x, b.y, b.z), _screenB);
		if (!sa || !sb) {
			return null;
		}
		const t = segmentParameter(clientX, clientY, sa, sb);
		return out.set(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);
	}

	/** reads the canvas box and brings the camera matrix up to date once, for all the projections of a call */
	private _prepare(): void {
		const rect = this._canvas.getBoundingClientRect();
		_rect.left = rect.left;
		_rect.top = rect.top;
		_rect.width = rect.width;
		_rect.height = rect.height;
		this._getCamera().updateMatrixWorld();
	}

	private _project(point: Vector3, out: Vector2): Vector2 | null {
		return worldToClient(this._getCamera(), point, _rect, out);
	}

	private _hitJoint(store: FbdStore, clientX: number, clientY: number): string | null {
		const radiusSq = STRUCTURE_STYLE.JOINT_HIT_RADIUS_PX ** 2;
		const camera = this._getCamera().position;
		let best: string | null = null;
		let bestDistance = Infinity;
		let bestDepth = Infinity;
		for (const id in store.joints) {
			const p = store.joints[id];
			const screen = this._project(_world.set(p.x, p.y, p.z), _screen);
			if (!screen) {
				continue;
			}
			const distance = Math.hypot(screen.x - clientX, screen.y - clientY);
			if (distance * distance > radiusSq) {
				continue;
			}
			const depth = _world.distanceToSquared(camera);
			if (distance < bestDistance - TIE_PX || (distance <= bestDistance + TIE_PX && depth < bestDepth)) {
				best = id;
				bestDistance = distance;
				bestDepth = depth;
			}
		}
		return best;
	}

	private _hitSupport(store: FbdStore, clientX: number, clientY: number): string | null {
		let best: string | null = null;
		let bestDistance: number = STRUCTURE_STYLE.SUPPORT_HIT_RADIUS_PX;
		for (const id in store.supports) {
			if (!this._renderer.getSupportHitCenter(id, _world)) {
				continue;
			}
			const screen = this._project(_world, _screen);
			if (!screen) {
				continue;
			}
			const distance = Math.hypot(screen.x - clientX, screen.y - clientY);
			if (distance <= bestDistance) {
				best = store.supports[id].point;
				bestDistance = distance;
			}
		}
		return best;
	}

	private _hitBar(store: FbdStore, clientX: number, clientY: number): string | null {
		let best: string | null = null;
		let bestDistance: number = STRUCTURE_STYLE.BAR_HIT_RADIUS_PX;
		for (const id in store.bars) {
			const [startId, endId] = store.bars[id];
			const a = store.joints[startId];
			const b = store.joints[endId];
			if (!a || !b) {
				continue;
			}
			const sa = this._project(_world.set(a.x, a.y, a.z), _screen);
			const sb = this._project(_worldB.set(b.x, b.y, b.z), _screenB);
			if (!sa || !sb) {
				continue;
			}
			const t = segmentParameter(clientX, clientY, sa, sb);
			const distance = Math.hypot(sa.x + (sb.x - sa.x) * t - clientX, sa.y + (sb.y - sa.y) * t - clientY);
			if (distance <= bestDistance) {
				best = id;
				bestDistance = distance;
			}
		}
		return best;
	}
}

/** where the point falls on the 2D segment a-b, clamped to 0..1 */
function segmentParameter(x: number, y: number, a: Vector2, b: Vector2): number {
	const dx = b.x - a.x;
	const dy = b.y - a.y;
	const lengthSq = dx * dx + dy * dy;
	if (!(lengthSq > 0)) {
		return 0;
	}
	return Math.min(1, Math.max(0, ((x - a.x) * dx + (y - a.y) * dy) / lengthSq));
}
