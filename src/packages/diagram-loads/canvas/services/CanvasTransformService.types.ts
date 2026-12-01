import type { WORLD_UNIT } from '../constants/canvasInteraction';

/** What the view shows on screen right now: the one source of the scale, the grid spacing and the units. */
export type CanvasTransformState = {
	/** false while the scale cannot be measured (hidden view, camera on its target): the other values are stale */
	isValid: boolean;
	/** the unit of one world unit */
	unit: typeof WORLD_UNIT;
	/** CSS px per world unit at the scale point (see getScalePoint): how big 1 m of floor looks where the camera looks */
	cssPxPerUnit: number;
	/** distance between two grid lines, in world units */
	gridStep: number;
	/** every this-many-th grid line is a major one */
	gridMajorEvery: number;
	/** the width of one grid cell at the scale point, in CSS px (gridStep * cssPxPerUnit, never rounded) */
	gridStepPx: number;
	/** the canvas size in CSS px */
	viewportWidth: number;
	viewportHeight: number;
	/** framebuffer px per CSS px */
	pixelRatio: number;
};

export type GridSpacing = {
	/** distance between two grid lines, in world units */
	step: number;
	/** every this-many-th line is a major one */
	majorEvery: number;
};

export type ViewChangeCallback = (state: Readonly<CanvasTransformState>) => void;
