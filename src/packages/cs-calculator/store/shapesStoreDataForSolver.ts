import type { RemappedDataForSolver } from '@packages-cs-calculator/solvers';
import type { Store } from './store';

/** shapes with all four records, in store (left panel) order: the same filter solve(store) used */
export const remapShapesStoreDataForSolver = (s: Store): RemappedDataForSolver[] => Object.keys(s.geometry).flatMap((uid) => {
	const properties = s.crossSectionProperties[uid];
	const position = s.geometryExtra[uid]?.position;
	const polygon = s.crossSectionPolygon[uid];
	if (!properties || !position || !polygon) {
		return [];
	}
	return [{ geometry: s.geometry[uid], properties, position, polygon }];
});
