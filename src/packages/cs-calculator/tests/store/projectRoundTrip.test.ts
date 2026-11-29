import { beforeEach, describe, expect, it } from 'vitest';
import type { CSCalculator } from '@packages-cs-calculator/store/createCSCalculator.types';
import { EMPTY_PROJECT, buildProjectFile } from '@packages-cs-calculator/store/persistence/storeDataExporter';
import { importExampleProject, importStoreData, loadProjectData } from '@packages-cs-calculator/store/persistence/storeDataImporter';
import { addShape, hollowTubeGeometry, makeMesh, plain, resetProject } from './helpers';

let calc: CSCalculator;
beforeEach(() => {
	calc = resetProject();
});

describe('project round-trip', () => {
	it('build, serialise and load gives the same store and session, and no history', () => {
		addShape(calc, 'a', { name: 'One', position: { x: 3, y: 4 }, showRotation: true, mesh: makeMesh() });
		addShape(calc, 'b', { name: 'Two', geometry: hollowTubeGeometry() });
		calc.actions.setDimensionLabelOffset('a', 'x', 11);
		calc.actions.setDimensionLabelOffset('b', 'xAlong', 0);
		calc.actions.setCompositeLabelOffset('y', -4);
		calc.history.commit();
		expect(calc.history.canUndo.value).toBe(true);

		const file = JSON.parse(JSON.stringify(buildProjectFile(calc)));
		const storeBefore = plain(calc.store);
		const sessionBefore = plain(buildProjectFile(calc).appSessionState);

		calc = resetProject();
		expect(Object.keys(calc.store.geometry)).toEqual([]);
		expect(loadProjectData(calc, file)).toBe('ok');

		expect(plain(calc.store)).toEqual(storeBefore);
		expect(plain(buildProjectFile(calc).appSessionState)).toEqual(sessionBefore);
		expect(Object.keys(calc.store.geometry)).toEqual(['a', 'b']);
		expect(calc.history.canUndo.value).toBe(false);
		expect(calc.history.canRedo.value).toBe(false);
		expect(calc.history.undo()).toBe(false);
	});

	it('a wrong meta.source is invalid, keeps the store and the history', () => {
		addShape(calc, 'a');
		const before = plain(calc.store);
		const bad = { ...JSON.parse(JSON.stringify(buildProjectFile(calc))), meta: { source: 'other', version: 1 } };
		expect(loadProjectData(calc, bad)).toBe('invalid');
		expect(loadProjectData(calc, null)).toBe('invalid');
		expect(plain(calc.store)).toEqual(before);
		expect(calc.history.canUndo.value).toBe(true);
	});

	it('drops a zero x/y and a non-finite label offset on load', () => {
		const file = JSON.parse(JSON.stringify(buildProjectFile(calc)));
		file.appSessionState.dimensionLabelOffsets = {
			a: { x: 0, y: 5, xAlong: 0, yAlong: 'nope' },
			b: { x: 0, y: Infinity },
			c: { x: 1 },
		};
		file.appSessionState.compositeLabelOffsets = { x: 0, y: 2, xAlong: null };
		expect(loadProjectData(calc, file)).toBe('ok');
		expect(calc.session.dimensionLabelOffsets).toEqual({ a: { y: 5, xAlong: 0 }, c: { x: 1 } });
		expect(plain(calc.session.compositeLabelOffsets)).toEqual({ y: 2 });
	});

	it('reports import results', async () => {
		expect(await importStoreData(calc, undefined)).toBe('no-file');
		expect(await importStoreData(calc, new File(['{'], 'a.json'))).toBe('parse-error');
		expect(await importExampleProject(calc, () => Promise.reject(new Error('x')))).toBe('load-failed');
		expect(await importStoreData(calc, new File(['{"meta":{"source":"x"}}'], 'a.json'))).toBe('invalid');
		expect(await importStoreData(calc, new File([JSON.stringify(buildProjectFile(calc))], 'a.json'))).toBe('ok');
		expect(await importExampleProject(calc, async () => structuredClone(EMPTY_PROJECT))).toBe('ok');
	});
});
