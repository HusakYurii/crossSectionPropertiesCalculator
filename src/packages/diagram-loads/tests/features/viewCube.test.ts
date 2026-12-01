import { describe, expect, it } from 'vitest';
import { OrthographicCamera, PerspectiveCamera, Vector3 } from 'three';
import { syncViewCubeCamera } from '@packages-diagram-loads/features/view-cube';

const mainCameraAt = (position: Vector3, up = new Vector3(0, 1, 0)): PerspectiveCamera => {
	const camera = new PerspectiveCamera();
	camera.up.copy(up);
	camera.position.copy(position);
	camera.lookAt(0, 0, 0);
	camera.updateMatrixWorld();
	return camera;
};

const expectVectorClose = (actual: Vector3, expected: Vector3): void => {
	expect(actual.x).toBeCloseTo(expected.x, 6);
	expect(actual.y).toBeCloseTo(expected.y, 6);
	expect(actual.z).toBeCloseTo(expected.z, 6);
};

describe('syncViewCubeCamera', () => {
	it('copies the orientation of the main camera', () => {
		const main = mainCameraAt(new Vector3(0, 5, 10));
		const cube = new OrthographicCamera();
		syncViewCubeCamera(main, cube, 3);
		expect(cube.quaternion.equals(main.quaternion)).toBe(true);
	});

	it('looks at the origin from the direction of the main camera, at the given distance', () => {
		const main = mainCameraAt(new Vector3(0, 5, 10));
		const cube = new OrthographicCamera();
		syncViewCubeCamera(main, cube, 3);
		expect(cube.position.length()).toBeCloseTo(3, 6);
		expectVectorClose(cube.position.clone().normalize(), main.position.clone().normalize());
	});

	it('ignores where the main camera looks at: panning does not move the cube', () => {
		const main = mainCameraAt(new Vector3(0, 5, 10));
		const panned = main.clone();
		panned.position.add(new Vector3(7, -2, 4));
		const a = new OrthographicCamera();
		const b = new OrthographicCamera();
		syncViewCubeCamera(main, a);
		syncViewCubeCamera(panned, b);
		expectVectorClose(a.position, b.position);
	});

	it('keeps the roll of the main camera', () => {
		const main = mainCameraAt(new Vector3(0, 0, 10), new Vector3(1, 0, 0));
		const cube = new OrthographicCamera();
		syncViewCubeCamera(main, cube);
		const mainUp = new Vector3(0, 1, 0).applyQuaternion(main.quaternion);
		const cubeUp = new Vector3(0, 1, 0).applyQuaternion(cube.quaternion);
		expectVectorClose(cubeUp, mainUp);
		expectVectorClose(cubeUp, new Vector3(1, 0, 0));
	});
});
