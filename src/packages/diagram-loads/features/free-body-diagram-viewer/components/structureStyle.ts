import type { VisualState } from './ElementView.types';

/** How the joints, bars and supports of the diagram look. The sizes are in CSS px, so they stay the same at any zoom. */
export const STRUCTURE_STYLE = {
	/** the diameter of a joint */
	JOINT_DIAMETER_PX: 10,
	/** the thickness of a bar */
	BAR_WIDTH_PX: 3,
	/** the thickness of a hovered or selected bar */
	BAR_WIDTH_SELECTED_PX: 5,
	/** the height of a support glyph, from the joint to the base */
	SUPPORT_SIZE_PX: 22,
	/** the width of the rubber-band line of the Bar tool */
	RUBBER_BAND_WIDTH_PX: 1.5,
	/** the dash and the gap of the rubber band, in world units */
	RUBBER_BAND_DASH: 0.1,
	RUBBER_BAND_GAP: 0.06,
	/** a joint is hit by the pointer within this many CSS px of its center */
	JOINT_HIT_RADIUS_PX: 9,
	/** a support is hit within this many CSS px of the middle of its glyph */
	SUPPORT_HIT_RADIUS_PX: 14,
	/** a bar is hit within this many CSS px of its line */
	BAR_HIT_RADIUS_PX: 6,
	/** a press that moves less than this many CSS px is a click, not a drag */
	CLICK_TOLERANCE_PX: 4,
	/** the width of the plate under a pinned glyph, as a share of the glyph base width */
	PINNED_PLATE_WIDTH_RATIO: 1.3,
	/** the thickness of the plate under a pinned glyph, as a share of the glyph height */
	PINNED_PLATE_THICKNESS_RATIO: 0.08,
	/** the cursor preview of the Joint tool: a joint in the hover colour, this opaque */
	CURSOR_PREVIEW_OPACITY: 0.5,
	/** where a coordinate label sits from its joint's screen point, in CSS px: right of it and a line above */
	LABEL_OFFSET_X_PX: 8,
	LABEL_OFFSET_Y_PX: -20,
	LABEL_FONT_SIZE_PX: 10,
	LABEL_BACKGROUND: 'rgba(255, 255, 255, 0.8)',
} as const;

/** the colour of a joint, a bar and a support in each visual state */
export const STATE_COLORS: Readonly<Record<VisualState, number>> = {
	normal: 0x374151,
	hover: 0x2563eb,
	selected: 0xea580c,
	pending: 0x16a34a,
};

/** the visual states, in the order the resources are built */
export const VISUAL_STATES: readonly VisualState[] = ['normal', 'hover', 'selected', 'pending'];
