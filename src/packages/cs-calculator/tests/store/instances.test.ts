import { describe, expect, it } from 'vitest';
import { createCSCalculator } from '@packages-cs-calculator/store/createCSCalculator';
import { buildProjectFile } from '@packages-cs-calculator/store/persistence/storeDataExporter';
import { loadProjectData } from '@packages-cs-calculator/store/persistence/storeDataImporter';
import { copySelectedShape, pasteShape } from '@packages-cs-calculator/store/shapeClipboard';
import { addShape, keys, plain, resetProject } from './helpers';

describe('calculator instances', () => {
	it('two instances share no geometry, session or history stacks', () => {
		const a = createCSCalculator({ id: 'a', name: 'A' });
		const b = createCSCalculator({ id: 'b', name: 'B' });
		addShape(a, 'one', { name: 'Only in A' });
		a.actions.setSelectedShapeID('one');
		a.actions.setShowHatching(false);
		a.actions.setSnappingEnabled(false);

		expect(keys(a)).toEqual(['one']);
		expect(keys(b)).toEqual([]);
		expect(Object.keys(b.store.geometryExtra)).toEqual([]);
		expect(b.session.currentSelectedShapeID).toBeNull();
		expect(b.session.showHatching).toBe(true);
		expect(b.session.snapping.enabled).toBe(true);
		expect(b.session.redrawId).toBe(0);
		expect(a.history).not.toBe(b.history);
		expect(a.history.canUndo.value).toBe(true);
		expect(b.history.canUndo.value).toBe(false);
		expect(a.events).not.toBe(b.events);
		expect(a.ui.sectionModal).not.toBe(b.ui.sectionModal);
	});

	it('each instance has its own hatch-angle counter', () => {
		const a = createCSCalculator({ id: 'a', name: 'A' });
		const b = createCSCalculator({ id: 'b', name: 'B' });
		addShape(a, 'a1');
		addShape(a, 'a2');
		addShape(a, 'a3');
		addShape(b, 'b1');
		expect(a.store.geometry.a1.hatchAngle).toBe(45);
		expect(a.store.geometry.a2.hatchAngle).toBe(135);
		expect(a.store.geometry.a3.hatchAngle).toBe(45);
		// B was not advanced by the shapes of A: its first shape is the first hatch again
		expect(b.store.geometry.b1.hatchAngle).toBe(45);
	});

	it('undo in A does not touch B', () => {
		const a = createCSCalculator({ id: 'a', name: 'A' });
		const b = createCSCalculator({ id: 'b', name: 'B' });
		addShape(a, 'a1');
		addShape(b, 'b1');
		addShape(b, 'b2');

		expect(a.history.undo()).toBe(true);
		expect(keys(a)).toEqual([]);
		expect(keys(b)).toEqual(['b1', 'b2']);
		expect(b.history.canUndo.value).toBe(true);
		expect(b.history.canRedo.value).toBe(false);

		expect(b.history.undo()).toBe(true);
		expect(keys(b)).toEqual(['b1']);
		expect(a.history.canRedo.value).toBe(true);
		expect(keys(a)).toEqual([]);
	});

	it('a shape copied in A pastes into B with a new uid', () => {
		const a = createCSCalculator({ id: 'a', name: 'A' });
		const b = createCSCalculator({ id: 'b', name: 'B' });
		addShape(a, 'src', { name: 'Beam', position: { x: 5, y: 6 } });
		a.actions.setSelectedShapeID('src');

		expect(copySelectedShape(a)).toBe(true);
		expect(pasteShape(b)).toBe(true);

		expect(keys(a)).toEqual(['src']);
		expect(keys(b)).toHaveLength(1);
		const [uid] = keys(b);
		expect(uid).not.toBe('src');
		expect(b.store.geometryExtra[uid].name).toBe('Beam copy');
		expect(b.session.currentSelectedShapeID).toBe(uid);
		// the paste is one undo step of B only
		expect(b.history.canUndo.value).toBe(true);
		expect(a.history.undo()).toBe(true);
		expect(keys(b)).toEqual([uid]);
	});

	it('loadProjectData into A leaves B untouched', () => {
		const a = createCSCalculator({ id: 'a', name: 'A' });
		const b = createCSCalculator({ id: 'b', name: 'B' });
		const source = resetProject();
		addShape(source, 'x', { name: 'Loaded', showRotation: true });
		const file = JSON.parse(JSON.stringify(buildProjectFile(source)));
		addShape(b, 'keep');
		const bBefore = plain(b.store);
		const bSessionBefore = plain(buildProjectFile(b).appSessionState);
		const bRedraw = b.session.redrawId;

		expect(loadProjectData(a, file)).toBe('ok');

		expect(keys(a)).toEqual(['x']);
		expect(a.history.canUndo.value).toBe(false);
		expect(plain(b.store)).toEqual(bBefore);
		expect(plain(buildProjectFile(b).appSessionState)).toEqual(bSessionBefore);
		expect(b.session.redrawId).toBe(bRedraw);
		expect(b.history.canUndo.value).toBe(true);
	});

	it('a project given to createCSCalculator is loaded with an empty history', () => {
		const source = resetProject();
		addShape(source, 'x');
		const file = JSON.parse(JSON.stringify(buildProjectFile(source)));
		const calc = createCSCalculator({ id: 'c', name: 'C', project: file });
		expect(keys(calc)).toEqual(['x']);
		expect(calc.history.canUndo.value).toBe(false);
	});
});
