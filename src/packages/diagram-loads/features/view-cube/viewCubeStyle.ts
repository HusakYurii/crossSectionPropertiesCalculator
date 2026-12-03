/** The view cube in the top-right corner of a 3D view. It is an HTML overlay, so the sizes are in CSS px. */
export const VIEW_CUBE_STYLE = {
	/** the width and height of the cube's canvas */
	SIZE_PX: 96,
	/** distance from the top and right edges of the canvas, the same inset as the quick actions bar */
	MARGIN_PX: 8,
	/** blue, so the cube stands out from the gray background and grid */
	FACE_COLOR: '#98bffe',
	FACE_OPACITY: 0.55,
	/** how much darker a hovered face or corner gets, as a share (the value is darkened in sRGB, as seen on screen) */
	HOVER_DARKEN: 0.15,
	/**
	 * the share of the cube edge cut off each corner, a little past the Archimedean truncated cube (0.293): the corner
	 * triangles are big enough to hit easily, and the labels still fit across the middle of the octagons
	 */
	CORNER_CUT: 0.3,
	/** the faces are unlit, so the darker edges are what make the box read as a cube */
	EDGE_COLOR: '#1e3a8a',
	/** the face labels (Top, Front, Right...), in the edge color */
	LABEL_COLOR: '#1e3a8a',
	LABEL_FONT_FAMILY: 'system-ui, sans-serif',
	LABEL_FONT_WEIGHT: 600,
	/** the font size as a share of the face width; longer labels are shrunk to fit */
	LABEL_FONT_SIZE_RATIO: 0.26,
} as const;
