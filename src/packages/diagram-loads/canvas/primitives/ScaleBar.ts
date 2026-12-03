import type { CanvasTransformState } from '../services/CanvasTransformService.types';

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
} as const;

/**
 * The CSS width of the bar for a grid cell `gridStepPx` wide. The end ticks are the bar's borders, inside its width
 * (border-box), so the width is one tick wider than the cell: then the tick centers, not their outer edges, are a cell
 * apart, like on the 2D ScaleBar.
 */
export function getScaleBarWidthPx(gridStepPx: number): number {
	return gridStepPx + SCALE_BAR_STYLE.LINE_WIDTH;
}

type ScaleBarProps = {
	/** the element the bar floats over; it has to be a positioning context, the canvas wrapper is */
	container: HTMLElement;
};

/**
 * Scale bar in the bottom-right corner, exactly one grid cell long (at the scale point of CanvasTransformService) and labelled with the cell
 * size. WebGL has no screen-space text, so unlike the 2D ScaleBar it is an HTML overlay over the canvas; it ignores the
 * mouse, so the orbit controls still get every event. Call `update` on every frame; the DOM is only touched on a change.
 */
export class ScaleBar {
	private _root: HTMLDivElement;
	private _bar: HTMLDivElement;
	private _label: HTMLSpanElement;
	private _lastLength = NaN;
	private _lastStep = NaN;

	constructor({ container }: ScaleBarProps) {
		const { MARGIN, BOTTOM_CLEARANCE, TICK_HEIGHT, LINE_WIDTH, COLOR, FONT_SIZE, LABEL_GAP } = SCALE_BAR_STYLE;

		this._root = document.createElement('div');
		Object.assign(this._root.style, {
			position: 'absolute',
			right: `${MARGIN}px`,
			bottom: `${MARGIN + BOTTOM_CLEARANCE}px`,
			display: 'flex',
			flexDirection: 'column',
			alignItems: 'center',
			gap: `${LABEL_GAP}px`,
			color: COLOR,
			fontSize: `${FONT_SIZE}px`,
			lineHeight: '1',
			whiteSpace: 'nowrap',
			pointerEvents: 'none',
			userSelect: 'none',
		} satisfies Partial<CSSStyleDeclaration>);

		this._label = document.createElement('span');

		// the end ticks are the side borders, the bar itself a line through the middle
		this._bar = document.createElement('div');
		Object.assign(this._bar.style, {
			boxSizing: 'border-box',
			height: `${TICK_HEIGHT}px`,
			borderLeft: `${LINE_WIDTH}px solid ${COLOR}`,
			borderRight: `${LINE_WIDTH}px solid ${COLOR}`,
			background: `linear-gradient(${COLOR}, ${COLOR}) center / 100% ${LINE_WIDTH}px no-repeat`,
		} satisfies Partial<CSSStyleDeclaration>);

		this._root.append(this._label, this._bar);
		container.appendChild(this._root);
	}

	/** shows the grid cell at the scale point, as CanvasTransformService measured it: the same numbers the grid draws */
	update(state: Readonly<CanvasTransformState>): void {
		if (!state.isValid) {
			this._setVisible(false);
			return;
		}

		const { gridStep, gridStepPx, unit, viewportWidth } = state;
		this._setVisible(getScaleBarWidthPx(gridStepPx) <= viewportWidth - 2 * SCALE_BAR_STYLE.MARGIN);

		// CSS px, never rounded: the tick centers are one grid cell apart, like the grid lines they stand for
		const width = getScaleBarWidthPx(gridStepPx);
		if (width !== this._lastLength) {
			this._lastLength = width;
			this._bar.style.width = `${width}px`;
		}
		if (gridStep !== this._lastStep) {
			this._lastStep = gridStep;
			this._label.textContent = `${gridStep} ${unit}`;
		}
	}

	dispose(): void {
		this._root.remove();
	}

	private _setVisible(visible: boolean): void {
		const display = visible ? 'flex' : 'none';
		if (this._root.style.display !== display) {
			this._root.style.display = display;
		}
	}
}
