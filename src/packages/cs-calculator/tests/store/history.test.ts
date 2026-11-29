import { beforeEach, describe, expect, it } from 'vitest';
import { captureShape } from '@packages-cs-calculator/store/shapeRecord';
import type { CSCalculator } from '@packages-cs-calculator/store/createCSCalculator.types';
import { addShape, hollowTubeGeometry, keys, makeMesh, plain, resetProject, solidTubeGeometry } from './helpers';

let calc: CSCalculator;

const removeShape = (uid: string) => {
	calc.actions.removeGeometryData(uid);
	calc.actions.removeGeometryExtraData(uid);
	calc.actions.removeCrossSectionProperties(uid);
	calc.actions.removeCrossSectionPolygon(uid);
};

beforeEach(() => {
	calc = resetProject();
});

describe('history: add', () => {
	it('undo removes every group of the shape, redo restores an identical record', () => {
		addShape(calc, 'a', { showRotation: true, mesh: makeMesh() });
		calc.actions.setDimensionLabelOffset('a', 'x', 12);
		expect(calc.history.commit()).toBe(true);
		const before = plain(captureShape(calc, 'a'));
		expect(before.showRotation).toBe(true);
		expect(before.labelOffsets).toEqual({ x: 12 });

		expect(calc.history.undo()).toBe(true); // label offset only
		expect(calc.session.dimensionLabelOffsets.a).toBeUndefined();
		expect(calc.history.undo()).toBe(true); // the shape itself
		expect(calc.store.geometry.a).toBeUndefined();
		expect(calc.store.geometryExtra.a).toBeUndefined();
		expect(calc.store.crossSectionProperties.a).toBeUndefined();
		expect(calc.store.crossSectionPolygon.a).toBeUndefined();
		expect(calc.store.crossSectionMesh.a).toBeUndefined();
		expect(calc.session.showRotationFor.a).toBeUndefined();
		expect(calc.session.dimensionLabelOffsets.a).toBeUndefined();
		expect(calc.history.canUndo.value).toBe(false);
		expect(calc.history.canRedo.value).toBe(true);

		calc.history.redo();
		calc.history.redo();
		expect(plain(captureShape(calc, 'a'))).toEqual(before);
		expect(calc.history.canRedo.value).toBe(false);
	});
});

describe('history: edit', () => {
	it('undoes and redoes a data edit', () => {
		addShape(calc, 'a');
		calc.actions.updateGeometryData({ uid: 'a', data: { ...calc.store.geometry.a, w: 80 } as never });
		calc.history.commit();
		expect((calc.store.geometry.a as any).w).toBe(80);
		calc.history.undo();
		expect((calc.store.geometry.a as any).w).toBe(50);
		calc.history.redo();
		expect((calc.store.geometry.a as any).w).toBe(80);
	});

	it('undoes a kind change (hollow to solid tube)', () => {
		addShape(calc, 'a', { geometry: hollowTubeGeometry() });
		const hatch = calc.store.geometry.a.hatchAngle;
		calc.actions.updateGeometryData({ uid: 'a', data: { ...solidTubeGeometry() } });
		calc.history.commit();
		expect(calc.store.geometry.a.type).toBe('TUBE');
		expect('d2' in calc.store.geometry.a).toBe(false);
		calc.history.undo();
		expect(calc.store.geometry.a.type).toBe('HOLLOW_TUBE');
		expect((calc.store.geometry.a as any).d2).toBe(20);
		expect(calc.store.geometry.a.hatchAngle).toBe(hatch);
		calc.history.redo();
		expect(calc.store.geometry.a.type).toBe('TUBE');
		expect('d2' in calc.store.geometry.a).toBe(false);
	});
});

