import type { Geometry } from "@packages-cs-calculator/shapes/types/common.types";
import type { Point } from "@packages-cs-calculator/types/geometry";
import type { CrossSectionProperties } from "@packages-cs-calculator/types/sectionProperties";

export interface PropertiesBuildStrategy {
	test(geometry: Geometry): boolean;
	execute(geometry: Geometry, polygon: Point[]): CrossSectionProperties;
}
