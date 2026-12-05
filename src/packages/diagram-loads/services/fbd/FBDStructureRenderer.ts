import { effectScope, watch, type EffectScope } from 'vue';
import { Group, Matrix4, Vector3 } from 'three';
import type { Service } from '@/shared/types/service';
import type { Unsubscribe } from '@packages-diagram-loads/canvas/core/ThreeScene.types';
import type { BarUID, JointUID, SupportUID } from '@packages-diagram-loads/store/fbdStore.types';
import { getSupportAt } from '@packages-diagram-loads/store/fbdStore';
import {
	BarView,
	JointLabels,
	JointView,
	StructureOverlays,
	StructureResources,
	SupportView,
	type ElementView,
	type VisualState,
} from '@packages-diagram-loads/features/free-body-diagram-viewer/components';
import { ElementViewCollection } from './ElementViewCollection';
import type { FBDStructureRendererProps } from './FBDStructureRenderer.types';

const FREE_DOWN = new Vector3(0, -1, 0);
const DOWN_EPSILON = 1e-9;

/**
 * Draws the FBD store: a joint, bar and support view per element, kept in step with it. Vue watchers only flip dirty
 * flags; all the three.js work is in one onUpdate callback per frame, so an idle frame costs a few boolean checks and
 * three matrix compares. It also keeps the X, Y, Z labels of the joints (JointLabels) when given a container. Add it to the scene after the CanvasTransformService, so it sees this frame's camera.
 */
export class FBDStructureRenderer implements Service {
	private _props: FBDStructureRendererProps;
	private _resources: StructureResources;
	private _group = new Group();
	private _overlays: StructureOverlays;
	private _labels: JointLabels | null;
	private _joints: ElementViewCollection<JointView>;
	private _bars: ElementViewCollection<BarView>;
	private _supports: ElementViewCollection<SupportView>;
	private _scope: EffectScope | null = null;
	private _unsubscribeUpdate: Unsubscribe | null = null;
	private _membersDirty = true;
	private _dataDirty = true;
	private _statesDirty = true;
	private _orientationDirty = true;
	private _lastCameraMatrix = new Matrix4();
	private _lastProjection = new Matrix4();
	private _lastViewportHeight = NaN;
	private _glyphDown = new Vector3(0, -1, 0);
	private _nextDown = new Vector3();
	private _styled = new Map<ElementView, VisualState>();
	private _getPxPerUnitAt = (point: Vector3): number => this._props.transform.getCssPxPerUnitAt(point);

	constructor(props: FBDStructureRendererProps) {
		this._props = props;
		this._resources = props.resources ?? new StructureResources();
		this._group.name = 'structure';
		this._group.renderOrder = 0;
		this._labels = props.labelContainer
			? new JointLabels({
				container: props.labelContainer,
				getCamera: props.getCamera,
				getViewportSize: () => {
					const { viewportWidth, viewportHeight } = props.transform.state;
					return { width: viewportWidth, height: viewportHeight };
				},
			})
			: null;
		this._overlays = new StructureOverlays({ getPxPerUnitAt: this._getPxPerUnitAt, labels: this._labels });
		this._group.add(this._overlays.object);
		const store = props.store;
		const make = { store, resources: this._resources };
		this._joints = new ElementViewCollection({
			group: this._group,
			getIds: () => Object.keys(store.joints),
			create: (id) => new JointView({ id, ...make }),
		});
		this._bars = new ElementViewCollection({
			group: this._group,
			getIds: () => Object.keys(store.bars),
			create: (id) => new BarView({ id, ...make }),
		});
		this._supports = new ElementViewCollection({
			group: this._group,
			getIds: () => Object.keys(store.supports),
			create: (id) => {
				const view = new SupportView({ id, ...make });
				view.setGlyphDown(this._glyphDown);
				return view;
			},
		});
	}

	/** the rubber band and the cursor preview the editor and the tools drive */
	get overlays(): StructureOverlays {
		return this._overlays;
	}

	/** the X, Y, Z labels of the joints, or null without a label container */
	get labels(): JointLabels | null {
		return this._labels;
	}

	/** the group of every view, added to the scene */
	get group(): Group {
		return this._group;
	}

	/** the view of a joint, if drawn */
	getJointView(id: JointUID): JointView | undefined {
		return this._joints.get(id);
	}

	/** the view of a bar, if drawn */
	getBarView(id: BarUID): BarView | undefined {
		return this._bars.get(id);
	}

	/** the view of a support, if drawn */
	getSupportView(id: SupportUID): SupportView | undefined {
		return this._supports.get(id);
	}

	/** the middle of a support's glyph in world space, written to `out`; null when the support is not drawn */
	getSupportHitCenter(supportId: SupportUID, out: Vector3): Vector3 | null {
		return this._supports.get(supportId)?.getHitCenter(out) ?? null;
	}

	initialize(): void {
		if (this._unsubscribeUpdate) {
			return;
		}
		const { store, session, scene } = this._props;
		if (!this._group.parent) {
			scene.add(this._group);
		}
		this._scope = effectScope();
		this._scope.run(() => {
			// the key sets only: a drag does not fire this
			watch(() => [Object.keys(store.joints), Object.keys(store.bars), Object.keys(store.supports)], () => {
				this._membersDirty = true;
			}, { flush: 'sync' });
			watch(store, () => {
				this._dataDirty = true;
			}, { deep: true, flush: 'sync' });
			watch(() => [session.selection, session.hover, session.pendingBarStart], () => {
				this._statesDirty = true;
			}, { flush: 'sync' });
			watch(() => [session.view.side, session.view.reversed], () => {
				this._orientationDirty = true;
			}, { flush: 'sync' });
		});
		// a remounted tab draws an existing model at once
		this._membersDirty = this._dataDirty = this._statesDirty = this._orientationDirty = true;
		this._lastViewportHeight = NaN;
		this._unsubscribeUpdate = this._props.onUpdate(this._frame);
	}

