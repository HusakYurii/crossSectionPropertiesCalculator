import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { VIEW_CUBE_PARTS, createTruncatedCubeGeometry } from '@packages-diagram-loads/features/view-cube/truncatedCubeGeometry';
import { VIEW_CUBE_STYLE } from '@packages-diagram-loads/features/view-cube/viewCubeStyle';

const geometry = createTruncatedCubeGeometry(VIEW_CUBE_STYLE.CORNER_CUT);
const position = geometry.getAttribute('position');
const point = (i: number) => new Vector3().fromBufferAttribute(position, i);

// label name -> [outward normal, label up, the screen right of the matching view]
const FACE_TABLE: Record<string, [Vector3, Vector3, Vector3]> = {
	Right: [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, -1)],
	Left: [new Vector3(-1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)],
	Top: [new Vector3(0, 1, 0), new Vector3(0, 0, -1), new Vector3(1, 0, 0)],
	Bottom: [new Vector3(0, -1, 0), new Vector3(0, 0, 1), new Vector3(1, 0, 0)],
	Front: [new Vector3(0, 0, 1), new Vector3(0, 1, 0), new Vector3(1, 0, 0)],
	Back: [new Vector3(0, 0, -1), new Vector3(0, 1, 0), new Vector3(-1, 0, 0)],
};

describe('createTruncatedCubeGeometry', () => {
	it('has 14 groups, one per part, and 6 * 24 + 8 * 3 vertices', () => {
		expect(geometry.groups).toHaveLength(14);
		geometry.groups.forEach((group, i) => expect(group.materialIndex).toBe(i));
		expect(position.count).toBe(6 * 24 + 8 * 3);
	});

	it('draws every triangle counter-clockwise seen from outside', () => {
		for (let i = 0; i < position.count; i += 3) {
			const [p0, p1, p2] = [point(i), point(i + 1), point(i + 2)];
			const normal = p1.clone().sub(p0).cross(p2.clone().sub(p0));
			const centroid = p0.clone().add(p1).add(p2).divideScalar(3);
			expect(normal.dot(centroid)).toBeGreaterThan(0);
		}
	});

	it('stays inside the cube and has no corner point', () => {
		for (let i = 0; i < position.count; i++) {
			const p = point(i);
			expect(Math.max(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z))).toBeLessThanOrEqual(0.5 + 1e-9);
			expect(Math.min(Math.abs(p.x), Math.abs(p.y), Math.abs(p.z))).toBeLessThan(0.5 - 1e-9);
		}
	});
});

describe('VIEW_CUBE_PARTS', () => {
	it('lists 6 faces and then 8 distinct corners', () => {
		expect(VIEW_CUBE_PARTS).toHaveLength(14);
		const corners = VIEW_CUBE_PARTS.slice(6);
		expect(corners.every((part) => part.kind === 'corner')).toBe(true);
		const keys = corners.map((part) => (part.kind === 'corner' ? part.direction.toArray().join(',') : ''));
		expect(new Set(keys).size).toBe(8);
	});

	it('matches the face table: the target, the normal and the label right of each face', () => {
		const faceTargets: Record<string, [string, boolean]> = {
			Right: ['right', false], Left: ['right', true], Back: ['front', true],
			Front: ['front', false], Top: ['top', false], Bottom: ['top', true],
		};
		VIEW_CUBE_PARTS.slice(0, 6).forEach((part, i) => {
			if (part.kind !== 'face') {
				throw new Error('expected a face');
			}
			expect([part.side, part.reversed]).toEqual(faceTargets[part.label]);
			const [n, v, right] = FACE_TABLE[part.label];
			// the face's vertices lie on its normal side, 0.5 away
			const start = geometry.groups[i].start;
			expect(point(start).dot(n)).toBeCloseTo(0.5, 9);
			// the texture's u runs along the screen right of the matching view and its v along the label up, read from the
			// geometry's own uv attribute: a mirrored or turned label fails here
			const uv = geometry.getAttribute('uv');
			const { start: groupStart, count } = geometry.groups[i];
			for (let k = groupStart; k < groupStart + count; k++) {
				const p = point(k);
				expect(uv.getX(k)).toBeCloseTo(p.dot(right) + 0.5, 6);
				expect(uv.getY(k)).toBeCloseTo(p.dot(v) + 0.5, 6);
			}
		});
	});
});
