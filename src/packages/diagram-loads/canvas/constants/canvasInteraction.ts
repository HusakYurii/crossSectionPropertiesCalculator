/** One world unit of a 3D view is 1 m (the cs-calculator canvas works in mm). */
export const WORLD_UNIT = 'm';

/** The floor grid. Its spacing follows the zoom, see CanvasTransformService. */
export const GRID = {
	/** the finest spacing, in world units (m): 1 cm */
	MIN_STEP: 0.01,
	/** the narrowest a grid cell gets on screen at the orbit target, in CSS px: the spacing grows until the cells are this wide */
	MIN_CELL_PX: 10,
	/** the spacing climbs a 1-2-5 ladder: these mantissas times 1, 10, 100 ... */
	STEP_MANTISSAS: [1, 2, 5],
	/**
	 * the side of the floor plane, in world units (m), centered on the origin. The floor is fixed in the world, so it
	 * comes closer and its edge moves out of the view as the camera zooms in, like a real floor; a floor sized by the
	 * zoom looks the same at every zoom, and the snap of the step then reads as the camera moving back
	 */
	SIZE: 2000,
	/**
	 * where the cells get smaller on screen than the grid can show without moiré, a family of lines fades out as its
	 * spacing shrinks from FROM_CELL_PX to TO_CELL_PX (CSS px); the major lines, with bigger cells, reach further. Each
	 * family is measured apart: the lines across the view at the scale point are never under GRID.MIN_CELL_PX, so they
	 * never fade there; the lines along a low view are squashed by the sine of the camera elevation and fade first
	 * (with these values from below about 24 degrees, at the smallest cell)
	 */
	DENSITY_FADE: {
		FROM_CELL_PX: 4,
		TO_CELL_PX: 2,
	},
} as const;

/**
 * Grid snap of the 3D views, in world units (m), like the snap of the cs-calculator canvas (in mm there). Every step is
 * a value of the grid's 1-2-5 ladder (see getGridSpacing), so it is always a spacing the grid can show.
 */
export const GRID_SNAP = {
	/** the steps the user can pick, in m, largest first */
	STEPS: [10, 5, 1, 0.5, 0.1, 0.05, 0.01],
	DEFAULT_STEP: 0.1,
	/** decimals kept when snapping is off and after snapping: 1 mm, a tenth of the finest grid step (GRID.MIN_STEP) */
	FREE_DECIMALS: 3,
} as const;
