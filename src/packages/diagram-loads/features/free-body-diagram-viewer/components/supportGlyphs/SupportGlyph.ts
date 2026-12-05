import { Group, Mesh, Vector3, type BufferGeometry } from 'three';
import type { VisualState } from '../ElementView.types';
import type { SupportGlyphProps } from './SupportGlyph.types';

const GLYPH_DOWN = new Vector3(0, -1, 0);

/**
 * The shape of one support type, in glyph units: one unit is the glyph height, the tip is at the origin (the joint) and
 * the glyph points along local -Y. A SupportView owns one and scales it; a new support type is one more subclass and one
 * entry in createSupportGlyph. It only builds meshes from the shared geometries and materials, so it frees nothing.
 */
export abstract class SupportGlyph {
	/** the parts of the glyph, to be added to the support's group */
	readonly object = new Group();
	private _materials: SupportGlyphProps['materials'];
	private _meshes: Mesh[] = [];

	constructor(props: SupportGlyphProps) {
		this._materials = props.materials;
	}

	/** the middle of the glyph, in glyph units and in the glyph's own frame (before setDown) */
	abstract getCenter(out: Vector3): Vector3;

	/** swaps every part to the shared material of the state */
	setState(state: VisualState): void {
		this._meshes.forEach((mesh) => {
			mesh.material = this._materials[state];
		});
	}

	/** turns the glyph so its local -Y points along `down` (a unit vector, in the parent's frame) */
	setDown(down: Vector3): void {
		this.object.quaternion.setFromUnitVectors(GLYPH_DOWN, down);
	}

	/** adds one part, drawn with the normal material until the state says otherwise */
	protected _addPart(geometry: BufferGeometry): void {
		const mesh = new Mesh(geometry, this._materials.normal);
		this._meshes.push(mesh);
		this.object.add(mesh);
	}
}
