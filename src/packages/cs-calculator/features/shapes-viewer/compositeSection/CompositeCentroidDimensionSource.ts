import type { Point } from "@packages-cs-calculator/types/geometry";
import type { CSCalculatorState } from "@packages-cs-calculator/store/createCSCalculator.types";
import type { ArrowAxis, DimensionSource } from "@packages-cs-calculator/canvas";
import type { DimensionLabelOffsetKey } from "@packages-cs-calculator/types/dimensionLabels";

/**
 * The section centroid: its position is set from outside, its offsets are kept in the session state so they are
 * saved with the project. They are not in the undo history: dragging this label is a view change, not an edit.
 */
export class CompositeCentroidDimensionSource implements DimensionSource {
	readonly id = 'section-centroid';

	private _calc: CSCalculatorState;
	private _position: Point | undefined;

	constructor(calc: CSCalculatorState) {
		this._calc = calc;
	}

	/** undefined when there is nothing to measure */
	setPosition(position: Point | undefined): void {
		this._position = position && { x: position.x, y: position.y };
	}

	getPosition(): Point | undefined {
		return this._position;
	}

	getOffset(key: DimensionLabelOffsetKey): number | undefined {
		return this._calc.session.compositeLabelOffsets[key];
	}

	setOffset(key: DimensionLabelOffsetKey, value: number): void {
		this._calc.actions.setCompositeLabelOffset(key, value);
	}

	clearAlong(axis: ArrowAxis): void {
		this._calc.actions.clearCompositeLabelAlong(axis);
	}
}
