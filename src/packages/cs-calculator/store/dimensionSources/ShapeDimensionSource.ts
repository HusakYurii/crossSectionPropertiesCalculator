import type { Point } from "@packages-cs-calculator/types/geometry";
import type { CSCalculatorState } from "../createCSCalculator.types";
import type { ArrowAxis, DimensionSource } from '@packages-cs-calculator/canvas';
import type { DimensionLabelOffsetKey } from "@packages-cs-calculator/types/dimensionLabels";

/** The position of a shape in the store; its offsets live in the session state, so they are saved and undoable. */
export class ShapeDimensionSource implements DimensionSource {
	readonly id: string;
	readonly shapeUid: string;

	private _calc: CSCalculatorState;

	constructor(shapeUid: string, calc: CSCalculatorState) {
		this.id = shapeUid;
		this.shapeUid = shapeUid;
		this._calc = calc;
	}

	getPosition(): Point | undefined {
		return this._calc.store.geometryExtra[this.shapeUid]?.position;
	}

	getOffset(key: DimensionLabelOffsetKey): number | undefined {
		return this._calc.session.dimensionLabelOffsets[this.shapeUid]?.[key];
	}

	setOffset(key: DimensionLabelOffsetKey, value: number): void {
		this._calc.actions.setDimensionLabelOffset(this.shapeUid, key, value);
	}

	clearAlong(axis: ArrowAxis): void {
		this._calc.actions.clearDimensionLabelAlong(this.shapeUid, axis);
	}
}
