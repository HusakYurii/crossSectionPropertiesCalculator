import type { Geometry } from "@packages-cs-calculator/shapes/types/common.types";
import type { Point } from "@packages-cs-calculator/types/geometry";
import type { CrossSectionProperties } from "@packages-cs-calculator/types/sectionProperties";
import type { PropertiesBuildStrategy } from "./AbstractPropertiesStrategy.types";

export abstract class AbstractPropertiesStrategy<T extends Geometry> implements PropertiesBuildStrategy {
	public abstract test(geometry: Geometry): boolean;
	public abstract execute(geometry: T, polygon: Point[]): CrossSectionProperties;
}
