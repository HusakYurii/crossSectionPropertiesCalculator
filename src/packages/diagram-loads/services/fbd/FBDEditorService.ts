import { effectScope, toRaw, watch } from 'vue';
import type { EffectScope } from 'vue';
import { Vector3 } from 'three';
import type { Service } from '@/shared/types/service';
import type { FbdPoint, FbdStore, JointUID } from '@packages-diagram-loads/store/fbdStore.types';
import type { ElementRef, SessionState } from '@packages-diagram-loads/store/createSessionState.types';
import type { DiagramCalculatorActions } from '@packages-diagram-loads/store/createCalculator.types';
import type { History } from '@packages-diagram-loads/store/history';
import { STRUCTURE_STYLE } from '@packages-diagram-loads/features/free-body-diagram-viewer/components/structureStyle';
import { FBDStructureHitTester } from './FBDStructureHitTester';
import { MixedViewDrag } from './drag/MixedViewDrag';
import { PlaneViewDrag } from './drag/PlaneViewDrag';
import type { AbstractDragStrategyProps, DragStrategy, DragTarget } from './drag/AbstractDragStrategy.types';
import { NavigationTool } from './tools/AbstractToolStrategy';
import type { ToolContext, ToolStrategy } from './tools/AbstractToolStrategy.types';
import type { FBDEditorServiceProps } from './FBDEditorService.types';

type ElementPress = {
	kind: 'element';
	hit: ElementRef;
	startX: number;
	startY: number;
	pointerId: number;
	/** the drag, once the press passed the click tolerance */
	drag: DragStrategy | null;
};

type EmptyPress = {
	kind: 'empty';
	startX: number;
	startY: number;
	pointerId: number;
	/** passed the click tolerance: an orbit, not a click */
	moved: boolean;
};

type Press = ElementPress | EmptyPress;

const _pick = new Vector3();

/**
 * The universal part of the diagram editor: pointer routing next to the orbit controls, hover, select, drag, delete
 * and the Escape chain. These work the same with or without a tool; the active tool (a ToolStrategy) only decides what
 * a click does. It listens on the canvas wrapper in the capture phase, so on a hit it can stop the press before the
 * orbit controls on the canvas see it; a press on empty space is left to them. Only the left button is its own.
 */
export class FBDEditorService implements Service {
	private _props: FBDEditorServiceProps;
	private _store: FbdStore;
	private _session: SessionState;
	private _actions: DiagramCalculatorActions;
	private _history: History;
	private _hitTester: FBDStructureHitTester;
	private _planeViewDrag: DragStrategy;
	private _mixedViewDrag: DragStrategy;
	private _navigationTool = new NavigationTool();
	private _tool: ToolStrategy = this._navigationTool;
	private _ctx: ToolContext;
	private _press: Press | null = null;
	private _cursor = '';
	private _initialized = false;
	private _removeBlocker: (() => void) | null = null;
	private _scope: EffectScope | null = null;

	constructor(props: FBDEditorServiceProps) {
		this._props = props;
		this._store = props.store;
		this._session = props.session;
		this._actions = props.actions;
		this._history = props.history;
		this._hitTester = new FBDStructureHitTester({
			store: props.store,
			renderer: props.renderer,
			getCamera: props.getCamera,
			canvas: props.canvas,
		});
		const dragProps: AbstractDragStrategyProps = {
			canvas: props.canvas,
			getCamera: props.getCamera,
			actions: props.actions,
			getSnapStep: props.getSnapStep,
			getPlaneAxis: props.getPlaneAxis,
		};
		this._planeViewDrag = new PlaneViewDrag(dragProps);
		this._mixedViewDrag = new MixedViewDrag(dragProps);
		this._ctx = {
			store: props.store,
			session: props.session,
			actions: props.actions,
			commit: () => {
				this._history.commit();
			},
			// the free view places on the view plane through the orbit target, so a point can leave the floor; a side
			// view on the plane looked at, through the origin
			pickOnWorkPlane: (clientX, clientY) => props.isFreeView()
				? props.picker.pickOnViewPlane(clientX, clientY, props.getOrbitTarget(), props.getSnapStep(), _pick)
				: props.picker.pick(clientX, clientY, props.getSnapStep(), _pick),
			overlays: props.renderer.overlays,
		};
	}

	/** true while a joint or a bar is being dragged: undo and redo wait */
	get isDragging(): boolean {
		return this._press?.kind === 'element' && this._press.drag !== null;
	}

	/** the tool that is on, or the navigation behaviour */
	get tool(): ToolStrategy {
		return this._tool;
	}

