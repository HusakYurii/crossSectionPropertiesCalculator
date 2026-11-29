import type { ShapeType } from '@packages-cs-calculator/shapes/types/common.types';

export type SectionModalState = {
	isOpen: boolean;
	shapeType: ShapeType | null;
	selectedShapeUID: string | null; // if we modify existing one
	showRotation: boolean; // draft of the preview checkbox, a new shape has no uid to store it under yet
};
