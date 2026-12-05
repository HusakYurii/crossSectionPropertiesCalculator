import { describe, expect, it, vi } from 'vitest';
import { PerspectiveCamera, Scene, Vector3, type Vector2, type WebGLRenderer } from 'three';
import { CanvasTransformService } from '@packages-diagram-loads/canvas/services/CanvasTransformService';
import type { UpdateCallback } from '@packages-diagram-loads/canvas/core/ThreeScene.types';
import { FBDStructureRenderer } from '@packages-diagram-loads/services/fbd';
import { PinnedSupportGlyph } from '@packages-diagram-loads/features/free-body-diagram-viewer/components';
import type * as CreateSupportGlyphModule from '@packages-diagram-loads/features/free-body-diagram-viewer/components/supportGlyphs/createSupportGlyph';
import { createCalculator } from '@packages-diagram-loads/store/createCalculator';
import type { SupportType } from '@packages-diagram-loads/store/fbdStore.types';

// a second catalog type, stubbed: any type but 'pinned' gets a glyph of its own, made like the pinned one
vi.mock('@packages-diagram-loads/features/free-body-diagram-viewer/components/supportGlyphs/createSupportGlyph', async (importOriginal) => {
	const actual = await importOriginal<typeof CreateSupportGlyphModule>();
	return {
		...actual,
		createSupportGlyph: (type: string, resources: Parameters<typeof actual.createSupportGlyph>[1]) =>
			type === 'stub'
				? new PinnedSupportGlyph({ geometries: resources.supportGeometries.pinned, materials: resources.supportMaterials })
				: actual.createSupportGlyph(type as SupportType, resources),
	};
});

describe('SupportView type swap', () => {
	it('swaps the glyph in place: same view, same object, new glyph, same visual state', () => {
		const calc = createCalculator({ id: 'swap' });
		const camera = new PerspectiveCamera(60, 800 / 600, 0.01, 5000);
		camera.position.set(5, 5, 10);
		camera.lookAt(0, 0, 0);
		camera.updateMatrixWorld();
		const listeners: UpdateCallback[] = [];
		const onUpdate = (callback: UpdateCallback) => {
			listeners.push(callback);
			return () => listeners.splice(listeners.indexOf(callback), 1);
		};
		const transform = new CanvasTransformService({
			getCamera: () => camera,
			renderer: { getSize: (out: Vector2) => out.set(800, 600), getPixelRatio: () => 1 } as unknown as WebGLRenderer,
			getTarget: () => new Vector3(),
			onUpdate,
		});
		transform.initialize();
		const renderer = new FBDStructureRenderer({ scene: new Scene(), store: calc.store, session: calc.session, onUpdate, getCamera: () => camera, transform });
		renderer.initialize();
		const frame = () => [...listeners].forEach((callback) => callback(16));

		const joint = calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		const id = calc.actions.setSupport(joint, 'pinned')!;
		calc.actions.select({ kind: 'joint', id: joint });
		frame();
		const view = renderer.getSupportView(id)!;
		const object = view.object;
		const glyph = object.children[0];
		expect(view.state).toBe('selected');

		// the stub type is not in the store's type union
		calc.store.supports[id].type = 'stub' as SupportType;
		frame();

		expect(renderer.getSupportView(id)).toBe(view);
		expect(view.object).toBe(object);
		expect(object.children).toHaveLength(1);
		expect(object.children[0]).not.toBe(glyph);
		expect(view.state).toBe('selected');
		renderer.dispose();
	});
});
