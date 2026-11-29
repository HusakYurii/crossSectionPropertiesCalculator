import type { Geometry } from '@packages-cs-calculator/shapes/types/common.types';
import type { OSectionGeometry, OSectionHollowGeometry } from '@packages-cs-calculator/shapes/types/OSection.types';
import type { RectangleGeometry } from '@packages-cs-calculator/shapes/types/RectSection.types';
import type { CrossSectionProperties } from '@packages-cs-calculator/types/sectionProperties';
import type { Point } from '@packages-cs-calculator/types/geometry';
import type { Triangle } from '@packages-cs-calculator/types/mesh';
import { EMPTY_CROSS_SECTION_PROPERTIES } from '@packages-cs-calculator/types/sectionProperties';
import { createCSCalculator } from '@packages-cs-calculator/store/createCSCalculator';
import type { CSCalculator } from '@packages-cs-calculator/store/createCSCalculator.types';

/** A fresh empty calculator instance (its own store, session and history); every test starts from one */
export const resetProject = (): CSCalculator => createCSCalculator({ id: 'test', name: 'Test' });

// the defaults of the forms' getDefault()
export const rectGeometry = (): RectangleGeometry => ({ type: 'RECTANGLE', isNegative: false, rotation: 0, w: 50, h: 100, r: 4 });
export const hollowTubeGeometry = (): OSectionHollowGeometry => ({ type: 'HOLLOW_TUBE', isNegative: false, rotation: 0, d1: 30, d2: 20 });
export const solidTubeGeometry = (): OSectionGeometry => ({ type: 'TUBE', isNegative: false, rotation: 0, d1: 30 });

export const makeProperties = (A: number): CrossSectionProperties => ({ ...EMPTY_CROSS_SECTION_PROPERTIES, A });
export const makePolygon = (w = 50, h = 100): Point[] => [{ x: 0, y: 0 }, { x: 0, y: h }, { x: w, y: h }, { x: w, y: 0 }];
export const makeMesh = (): Triangle[] => [[{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }] as unknown as Triangle];

type AddShapeOptions = {
	name?: string;
	geometry?: Geometry;
	position?: Point;
	showRotation?: boolean;
	mesh?: Triangle[];
	commit?: boolean;
};

/** Adds a shape through the store functions (the way the section editor does) and by default commits one history step */
export const addShape = (calc: CSCalculator, uid: string, options: AddShapeOptions = {}) => {
	calc.actions.addGeometryExtraData({ uid, data: { name: options.name ?? `Shape ${uid}`, position: options.position ?? { x: 0, y: 0 } } });
	calc.actions.addGeometryData({ uid, data: options.geometry ?? rectGeometry() });
	calc.actions.addCrossSectionPolygon({ uid, data: makePolygon() });
	calc.actions.addCrossSectionProperties({ uid, data: makeProperties(5000) });
	if (options.mesh) {
		calc.actions.setCrossSectionMesh({ uid, data: options.mesh });
	}
	if (options.showRotation) {
		calc.actions.setShowRotation(uid, true);
	}
	if (options.commit !== false) {
		calc.history.commit();
	}
};

export const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value));

export const keys = (calc: CSCalculator) => Object.keys(calc.store.geometry);
