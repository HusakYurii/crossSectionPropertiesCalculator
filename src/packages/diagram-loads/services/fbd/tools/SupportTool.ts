import { getSupportAt } from '@packages-diagram-loads/store/fbdStore';
import type { ElementRef } from '@packages-diagram-loads/store/createSessionState.types';
import { AbstractToolStrategy } from './AbstractToolStrategy';
import type { ToolContext } from './AbstractToolStrategy.types';

/** The Support tool: a click on a joint attaches the support type of the session to it, replacing another type */
export class SupportTool extends AbstractToolStrategy {
	readonly id = 'support';
	readonly cursor = 'crosshair';

	/** a joint gets the support (one undo step, none when it already has it); a bar is only selected */
	onElementClick(ctx: ToolContext, hit: ElementRef): void {
		if (hit.kind === 'joint') {
			const existing = getSupportAt(ctx.store, hit.id);
			if (existing?.[1].type !== ctx.session.supportType) {
				ctx.actions.setSupport(hit.id, ctx.session.supportType);
				ctx.actions.select(hit);
				ctx.commit();
				return;
			}
		}
		ctx.actions.select(hit);
	}
}
