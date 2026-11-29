import type { Triangle } from '@packages-cs-calculator/types/mesh';
import { getUID } from '@packages-cs-calculator/store/store';
import type { CSCalculator } from '@packages-cs-calculator/store/createCSCalculator.types';
import type { SectionFormResult } from './sectionForm.types';

/** an empty or missing mesh means there is nothing to keep, so an old one must not stay behind */
function saveMesh({ actions }: CSCalculator, uid: string, mesh: Triangle[] | undefined) {
	if (mesh && mesh.length > 0) {
		actions.setCrossSectionMesh({ uid, data: mesh });
	} else {
		actions.removeCrossSectionMesh(uid);
	}
}

/** Writes a form result as a new shape (uid null) or over an existing one, then records one undo step. Returns the uid */
export function commitSectionForm(calc: CSCalculator, args: { uid: string | null; name: string; result: SectionFormResult; showRotation: boolean }): string {
	const { actions, history } = calc;
	const { name, result, showRotation } = args;
	const uid = args.uid ?? getUID();

	if (args.uid) {
		actions.updateGeometryExtraData({ uid, data: { name } });
		actions.updateGeometryData({ uid, data: result.geometry });
		actions.updateCrossSectionPolygon({ uid, data: result.crossSectionPolygon });
		actions.updateCrossSectionProperties({ uid, data: result.crossSectionProperties });
		saveMesh(calc, uid, result.crossSectionMesh);
	} else {
		actions.addGeometryExtraData({ uid, data: { name, position: { x: 0, y: 0 } } });
		actions.addGeometryData({ uid, data: result.geometry });
		actions.addCrossSectionPolygon({ uid, data: result.crossSectionPolygon });
		actions.addCrossSectionProperties({ uid, data: result.crossSectionProperties });
		saveMesh(calc, uid, result.crossSectionMesh);
	}

	actions.setShowRotation(uid, showRotation);
	history.commit();
	return uid;
}
