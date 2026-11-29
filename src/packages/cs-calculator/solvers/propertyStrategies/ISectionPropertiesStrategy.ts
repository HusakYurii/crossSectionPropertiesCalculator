import { SHAPE_TYPES } from "@packages-cs-calculator/shapes/types/common.types";
import type { Geometry } from "@packages-cs-calculator/shapes/types/common.types";
import type { ISectionGeometry } from "@packages-cs-calculator/shapes/types/ISection.types";
import type { Point } from "@packages-cs-calculator/types/geometry";
import { calculateCrossSectionProperties } from "./greenTheoremCalculator";
import { AbstractPropertiesStrategy } from "./AbstractPropertiesStrategy";

export class ISectionPropertiesStrategy extends AbstractPropertiesStrategy<ISectionGeometry> {
	test(geometry: Geometry) {
		return geometry.type === SHAPE_TYPES.I_SECTION;
	}

	execute(_geometry: ISectionGeometry, polygon: Point[]) {
		return calculateCrossSectionProperties(polygon);
	}
}