	deactivate(): void {
		this._scope?.stop();
		this._scope = null;
		this._unsubscribeUpdate?.();
		this._unsubscribeUpdate = null;
	}

	/** stops, frees the views, the overlays and the shared resources, and removes the group from the scene */
	dispose(): void {
		this.deactivate();
		this._joints.clear();
		this._bars.clear();
		this._supports.clear();
		this._styled.clear();
		this._group.removeFromParent();
		this._overlays.dispose();
		this._labels?.dispose();
		this._resources.dispose();
	}

	private _frame = (): void => {
		const labelsDirty = this._membersDirty || this._dataDirty;
		if (this._membersDirty) {
			this._syncMembers();
		}
		if (this._dataDirty) {
			this._syncData();
		}
		if (labelsDirty && this._labels) {
			this._labels.sync(this._props.store.joints);
			this._labels.place();
		}
		if (this._orientationDirty) {
			this._orientationDirty = false;
			this._updateOrientation();
		}
		if (this._statesDirty) {
			this._applyStates();
		}
		this._checkCamera();
	};

	private _syncMembers(): void {
		this._membersDirty = false;
		this._dataDirty = true;
		this._statesDirty = true;
		const joints = this._joints.syncMembers();
		this._bars.syncMembers();
		const supports = this._supports.syncMembers();
		joints.added.forEach((view) => view.updateScreenSize(this._getPxPerUnitAt));
		supports.added.forEach((view) => view.updateScreenSize(this._getPxPerUnitAt));
	}

	private _syncData(): void {
		this._dataDirty = false;
		this._joints.syncData().forEach((view) => view.updateScreenSize(this._getPxPerUnitAt));
		this._bars.syncData();
		this._supports.syncData().forEach((view) => view.updateScreenSize(this._getPxPerUnitAt));
	}

	/** the glyphs point down on screen: world -Y in the free view, the camera's screen-down in a side view */
	private _updateOrientation(): void {
		const down = this._nextDown;
		if (this._props.session.view.side === 'mixed') {
			down.copy(FREE_DOWN);
		} else {
			down.set(0, -1, 0).applyQuaternion(this._props.getCamera().quaternion);
		}
		if (down.distanceToSquared(this._glyphDown) < DOWN_EPSILON) {
			return;
		}
		this._glyphDown.copy(down);
		for (const view of this._supports.values()) {
			view.setGlyphDown(this._glyphDown);
		}
	}

	private _viewsOf(ref: { kind: 'joint' | 'bar'; id: string }): ElementView[] {
		if (ref.kind === 'bar') {
			const bar = this._bars.get(ref.id);
			return bar ? [bar] : [];
		}
		const views: ElementView[] = [];
		const joint = this._joints.get(ref.id);
		if (joint) {
			views.push(joint);
		}
		// a joint and its support act as one
		const support = getSupportAt(this._props.store, ref.id);
		const supportView = support ? this._supports.get(support[0]) : undefined;
		if (supportView) {
			views.push(supportView);
		}
		return views;
	}

	private _applyStates(): void {
		this._statesDirty = false;
		const { session } = this._props;
		const next = new Map<ElementView, VisualState>();
		// lowest priority first, the next write wins: hover < pending < selected
		if (session.hover) {
			this._viewsOf(session.hover).forEach((view) => next.set(view, 'hover'));
		}
		if (session.pendingBarStart !== null) {
			this._viewsOf({ kind: 'joint', id: session.pendingBarStart }).forEach((view) => next.set(view, 'pending'));
		}
		if (session.selection) {
			this._viewsOf(session.selection).forEach((view) => next.set(view, 'selected'));
		}
		for (const [view, state] of next) {
			if (this._styled.get(view) !== state) {
				view.setState(state);
			}
		}
		for (const view of this._styled.keys()) {
			if (!next.has(view)) {
				view.setState('normal');
			}
		}
		this._styled = next;
	}

	/** redoes the size on screen when the camera, the projection or the viewport changed; no allocation */
	private _checkCamera(): void {
		const camera = this._props.getCamera();
		camera.updateMatrixWorld();
		const height = this._props.transform.state.viewportHeight;
		if (
			camera.matrixWorld.equals(this._lastCameraMatrix) &&
			camera.projectionMatrix.equals(this._lastProjection) &&
			height === this._lastViewportHeight
		) {
			return;
		}
		this._lastCameraMatrix.copy(camera.matrixWorld);
		this._lastProjection.copy(camera.projectionMatrix);
		this._lastViewportHeight = height;
		for (const view of this._joints.values()) {
			view.updateScreenSize(this._getPxPerUnitAt);
		}
		for (const view of this._supports.values()) {
			view.updateScreenSize(this._getPxPerUnitAt);
		}
		this._overlays.updateScreenSize();
		this._labels?.place();
		// a side view turns with the camera, also while it animates there
		if (this._props.session.view.side !== 'mixed') {
			this._updateOrientation();
		}
	}
}