	initialize(): void {
		if (this._initialized) {
			return;
		}
		this._initialized = true;
		const { eventTarget, canvas } = this._props;
		eventTarget.addEventListener('pointerdown', this._onPointerDown, true);
		eventTarget.addEventListener('pointermove', this._onPointerMove, true);
		eventTarget.addEventListener('pointerup', this._onPointerUp, true);
		eventTarget.addEventListener('pointercancel', this._onPointerCancel, true);
		canvas.addEventListener('pointerleave', this._onPointerLeave);
		this._removeBlocker = this._history.addBlocker(() => this._press?.kind === 'element');
		this._scope = effectScope();
		this._scope.run(() => {
			// the view cube was clicked in the middle of a drag: the plane or the axis under it is gone
			watch(() => this._session.view.side, () => {
				this._cancelDrag();
				// the plane the preview stood on is gone
				this._ctx.overlays.setCursorPoint(null);
			}, { flush: 'sync' });
		});
		this._tool.activate(this._ctx);
	}

	deactivate(): void {
		if (!this._initialized) {
			return;
		}
		this._initialized = false;
		const { eventTarget, canvas } = this._props;
		eventTarget.removeEventListener('pointerdown', this._onPointerDown, true);
		eventTarget.removeEventListener('pointermove', this._onPointerMove, true);
		eventTarget.removeEventListener('pointerup', this._onPointerUp, true);
		eventTarget.removeEventListener('pointercancel', this._onPointerCancel, true);
		canvas.removeEventListener('pointerleave', this._onPointerLeave);
		this._cancelDrag();
		this._press = null;
		this._removeBlocker?.();
		this._removeBlocker = null;
		this._scope?.stop();
		this._scope = null;
		this._tool.deactivate(this._ctx);
		this._setCursor('');
	}

	/** stops listening and clears the drag, the hover and the cursor */
	dispose(): void {
		this.deactivate();
		this._actions.setHover(null);
	}

	/** switches the tool: the old one is deactivated, then the new one is activated */
	setTool(next: ToolStrategy): void {
		if (next === this._tool) {
			return;
		}
		this._tool.deactivate(this._ctx);
		this._tool = next;
		next.activate(this._ctx);
		this._refreshCursor();
	}

	/** the navigation behaviour: no tool */
	get navigationTool(): ToolStrategy {
		return this._navigationTool;
	}

	/**
	 * Deletes the selection (one undo step): a joint with a support loses only the support, and stays selected; any
	 * other joint goes with its bars; a bar goes alone. false when a press is running or nothing is selected.
	 */
	deleteSelection(): boolean {
		const selection = this._session.selection;
		if (this._press !== null || selection === null) {
			return false;
		}
		const actions = this._actions;
		if (selection.kind === 'joint') {
			if (!actions.removeSupportAt(selection.id)) {
				actions.removeJoint(selection.id);
				actions.select(null);
				if (this._session.pendingBarStart === selection.id) {
					actions.setPendingBarStart(null);
				}
			}
		} else {
			actions.removeBar(selection.id);
			actions.select(null);
		}
		actions.pruneSessionRefs(this._store);
		this._history.commit();
		this._refreshCursor();
		return true;
	}

	/**
	 * One step of the Escape chain, stopping at the first that applies: cancel a drag, the tool's own step (a pending
	 * bar start), clear the selection, turn the tool off (the viewer's watch of activeTool then switches the editor). false when there was nothing to do.
	 */
	handleEscape(): boolean {
		if (this.isDragging) {
			this._cancelDrag();
			return true;
		}
		if (this._tool.onEscape(this._ctx)) {
			return true;
		}
		if (this._session.selection !== null) {
			this._actions.select(null);
			return true;
		}
		if (this._session.activeTool !== null) {
			this._actions.setActiveTool(null);
			return true;
		}
		return false;
	}

	private _onPointerDown = (event: PointerEvent): void => {
		if (event.target !== this._props.canvas || event.button !== 0 || this._press?.kind === 'element') {
			return;
		}
		// a press orbits, drags or clicks: the cursor preview comes back with the next hover move
		this._ctx.overlays.setCursorPoint(null);
		const hit = this._hitTester.hitAt(event.clientX, event.clientY);
		if (hit) {
			event.stopPropagation();
			event.preventDefault();
			this._props.canvas.setPointerCapture(event.pointerId);
			this._press = { kind: 'element', hit, startX: event.clientX, startY: event.clientY, pointerId: event.pointerId, drag: null };
			return;
		}
		this._press = { kind: 'empty', startX: event.clientX, startY: event.clientY, pointerId: event.pointerId, moved: false };
	};

