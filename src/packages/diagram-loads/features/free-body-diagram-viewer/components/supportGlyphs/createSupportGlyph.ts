import type { SupportType } from '@packages-diagram-loads/store/fbdStore.types';
import type { StructureResources } from '../StructureResources';
import { PinnedSupportGlyph, createPinnedGeometries } from './PinnedSupportGlyph';
import type { SupportGlyph } from './SupportGlyph';
import type { SupportGlyphGeometries, SupportGlyphProps } from './SupportGlyph.types';

/** one entry per support type: a new type adds a glyph class and one line here */
const GLYPHS: Record<SupportType, { createGeometries: () => SupportGlyphGeometries; create: (props: SupportGlyphProps) => SupportGlyph }> = {
	pinned: { createGeometries: createPinnedGeometries, create: (props) => new PinnedSupportGlyph(props) },
};

/** The shared geometries of the glyph of a support type: built once by the StructureResources */
export function createSupportGlyphGeometries(type: SupportType): SupportGlyphGeometries {
	return GLYPHS[type].createGeometries();
}

/** A glyph of the support type, made of the shared geometries and materials */
export function createSupportGlyph(type: SupportType, resources: StructureResources): SupportGlyph {
	return GLYPHS[type].create({ geometries: resources.supportGeometries[type], materials: resources.supportMaterials });
}
