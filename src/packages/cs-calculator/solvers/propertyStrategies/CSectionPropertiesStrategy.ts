import { SHAPE_TYPES } from "@packages-cs-calculator/shapes/types/common.types";
import type { Geometry } from "@packages-cs-calculator/shapes/types/common.types";
import type { CSectionGeometry } from "@packages-cs-calculator/shapes/types/CSection.types";
import type { Point } from "@packages-cs-calculator/types/geometry";
import { calculateCrossSectionProperties } from "./greenTheoremCalculator";
import { AbstractPropertiesStrategy } from "./AbstractPropertiesStrategy";

export class CSectionPropertiesStrategy extends AbstractPropertiesStrategy<CSectionGeometry> {
	test(geometry: Geometry) {
		return geometry.type === SHAPE_TYPES.C_SECTION;
	}

	execute(_geometry: CSectionGeometry, polygon: Point[]) {
		return calculateCrossSectionProperties(polygon);
	}
}
