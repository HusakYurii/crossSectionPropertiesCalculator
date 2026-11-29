import { beforeEach, describe, expect, it } from 'vitest';
import type { CSCalculator } from '@packages-cs-calculator/store/createCSCalculator.types';
import { copySelectedShape, duplicateSelectedShape, hasClipboard, pasteShape } from '@packages-cs-calculator/store/shapeClipboard';
import { addShape, keys, resetProject } from './helpers';

let calc: CSCalculator;

beforeEach(() => {
	calc = resetProject();
	addShape(calc, 'a', { name: 'Beam', position: { x: 5, y: 6 }, showRotation: true });
	calc.actions.setDimensionLabelOffset('a', 'x', 9);
	calc.history.commit();
	calc.actions.setSelectedShapeID('a');
});

describe('shapeClipboard', () => {
	it('copy then paste gives a new shape, offset +10 then +20, with an opposite hatch and one undo step', () => {
		expect(copySelectedShape(calc)).toBe(true);
		expect(hasClipboard.value).toBe(true);

		expect(pasteShape(calc)).toBe(true);
		expect(keys(calc)).toHaveLength(2);
		const uid1 = keys(calc)[1];
		expect(uid1).not.toBe('a');
		expect(calc.store.geometryExtra[uid1].name).toBe('Beam copy');
		expect(calc.store.geometryExtra[uid1].position).toEqual({ x: 15, y: 16 });
		expect(calc.store.geometry[uid1].hatchAngle).not.toBe(calc.store.geometry.a.hatchAngle);
		expect(calc.session.showRotationFor[uid1]).toBe(true);
		expect(calc.session.dimensionLabelOffsets[uid1]).toEqual({ x: 9 });
		expect(calc.session.currentSelectedShapeID).toBe(uid1);

		expect(pasteShape(calc)).toBe(true);
		const uid2 = keys(calc)[2];
		expect(calc.store.geometryExtra[uid2].position).toEqual({ x: 25, y: 26 });

		calc.history.undo();
		expect(keys(calc)).toEqual(['a', uid1]);
		calc.history.undo();
		expect(keys(calc)).toEqual(['a']);
	});

	it('editing the original after copy does not change the paste', () => {
		copySelectedShape(calc);
		calc.actions.updateGeometryExtraData({ uid: 'a', data: { name: 'Changed', position: { x: 100, y: 100 } } });
		(calc.store.geometry.a as any).w = 999;
		calc.history.commit();
		pasteShape(calc);
		const uid = keys(calc)[1];
		expect(calc.store.geometryExtra[uid].name).toBe('Beam copy');
		expect(calc.store.geometryExtra[uid].position).toEqual({ x: 15, y: 16 });
		expect((calc.store.geometry[uid] as any).w).toBe(50);
	});

	it('duplicate adds a copy and leaves the clipboard alone', () => {
		copySelectedShape(calc);
		calc.actions.setSelectedShapeID('a');
		expect(duplicateSelectedShape(calc)).toBe(true);
		const dup = keys(calc)[1];
		expect(calc.store.geometryExtra[dup].position).toEqual({ x: 15, y: 16 });
		// the clipboard still holds the first copy, its paste counter was not advanced
		calc.actions.updateGeometryExtraData({ uid: 'a', data: { name: 'Other' } });
		calc.history.commit();
		expect(pasteShape(calc)).toBe(true);
		expect(calc.store.geometryExtra[keys(calc)[2]].name).toBe('Beam copy');
		expect(calc.store.geometryExtra[keys(calc)[2]].position).toEqual({ x: 15, y: 16 });
		calc.history.undo(); // paste
		calc.history.undo(); // rename
		calc.history.undo(); // duplicate
		expect(keys(calc)).toEqual(['a']);
	});

	it('paste and duplicate return false while blocked', () => {
		copySelectedShape(calc);
		const remove = calc.history.addBlocker(() => true);
		expect(pasteShape(calc)).toBe(false);
		expect(duplicateSelectedShape(calc)).toBe(false);
		expect(keys(calc)).toEqual(['a']);
		remove();
		expect(pasteShape(calc)).toBe(true);
	});

	it('copy and duplicate need a selected shape', () => {
		calc.actions.setSelectedShapeID(null);
		expect(copySelectedShape(calc)).toBe(false);
		expect(duplicateSelectedShape(calc)).toBe(false);
	});
});
