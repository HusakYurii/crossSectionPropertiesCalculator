import { findJointAt } from '@packages-diagram-loads/store/fbdStore';
import { AbstractToolStrategy } from './AbstractToolStrategy';
import type { ToolContext } from './AbstractToolStrategy.types';

/**
 * The Joint tool: a click on empty space adds a joint on the work plane, snapped to the grid. In the free view that is
 * the view plane through the orbit target, so a joint can be placed off the floor. A see-through joint with its X, Y, Z
 * follows the pointer where a click would place one.
 */
export class JointTool extends AbstractToolStrategy {
	readonly id = 'joint';
	readonly cursor = 'crosshair';

	/** adds a joint under the click, or selects the one already there; does nothing when the ray misses the plane */
	onEmptyClick(ctx: ToolContext, clientX: number, clientY: number): void {
		const point = ctx.pickOnWorkPlane(clientX, clientY);
		if (!point) {
			return;
		}
		// the new joint stands where the preview was
		ctx.overlays.setCursorPoint(null);
		const existing = findJointAt(ctx.store, point);
		if (existing !== null) {
			ctx.actions.select({ kind: 'joint', id: existing });
			return;
		}
		const id = ctx.actions.addJoint({ x: point.x, y: point.y, z: point.z });
		ctx.actions.select({ kind: 'joint', id });
		ctx.commit();
	}

	/** the preview follows the pointer over empty space; over a joint or a bar a click selects, so it hides */
	override onPointerMove(ctx: ToolContext, clientX: number, clientY: number): void {
		ctx.overlays.setCursorPoint(ctx.session.hover ? null : ctx.pickOnWorkPlane(clientX, clientY));
	}

	override deactivate(ctx: ToolContext): void {
		ctx.overlays.setCursorPoint(null);
	}
}
