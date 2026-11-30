import { getGridSpacing } from './gridSpacing';
import { SCALE_BAR_STYLE } from '../constants/canvasStyle';

type ScaleBarProps = {
	/** the element the bar floats over; it has to be a positioning context, the canvas wrapper is */
	container: HTMLElement;
};

/**
 * Scale bar in the bottom-right corner, exactly one grid cell long (at the orbit target) and labelled with the cell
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

	/** `cssPxPerUnit` is the zoom at the orbit target, the one the grid follows; `viewportWidth` is in CSS px */
	update(cssPxPerUnit: number, viewportWidth: number): void {
		if (!Number.isFinite(cssPxPerUnit) || cssPxPerUnit <= 0) {
			this._setVisible(false);
			return;
		}

		// the same spacing the grid uses, from the same zoom
		const { step } = getGridSpacing(cssPxPerUnit);
		// CSS px, never rounded: this is the distance between two grid lines at the orbit target
		const length = step * cssPxPerUnit;
		this._setVisible(length <= viewportWidth - 2 * SCALE_BAR_STYLE.MARGIN);

		if (length !== this._lastLength) {
			this._lastLength = length;
			this._bar.style.width = `${length}px`;
		}
		if (step !== this._lastStep) {
			this._lastStep = step;
			this._label.textContent = `${step} ${SCALE_BAR_STYLE.UNIT}`;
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
