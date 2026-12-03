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

	it('has an empty history', () => {
		const { history } = createCalculator({ id: 'a' });
		expect(history.canUndo.value).toBe(false);
		expect(history.canRedo.value).toBe(false);
		expect(history.undo()).toBe(false);
		expect(history.redo()).toBe(false);
	});
});
