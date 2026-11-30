/** The floor grid. Its spacing follows the zoom, see getGridSpacing. */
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
	 * far off, the cells get smaller on screen than the grid can show without moiré, so a line fades out as its cells
	 * shrink from FROM_CELL_PX to TO_CELL_PX (CSS px); the major lines, with bigger cells, reach further. The cells at
	 * the orbit target are never under GRID.MIN_CELL_PX, so this only touches the far floor, never the area looked at
	 */
	DENSITY_FADE: {
		FROM_CELL_PX: 6,
		TO_CELL_PX: 3,
	},
} as const;
