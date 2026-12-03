/**
 * The axis indicator in the bottom-left corner of a 3D view. It is an HTML overlay rendered with an orthographic camera
 * of one world unit per CSS px, so every size here is in CSS px.
 */
export const AXIS_INDICATOR_STYLE = {
	/** the width and height of the indicator's canvas, the same as the view cube */
	SIZE_PX: 96,
	/** distance from the left and bottom edges of the canvas, the same inset as the view cube */
	MARGIN_PX: 8,
	/** from the origin to the tip of the cone */
	ARROW_LENGTH_PX: 30,
	SHAFT_DIAMETER_PX: 4,
	CONE_LENGTH_PX: 9,
	CONE_DIAMETER_PX: 9,
	/** the small ball where the three arrows meet */
	ORIGIN_DIAMETER_PX: 6,
	ORIGIN_COLOR: '#6b7280',
	/** from the tip of the cone to the center of its label */
	LABEL_OFFSET_PX: 9,
	/** the label sprite is square; the letter takes most of it */
	LABEL_SIZE_PX: 16,
	LABEL_FONT_FAMILY: 'system-ui, sans-serif',
	LABEL_FONT_WEIGHT: 700,
	/** the same hues as the axes at the world origin (AxesGizmo), a little darker so they read on the light canvas */
	X_COLOR: '#dc2626',
	Y_COLOR: '#16a34a',
	Z_COLOR: '#2563eb',
} as const;
