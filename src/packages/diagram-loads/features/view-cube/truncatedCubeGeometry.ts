import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import type { ViewCubeTarget } from './truncatedCubeGeometry.types';

const HALF = 0.5;

/**
 * a face of the cube: its outward normal and the direction its label points up, in the Y-up world. The side faces read
 * with Y up; Top reads with the Front face toward the viewer (-Z up), Bottom the other way (+Z up)
 */
type FaceSpec = { n: Vector3; v: Vector3; target: ViewCubeTarget };

const FACES: readonly FaceSpec[] = [
	{ n: new Vector3(1, 0, 0), v: new Vector3(0, 1, 0), target: { kind: 'face', side: 'right', reversed: false, label: 'Right' } },
	{ n: new Vector3(-1, 0, 0), v: new Vector3(0, 1, 0), target: { kind: 'face', side: 'right', reversed: true, label: 'Left' } },
	{ n: new Vector3(0, 1, 0), v: new Vector3(0, 0, -1), target: { kind: 'face', side: 'top', reversed: false, label: 'Top' } },
	{ n: new Vector3(0, -1, 0), v: new Vector3(0, 0, 1), target: { kind: 'face', side: 'top', reversed: true, label: 'Bottom' } },
	{ n: new Vector3(0, 0, 1), v: new Vector3(0, 1, 0), target: { kind: 'face', side: 'front', reversed: false, label: 'Front' } },
	{ n: new Vector3(0, 0, -1), v: new Vector3(0, 1, 0), target: { kind: 'face', side: 'front', reversed: true, label: 'Back' } },
];

const CORNER_SIGNS = [1, -1] as const;
const CORNER_DIRECTIONS: Vector3[] = [];
for (const sx of CORNER_SIGNS) {
	for (const sy of CORNER_SIGNS) {
		for (const sz of CORNER_SIGNS) {
			CORNER_DIRECTIONS.push(new Vector3(sx, sy, sz));
		}
	}
}

/**
 * the parts of the cube in material group order: the 6 octagonal faces, then the 8 corner triangles. A group's material
 * index is its index here, so a raycast hit's face.materialIndex names the part
 */
export const VIEW_CUBE_PARTS: readonly ViewCubeTarget[] = [
	...FACES.map((face) => face.target),
	...CORNER_DIRECTIONS.map((direction): ViewCubeTarget => ({ kind: 'corner', direction })),
];

/** a unit cube centered on the origin with every corner cut `cut` along each of its three edges (0 < cut < 0.5) */
export function createTruncatedCubeGeometry(cut: number): BufferGeometry {
	const positions: number[] = [];
	const normals: number[] = [];
	const uvs: number[] = [];
	const geometry = new BufferGeometry();
	let partIndex = 0;

	const push = (point: Vector3, normal: Vector3, u: number, v: number) => {
		positions.push(point.x, point.y, point.z);
		normals.push(normal.x, normal.y, normal.z);
		uvs.push(u, v);
	};

	const inner = HALF - cut;
	// counter-clockwise seen from outside, because u × v = n
	const octagon: readonly (readonly [number, number])[] = [
		[HALF, inner], [inner, HALF], [-inner, HALF], [-HALF, inner],
		[-HALF, -inner], [-inner, -HALF], [inner, -HALF], [HALF, -inner],
	];

	for (const { n, v } of FACES) {
		// the label's right, so it reads upright and unmirrored seen from outside
		const u = new Vector3().crossVectors(v, n);
		const center = n.clone().multiplyScalar(HALF);
		const vertex = (a: number, b: number) => center.clone().addScaledVector(u, a).addScaledVector(v, b);

		// a fan from the face center
		for (let i = 0; i < octagon.length; i++) {
			const [a0, b0] = octagon[i];
			const [a1, b1] = octagon[(i + 1) % octagon.length];
			push(center, n, HALF, HALF);
			push(vertex(a0, b0), n, a0 + HALF, b0 + HALF);
			push(vertex(a1, b1), n, a1 + HALF, b1 + HALF);
		}
		geometry.addGroup(partIndex * 24, 24, partIndex);
		partIndex++;
	}

	let start = FACES.length * 24;
	for (const direction of CORNER_DIRECTIONS) {
		const { x: sx, y: sy, z: sz } = direction;
		const corner = direction.clone().multiplyScalar(HALF);
		const p0 = corner.clone().sub(new Vector3(sx * cut, 0, 0));
		let p1 = corner.clone().sub(new Vector3(0, sy * cut, 0));
		let p2 = corner.clone().sub(new Vector3(0, 0, sz * cut));
		// counter-clockwise seen from outside
		const facing = new Vector3().subVectors(p1, p0).cross(new Vector3().subVectors(p2, p0)).dot(corner);
		if (facing < 0) {
			[p1, p2] = [p2, p1];
		}
		const normal = direction.clone().normalize();
		// the corner texture is plain, so the UV only has to land inside it
		for (const point of [p0, p1, p2]) {
			push(point, normal, 0.5, 0.5);
		}
		geometry.addGroup(start, 3, partIndex);
		start += 3;
		partIndex++;
	}

	geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
	geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
	geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
	geometry.computeBoundingSphere();
	return geometry;
}
