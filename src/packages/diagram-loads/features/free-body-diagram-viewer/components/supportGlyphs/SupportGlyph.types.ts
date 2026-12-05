import type { BufferGeometry, MeshBasicMaterial } from 'three';
import type { VisualState } from '../ElementView.types';

/** the named geometries one glyph is made of, shared by every support of its type */
export type SupportGlyphGeometries = Record<string, BufferGeometry>;

/** what a glyph is built from: the shared geometries of its type and the shared materials */
export type SupportGlyphProps = {
	geometries: SupportGlyphGeometries;
	materials: Record<VisualState, MeshBasicMaterial>;
};
