import { BoxGeometry, ConeGeometry, type Vector3 } from 'three';
import { STRUCTURE_STYLE } from '../structureStyle';
import { SupportGlyph } from './SupportGlyph';
import type { SupportGlyphGeometries, SupportGlyphProps } from './SupportGlyph.types';

const { PINNED_PLATE_WIDTH_RATIO, PINNED_PLATE_THICKNESS_RATIO } = STRUCTURE_STYLE;

/** the glyph is as wide as it is high, so the pyramid reads as the classic triangle from the side views */
const BASE_WIDTH = 1;

/** The geometries of the pinned glyph: a 4-sided pyramid with its tip at the origin, and a flat plate under its base. */
export function createPinnedGeometries(): SupportGlyphGeometries {
	// a 4-sided cone has its corners on the axes; turned 45 degrees its base is axis aligned, BASE_WIDTH wide
	const body = new ConeGeometry(BASE_WIDTH / Math.SQRT2, 1, 4);
	body.rotateY(Math.PI / 4);
	body.translate(0, -0.5, 0);
	const plateWidth = BASE_WIDTH * PINNED_PLATE_WIDTH_RATIO;
	const plate = new BoxGeometry(plateWidth, PINNED_PLATE_THICKNESS_RATIO, plateWidth);
	plate.translate(0, -1 - PINNED_PLATE_THICKNESS_RATIO / 2, 0);
	return { body, plate };
}

/** The pinned support: a pyramid with its tip at the joint, on a thin ground plate. */
export class PinnedSupportGlyph extends SupportGlyph {
	constructor(props: SupportGlyphProps) {
		super(props);
		this._addPart(props.geometries.body);
		this._addPart(props.geometries.plate);
	}

	getCenter(out: Vector3): Vector3 {
		return out.set(0, -(1 + PINNED_PLATE_THICKNESS_RATIO) / 2, 0);
	}
}
