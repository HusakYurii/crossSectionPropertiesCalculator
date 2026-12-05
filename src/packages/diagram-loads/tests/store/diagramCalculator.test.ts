import { describe, expect, it } from 'vitest';
import { createCalculator } from '@packages-diagram-loads/store/createCalculator';

describe('diagram calculator', () => {
	it('starts in free orbit', () => {
		expect(createCalculator({ id: 'a' }).session.view).toEqual({ side: 'mixed', reversed: false });
	});

	it('stores the view, and never a reversed mixed', () => {
		const calc = createCalculator({ id: 'a' });
		calc.actions.setView('top', true);
		expect(calc.session.view).toEqual({ side: 'top', reversed: true });
		calc.actions.setView('mixed', true);
		expect(calc.session.view).toEqual({ side: 'mixed', reversed: false });
	});

	it('does not share a session between instances', () => {
		const a = createCalculator({ id: 'a' });
		const b = createCalculator({ id: 'b' });
		a.actions.setView('front');
		expect(b.session.view.side).toBe('mixed');
	});

	it('does not share a store between instances', () => {
		const a = createCalculator({ id: 'a' });
		const b = createCalculator({ id: 'b' });
		a.actions.addJoint({ x: 0, y: 0, z: 0 });
		expect(Object.keys(b.store.joints)).toHaveLength(0);
	});

	it('has the editor session defaults', () => {
		expect(createCalculator({ id: 'a' }).session).toEqual({
			view: { side: 'mixed', reversed: false },
			activeTool: null,
			supportType: 'pinned',
			selection: null,
			hover: null,
			pendingBarStart: null,
		});
	});

	it('toggleTool on the same tool turns it off, another tool switches', () => {
		const { session, actions } = createCalculator({ id: 'a' });
		actions.toggleTool('bar');
		expect(session.activeTool).toBe('bar');
		actions.toggleTool('joint');
		expect(session.activeTool).toBe('joint');
		actions.toggleTool('joint');
		expect(session.activeTool).toBeNull();
	});

	it('setActiveTool clears the pending bar start', () => {
		const { session, actions } = createCalculator({ id: 'a' });
		actions.setPendingBarStart('x');
		actions.setActiveTool('bar');
		expect(session.pendingBarStart).toBeNull();
	});

	it('has an empty history', () => {
		const { history } = createCalculator({ id: 'a' });
		expect(history.canUndo.value).toBe(false);
		expect(history.canRedo.value).toBe(false);
		expect(history.undo()).toBe(false);
		expect(history.redo()).toBe(false);
	});
});
