import type { Geometry } from '@packages-cs-calculator/shapes/types/common.types';
import type { Point } from '@packages-cs-calculator/types/geometry';
import type { CrossSectionProperties } from '@packages-cs-calculator/types/sectionProperties';
import type { Triangle } from '@packages-cs-calculator/types/mesh';
import type { DimensionLabelOffsetKey } from '@packages-cs-calculator/types/dimensionLabels';
import type { GeometryDataExtra } from './store.types';

/** Everything that makes up one shape: the 5 store groups and the 2 session groups. History and the clipboard both use it */
export type ShapeRecord = {
	geometry: Geometry;
	extra: GeometryDataExtra;
	properties: CrossSectionProperties;
	polygon: Point[];
	mesh?: Triangle[];
	showRotation?: true;
	labelOffsets?: Partial<Record<DimensionLabelOffsetKey, number>>;
};