describe('history: delete, reorder, move', () => {
	it('undoes a delete', () => {
		addShape(calc, 'a');
		const before = plain(captureShape(calc, 'a'));
		removeShape('a');
		calc.history.commit();
		expect(keys(calc)).toEqual([]);
		calc.history.undo();
		expect(plain(captureShape(calc, 'a'))).toEqual(before);
	});

	it('restores the key order on undo and redo of a reorder', () => {
		addShape(calc, 'a');
		addShape(calc, 'b');
		addShape(calc, 'c');
		calc.actions.setGeometryOrder(['c', 'a', 'b']);
		expect(calc.history.commit()).toBe(true);
		expect(keys(calc)).toEqual(['c', 'a', 'b']);
		calc.history.undo();
		expect(keys(calc)).toEqual(['a', 'b', 'c']);
		calc.history.redo();
		expect(keys(calc)).toEqual(['c', 'a', 'b']);
	});

	it('undoes a move and a label offset', () => {
		addShape(calc, 'a');
		calc.actions.updateGeometryExtraData({ uid: 'a', data: { position: { x: 30, y: 40 } } });
		calc.history.commit();
		calc.actions.setDimensionLabelOffset('a', 'y', 7);
		calc.history.commit();
		calc.history.undo();
		expect(calc.session.dimensionLabelOffsets.a).toBeUndefined();
		calc.history.undo();
		expect(calc.store.geometryExtra.a.position).toEqual({ x: 0, y: 0 });
		calc.history.redo();
		expect(calc.store.geometryExtra.a.position).toEqual({ x: 30, y: 40 });
	});
});

describe('history: stacks', () => {
	it('a commit with no difference returns false and adds no step', () => {
		addShape(calc, 'a');
		expect(calc.history.commit()).toBe(false);
		calc.history.undo();
		expect(calc.history.canUndo.value).toBe(false);
	});

	it('a new commit clears redo', () => {
		addShape(calc, 'a');
		addShape(calc, 'b');
		calc.history.undo();
		expect(calc.history.canRedo.value).toBe(true);
		addShape(calc, 'c');
		expect(calc.history.canRedo.value).toBe(false);
		expect(calc.history.redo()).toBe(false);
	});

	it('keeps only 100 steps', () => {
		for (let i = 0; i < 101; i++) {
			addShape(calc, `s${i}`);
		}
		let undone = 0;
		while (calc.history.undo()) {
			undone++;
		}
		expect(undone).toBe(100);
		expect(keys(calc)).toEqual(['s0']);
	});

	it('an undo that removes the selected or hovered shape clears them', () => {
		addShape(calc, 'a');
		addShape(calc, 'b');
		calc.actions.setSelectedShapeID('b');
		calc.actions.setHoveredShapeID('b');
		calc.history.undo();
		expect(calc.session.currentSelectedShapeID).toBeNull();
		expect(calc.session.currentHoveredShapeID).toBeNull();
	});

	it('keeps the selection when the selected shape survives', () => {
		addShape(calc, 'a');
		addShape(calc, 'b');
		calc.actions.setSelectedShapeID('a');
		calc.history.undo();
		expect(calc.session.currentSelectedShapeID).toBe('a');
	});

	it('onBeforeCommit runs before undo, and its edit becomes part of the undone step', () => {
		addShape(calc, 'a');
		let calls = 0;
		const off = calc.history.onBeforeCommit(() => {
			calls++;
			calc.actions.updateGeometryExtraData({ uid: 'a', data: { name: 'pending' } });
		});
		calc.history.undo(); // settles the pending name as a step, then undoes that step
		off();
		expect(calls).toBe(1);
		expect(calc.store.geometryExtra.a.name).toBe('Shape a');
		expect(calc.history.canRedo.value).toBe(true);
		calc.history.redo();
		expect(calc.store.geometryExtra.a.name).toBe('pending');
	});
});

describe('history: blocked', () => {
	it('a registered blocker blocks undo and redo and keeps the stacks', () => {
		addShape(calc, 'a');
		addShape(calc, 'b');
		calc.history.undo();
		const remove = calc.history.addBlocker(() => true);
		expect(calc.history.isBlocked()).toBe(true);
		expect(calc.history.undo()).toBe(false);
		expect(calc.history.redo()).toBe(false);
		expect(keys(calc)).toEqual(['a']);
		expect(calc.history.canUndo.value).toBe(true);
		expect(calc.history.canRedo.value).toBe(true);
		remove();
		expect(calc.history.isBlocked()).toBe(false);
		expect(calc.history.redo()).toBe(true);
		expect(keys(calc)).toEqual(['a', 'b']);
	});

	it('every blocker counts, and removing one leaves the others', () => {
		let a = true;
		let b = false;
		const removeA = calc.history.addBlocker(() => a);
		const removeB = calc.history.addBlocker(() => b);
		expect(calc.history.isBlocked()).toBe(true);
		a = false;
		expect(calc.history.isBlocked()).toBe(false);
		b = true;
		expect(calc.history.isBlocked()).toBe(true);
		removeB();
		expect(calc.history.isBlocked()).toBe(false);
		removeA();
	});
});
