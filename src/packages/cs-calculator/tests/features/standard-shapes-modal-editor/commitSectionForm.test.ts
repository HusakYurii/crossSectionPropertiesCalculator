import { beforeEach, describe, expect, it } from 'vitest';
import { commitSectionForm } from '@packages-cs-calculator/features/standard-shapes-modal-editor/commitSectionForm';
import type { SectionFormResult } from '@packages-cs-calculator/features/standard-shapes-modal-editor/sectionForm.types';
import type { CSCalculator } from '@packages-cs-calculator/store/createCSCalculator.types';
import { addShape, keys, makeMesh, makePolygon, makeProperties, rectGeometry, resetProject } from '../../store/helpers';

const makeResult = (overrides: Partial<SectionFormResult> = {}): SectionFormResult => ({
	geometry: rectGeometry(),
	crossSectionProperties: makeProperties(5000),
	crossSectionPolygon: makePolygon(),
	...overrides,
});

let calc: CSCalculator;
beforeEach(() => {
	calc = resetProject();
});

describe('commitSectionForm', () => {
	it('a new shape gets every group, position 0:0 and one undo step', () => {
		const uid = commitSectionForm(calc, { uid: null, name: 'New', result: makeResult({ crossSectionMesh: makeMesh() }), showRotation: false });
		expect(keys(calc)).toEqual([uid]);
		expect(calc.store.geometryExtra[uid]).toEqual({ name: 'New', position: { x: 0, y: 0 } });
		expect(calc.store.geometry[uid].type).toBe('RECTANGLE');
		expect(calc.store.crossSectionProperties[uid].A).toBe(5000);
		expect(calc.store.crossSectionPolygon[uid]).toHaveLength(4);
		expect(calc.store.crossSectionMesh[uid]).toHaveLength(1);
		calc.history.undo();
		expect(keys(calc)).toEqual([]);
		expect(calc.history.canUndo.value).toBe(false);
	});

	it('an existing shape is renamed and updated, in one step', () => {
		addShape(calc, 'a', { name: 'Old' });
		const uid = commitSectionForm(calc, {
			uid: 'a',
			name: 'Renamed',
			result: makeResult({ geometry: { ...rectGeometry(), w: 70 } as never, crossSectionProperties: makeProperties(7000) }),
			showRotation: false,
		});
		expect(uid).toBe('a');
		expect(calc.store.geometryExtra.a.name).toBe('Renamed');
		expect((calc.store.geometry.a as any).w).toBe(70);
		expect(calc.store.crossSectionProperties.a.A).toBe(7000);
		calc.history.undo();
		expect(calc.store.geometryExtra.a.name).toBe('Old');
		expect((calc.store.geometry.a as any).w).toBe(50);
		calc.history.undo();
		expect(keys(calc)).toEqual([]);
	});

	it('removes an old mesh when the result has none', () => {
		addShape(calc, 'a', { mesh: makeMesh() });
		expect(calc.store.crossSectionMesh.a).toBeDefined();
		commitSectionForm(calc, { uid: 'a', name: 'x', result: makeResult(), showRotation: false });
		expect(calc.store.crossSectionMesh.a).toBeUndefined();
		commitSectionForm(calc, { uid: 'a', name: 'x', result: makeResult({ crossSectionMesh: [] }), showRotation: false });
		expect(calc.store.crossSectionMesh.a).toBeUndefined();
	});

	it('saves showRotation', () => {
		const uid = commitSectionForm(calc, { uid: null, name: 'R', result: makeResult(), showRotation: true });
		expect(calc.session.showRotationFor[uid]).toBe(true);
		commitSectionForm(calc, { uid, name: 'R', result: makeResult(), showRotation: false });
		expect(calc.session.showRotationFor[uid]).toBeUndefined();
	});
});
