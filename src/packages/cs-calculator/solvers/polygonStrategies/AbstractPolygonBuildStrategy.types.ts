import type { Geometry } from "@packages-cs-calculator/shapes/types/common.types";
import type { Point } from "@packages-cs-calculator/types/geometry";

export interface PolygonBuildStrategy {
	test(geometry: Geometry): boolean;
	execute(geometry: Geometry): Point[];
}
