import type { ElementRef } from '@packages-diagram-loads/store/createSessionState.types';
import type { ToolContext, ToolStrategy } from './AbstractToolStrategy.types';

/** The defaults every tool starts from; a tool overrides only what it changes */
export abstract class AbstractToolStrategy implements ToolStrategy {
	abstract readonly id: ToolStrategy['id'];
	readonly cursor?: string;

	onEmptyClick(ctx: ToolContext, _clientX: number, _clientY: number): void {
		ctx.actions.select(null);
	}

	onElementClick(ctx: ToolContext, hit: ElementRef): void {
		ctx.actions.select(hit);
	}

	onPointerMove(_ctx: ToolContext, _clientX: number, _clientY: number): void {}

	onEscape(_ctx: ToolContext): boolean {
		return false;
	}

	activate(_ctx: ToolContext): void {}

	deactivate(_ctx: ToolContext): void {}
}

/** No tool: a click only selects, or clears the selection */
export class NavigationTool extends AbstractToolStrategy {
	readonly id = 'navigation';
}
