/**
 * The scale bar in the bottom-right corner of a 3D view. It is an HTML overlay, so the sizes are in CSS px: half the
 * canvas px of the cs-calculator SCALE_BAR_STYLE, which is how it looks there at the usual canvas px ratio of 2.
 */
export const SCALE_BAR_STYLE = {
	/** distance from the right and bottom edges of the canvas */
	MARGIN: 12,
	/** extra clearance below the bar: the app's tab strip floats over the bottom-right corner of the canvas */
	BOTTOM_CLEARANCE: 32,
	/** full height of the end ticks */
	TICK_HEIGHT: 6,
	LINE_WIDTH: 1,
	/** text gray, a shade darker than the grid lines */
	COLOR: '#555',
	FONT_SIZE: 9,
	/** gap between the bar and the label above it */
	LABEL_GAP: 3,
	/** the world unit the label names: one world unit of a 3D view is 1 m (the cs-calculator canvas works in mm) */
	UNIT: 'm',
} as const;

/** The floor grid. WebGL has no line width, so the lines are drawn by a shader and the widths are its own. */
export const GRID_STYLE = {
	/** in CSS px, like the 2D GRID_STYLE at the usual canvas px ratio of 2 */
	MINOR_LINE_WIDTH: 0.75,
	MAJOR_LINE_WIDTH: 1.25,
} as const;

/** The axes gizmo at the world origin. */
export const AXES_GIZMO_STYLE = {
	/** the length of each axis on screen, in CSS px: the gizmo keeps this size whatever the zoom */
	SIZE_PX: 60,
} as const;
