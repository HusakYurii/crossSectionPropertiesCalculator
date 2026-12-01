/** The view cube in the top-right corner of a 3D view. It is an HTML overlay, so the sizes are in CSS px. */
export const VIEW_CUBE_STYLE = {
	/** the width and height of the cube's canvas */
	SIZE_PX: 96,
	/** distance from the top and right edges of the canvas, the same inset as the quick actions bar */
	MARGIN_PX: 8,
	/** blue, so the cube stands out from the gray background and grid */
	FACE_COLOR: '#629bf8',
	FACE_OPACITY: 0.55,
	/** the faces are unlit, so the darker edges are what make the box read as a cube */
	EDGE_COLOR: '#1e3a8a',
	/** the length of each axis inside the cube, in cube widths: under 0.5 keeps them inside it */
	AXES_LENGTH: 0.45,
	/** the width of each axis line inside the cube, in CSS px: half that of the world axes, the cube is small */
	AXES_LINE_WIDTH_PX: 1,
} as const;
