import { describe, expect, it } from 'vitest';
import { BoxGeometry, Mesh, MeshBasicMaterial, OrthographicCamera, type Intersection, type Vector2 } from 'three';
import { BaseRaycaster } from '@packages-diagram-loads/canvas/core/BaseRaycaster';

class TestRaycaster extends BaseRaycaster {
	initialize(): void {}
	deactivate(): void {}
	ndc(x: number, y: number): Vector2 | null {
		return this.toNdc(x, y);
	}
	hits(x: number, y: number): Intersection[] {
		return this.intersect(x, y);
	}
}

const makeElement = (width = 100, height = 50) =>
	({ getBoundingClientRect: () => ({ left: 10, top: 20, width, height }) }) as HTMLElement;

const makeScene = (element: HTMLElement) => {
	const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
	camera.position.set(0, 0, 5);
	camera.updateMatrixWorld();
	const mesh = new Mesh(new BoxGeometry(1, 1, 0), new MeshBasicMaterial());
	mesh.updateMatrixWorld();
	return new TestRaycaster({ camera, domElement: element, getObjects: () => [mesh] });
};

describe('BaseRaycaster', () => {
	it('maps client px to normalized device coordinates', () => {
		const raycaster = makeScene(makeElement());
		expect(raycaster.ndc(60, 45)!.toArray()).toEqual([0, 0]);
		expect(raycaster.ndc(10, 20)!.toArray()).toEqual([-1, 1]);
		expect(raycaster.ndc(110, 70)!.toArray()).toEqual([1, -1]);
	});

	it('gives null and no hits for an element without size', () => {
		const raycaster = makeScene(makeElement(0, 0));
		expect(raycaster.ndc(10, 20)).toBeNull();
		expect(raycaster.hits(10, 20)).toEqual([]);
	});

	it('hits an object at the center and misses it at the corner', () => {
		const raycaster = makeScene(makeElement());
		expect(raycaster.hits(60, 45).length).toBeGreaterThan(0);
		expect(raycaster.hits(10, 20)).toEqual([]);
	});
});
