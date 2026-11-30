/**
 * The colors every canvas of the app shares, 2D and 3D alike. A canvas cannot read a CSS variable, so the values that
 * also exist in app/styles/style.css are repeated here. Keep the two in step.
 */
export const CANVAS_COLORS = {
	/** the canvas background (--color-surface-canvas) */
	BACKGROUND: '#fafbfc',
	GRID_MINOR: '#e2e2e2',
	GRID_MAJOR: '#c8c8c8',
} as const;