	private _onPointerMove = (event: PointerEvent): void => {
		// an orbit whose release never reached us (outside the wrapper, or while the controls were disabled)
		if (this._press?.kind === 'empty' && (event.buttons & 1) === 0) {
			this._press = null;
		}
		const press = this._press;
		if (press) {
			if (event.pointerId !== press.pointerId) {
				return;
			}
			const passed = Math.hypot(event.clientX - press.startX, event.clientY - press.startY) > STRUCTURE_STYLE.CLICK_TOLERANCE_PX;
			if (press.kind === 'empty') {
				if (passed) {
					press.moved = true;
				}
				return;
			}
			event.stopPropagation();
			if (!press.drag) {
				if (!passed) {
					return;
				}
				this._startDrag(press, event.clientX, event.clientY);
			}
			press.drag?.move(event.clientX, event.clientY);
			return;
		}
		// a button down that did not start here (the view cube, say): not ours
		if (event.target !== this._props.canvas || event.buttons !== 0) {
			return;
		}
		this._updateHover(event.clientX, event.clientY);
		this._tool.onPointerMove(this._ctx, event.clientX, event.clientY);
	};

	private _onPointerUp = (event: PointerEvent): void => {
		const press = this._press;
		if (!press || event.pointerId !== press.pointerId) {
			return;
		}
		this._press = null;
		if (press.kind === 'element') {
			event.stopPropagation();
			this._releaseCapture(press.pointerId);
			if (press.drag) {
				press.drag.end();
				this._history.commit();
				this._actions.select(press.hit);
			} else {
				this._tool.onElementClick(this._ctx, press.hit);
			}
		} else if (!press.moved) {
			this._tool.onEmptyClick(this._ctx, event.clientX, event.clientY);
		}
		this._updateHover(event.clientX, event.clientY);
	};

	private _onPointerCancel = (event: PointerEvent): void => {
		if (this._press && event.pointerId === this._press.pointerId) {
			this._cancelDrag();
			this._press = null;
			this._refreshCursor();
		}
	};

	private _onPointerLeave = (): void => {
		if (this._press === null) {
			this._actions.setHover(null);
			this._ctx.overlays.setCursorPoint(null);
			this._refreshCursor();
		}
	};

	/** the press passed the click tolerance: builds the drag target and starts the strategy of the view mode */
	private _startDrag(press: ElementPress, nowX: number, nowY: number): void {
		const target = this._buildDragTarget(press);
		if (!target) {
			return;
		}
		const drag = this._props.isFreeView() ? this._mixedViewDrag : this._planeViewDrag;
		press.drag = drag;
		this._actions.setHover(press.hit);
		drag.begin(target, press.startX, press.startY, nowX, nowY);
		this._setCursor('grabbing');
	}

	private _buildDragTarget(press: ElementPress): DragTarget | null {
		const store = toRaw(this._store);
		const jointIds: JointUID[] = press.hit.kind === 'joint' ? [press.hit.id] : [...(store.bars[press.hit.id] ?? [])];
		const startPositions = new Map<JointUID, FbdPoint>();
		for (const id of jointIds) {
			const p = store.joints[id];
			if (!p) {
				return null;
			}
			startPositions.set(id, { x: p.x, y: p.y, z: p.z });
		}
		if (jointIds.length === 0) {
			return null;
		}
		const anchor = new Vector3();
		if (press.hit.kind === 'joint') {
			const p = startPositions.get(press.hit.id)!;
			anchor.set(p.x, p.y, p.z);
		} else if (!this._hitTester.getBarGrabPoint(press.hit.id, press.startX, press.startY, anchor)) {
			return null;
		}
		return { ref: press.hit, jointIds, startPositions, anchor };
	}

	/** Escape, a lost pointer or a view change in the middle of a drag: back to the start, nothing committed */
	private _cancelDrag(): void {
		const press = this._press;
		if (press?.kind !== 'element') {
			return;
		}
		if (press.drag) {
			press.drag.cancel();
		}
		this._releaseCapture(press.pointerId);
		this._press = null;
		this._refreshCursor();
	}

	private _releaseCapture(pointerId: number): void {
		try {
			this._props.canvas.releasePointerCapture(pointerId);
		} catch {
			// the browser already released it (pointercancel): nothing to do
		}
	}

	private _updateHover(clientX: number, clientY: number): void {
		const hit = this._hitTester.hitAt(clientX, clientY);
		this._actions.setHover(hit);
		this._setCursor(this._press === null && hit ? 'grab' : this._idleCursor());
	}

	private _idleCursor(): string {
		return this._tool.cursor ?? '';
	}

	private _refreshCursor(): void {
		this._setCursor(this.isDragging ? 'grabbing' : this._session.hover ? 'grab' : this._idleCursor());
	}

	private _setCursor(cursor: string): void {
		if (cursor !== this._cursor) {
			this._cursor = cursor;
			this._props.canvas.style.cursor = cursor;
		}
	}
}
