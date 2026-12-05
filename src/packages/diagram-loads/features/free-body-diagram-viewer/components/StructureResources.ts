import { MeshBasicMaterial, SphereGeometry, type BufferGeometry } from 'three';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import type { SupportType } from '@packages-diagram-loads/store/fbdStore.types';
import { SUPPORT_TYPES } from '@packages-diagram-loads/store/fbdStore';
import type { VisualState } from './ElementView.types';
import { STATE_COLORS, STRUCTURE_STYLE, VISUAL_STATES } from './structureStyle';
import { createSupportGlyphGeometries } from './supportGlyphs/createSupportGlyph';
import type { SupportGlyphGeometries } from './supportGlyphs/SupportGlyph.types';

const buildPerState = <M>(create: (state: VisualState) => M): Record<VisualState, M> => {
	const result = {} as Record<VisualState, M>;
	VISUAL_STATES.forEach((state) => {
		result[state] = create(state);
	});
	return result;
};

/**
 * The geometries and materials every element view shares: one per kind and visual state, created once and disposed
 * once by whoever owns the resources (the FBDStructureRenderer). A view that is removed never disposes any of them.
 */
export class StructureResources {
	/** a unit sphere (radius 1): a joint view scales it to its size on screen */
	readonly jointGeometry: SphereGeometry = new SphereGeometry(1, 16, 12);
	readonly jointMaterials: Record<VisualState, MeshBasicMaterial> = buildPerState(
		(state) => new MeshBasicMaterial({ color: STATE_COLORS[state] }),
	);
	/** fat-line materials: the thickness is in CSS px, so a bar needs no per-frame work */
	readonly barMaterials: Record<VisualState, LineMaterial> = buildPerState(
		(state) =>
			new LineMaterial({
				color: STATE_COLORS[state],
				linewidth: state === 'hover' || state === 'selected' ? STRUCTURE_STYLE.BAR_WIDTH_SELECTED_PX : STRUCTURE_STYLE.BAR_WIDTH_PX,
			}),
	);
	readonly supportMaterials: Record<VisualState, MeshBasicMaterial> = buildPerState(
		(state) => new MeshBasicMaterial({ color: STATE_COLORS[state] }),
	);
	/** the geometries of the glyph of each support type, in glyph units (one unit is the glyph height) */
	readonly supportGeometries: Record<SupportType, SupportGlyphGeometries> = this._buildSupportGeometries();

	/** frees every geometry and material; call it once */
	dispose(): void {
		this.jointGeometry.dispose();
		const geometries = Object.values(this.supportGeometries).flatMap((glyph) => Object.values(glyph));
		geometries.forEach((geometry: BufferGeometry) => geometry.dispose());
		for (const state of VISUAL_STATES) {
			this.jointMaterials[state].dispose();
			this.barMaterials[state].dispose();
			this.supportMaterials[state].dispose();
		}
	}

	private _buildSupportGeometries(): Record<SupportType, SupportGlyphGeometries> {
		const result = {} as Record<SupportType, SupportGlyphGeometries>;
		(Object.keys(SUPPORT_TYPES) as SupportType[]).forEach((type) => {
			result[type] = createSupportGlyphGeometries(type);
		});
		return result;
	}
}
