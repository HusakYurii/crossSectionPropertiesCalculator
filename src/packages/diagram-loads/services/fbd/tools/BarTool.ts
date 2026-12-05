import { Vector3 } from 'three';
import { findBar } from '@packages-diagram-loads/store/fbdStore';
import type { JointUID } from '@packages-diagram-loads/store/fbdStore.types';
import type { ElementRef } from '@packages-diagram-loads/store/createSessionState.types';
import { AbstractToolStrategy } from './AbstractToolStrategy';
import type { ToolContext } from './AbstractToolStrategy.types';

const _start = new Vector3();
const _end = new Vector3();

/** The Bar tool: click joint A, then joint B, and a bar connects them. The pending start lives in session.pendingBarStart */
export class BarTool extends AbstractToolStrategy {
	readonly id = 'bar';
	readonly cursor = 'crosshair';

	/** a joint starts, cancels or finishes a bar; a bar is only selected */
	onElementClick(ctx: ToolContext, hit: ElementRef): void {
		const { actions, session, store } = ctx;
		if (hit.kind === 'bar') {
			actions.select(hit);
			return;
		}
		const start = session.pendingBarStart;
		if (start === null) {
			actions.setPendingBarStart(hit.id);
			actions.select(hit);
			ctx.overlays.setRubberBand(null); // drawn from the next pointer move
			return;
		}
		if (start === hit.id) {
			this._clearPending(ctx);
			actions.select(hit);
			return;
		}
		const barId = actions.addBar(start, hit.id);
		if (barId === null) {
			const existing = findBar(store, start, hit.id);
			actions.select(existing === null ? null : { kind: 'bar', id: existing });
		} else {
			actions.select({ kind: 'bar', id: barId });
			ctx.commit();
		}
		this._clearPending(ctx);
	}

	/** cancels a pending start and leaves the selection alone; without one, clears the selection */
	onEmptyClick(ctx: ToolContext, clientX: number, clientY: number): void {
		if (ctx.session.pendingBarStart === null) {
			super.onEmptyClick(ctx, clientX, clientY);
			return;
		}
		this._clearPending(ctx);
	}

	/** the rubber band follows the cursor on the work plane, or a hovered joint */
	onPointerMove(ctx: ToolContext, clientX: number, clientY: number): void {
		const start = ctx.session.pendingBarStart;
		if (start === null) {
			// the start may have been deleted or undone away since the band was drawn
			ctx.overlays.setRubberBand(null);
			return;
		}
		const hover = ctx.session.hover;
		const hovered = hover?.kind === 'joint' && hover.id in ctx.store.joints ? hover.id : null;
		this._showBand(ctx, start, hovered, clientX, clientY);
	}

	/** with a pending start: clears it and consumes the key */
	onEscape(ctx: ToolContext): boolean {
		if (ctx.session.pendingBarStart === null) {
			return false;
		}
		this._clearPending(ctx);
		return true;
	}

	deactivate(ctx: ToolContext): void {
		this._clearPending(ctx);
	}

	private _clearPending(ctx: ToolContext): void {
		ctx.actions.setPendingBarStart(null);
		ctx.overlays.setRubberBand(null);
	}

	/** draws the band from the start joint to the joint `snapTo`, or else to the pointer; hides it when there is no end or the start is gone */
	private _showBand(ctx: ToolContext, start: JointUID, snapTo: JointUID | null, clientX?: number, clientY?: number): void {
		const from = ctx.store.joints[start];
		if (!from) {
			ctx.overlays.setRubberBand(null);
			return;
		}
		let end: Vector3 | null = null;
		if (snapTo !== null) {
			const joint = ctx.store.joints[snapTo];
			end = _end.set(joint.x, joint.y, joint.z);
		} else if (clientX !== undefined && clientY !== undefined) {
			end = ctx.pickOnWorkPlane(clientX, clientY);
		}
		if (!end) {
			ctx.overlays.setRubberBand(null);
			return;
		}
		ctx.overlays.setRubberBand(_start.set(from.x, from.y, from.z), end);
	}
}
