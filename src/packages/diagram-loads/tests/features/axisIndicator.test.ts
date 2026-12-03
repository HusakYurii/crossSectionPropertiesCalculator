import { describe, expect, it } from 'vitest';
import { Box3, MeshBasicMaterial, Vector3 } from 'three';
import { AXIS_INDICATOR_AXES, AXIS_INDICATOR_STYLE, createArrowGeometries, createAxisArrow } from '@packages-diagram-loads/features/axis-indicator';

const geometries = createArrowGeometries();
const material = new MeshBasicMaterial();

const arrowBounds = (direction: Vector3): Box3 => {
	const arrow = createAxisArrow(direction, geometries, material);
	arrow.updateMatrixWorld(true);
	return new Box3().setFromObject(arrow);
};

describe('axis indicator arrows', () => {
	it('has one arrow per world axis, labelled X, Y and Z', () => {
		expect(AXIS_INDICATOR_AXES.map((axis) => axis.label)).toEqual(['X', 'Y', 'Z']);
	});

	it.each(AXIS_INDICATOR_AXES.map((axis) => [axis.label, axis.direction] as const))(
		'the %s arrow runs from the origin to its tip along the axis',
		(_label, direction) => {
			const box = arrowBounds(direction);
			const { ARROW_LENGTH_PX, CONE_DIAMETER_PX } = AXIS_INDICATOR_STYLE;
			// along the axis: from 0 to the arrow length
			expect(box.min.dot(direction)).toBeCloseTo(0, 6);
			expect(box.max.dot(direction)).toBeCloseTo(ARROW_LENGTH_PX, 6);
			// across it: no wider than the cone
			const size = box.getSize(new Vector3());
			const across = size.clone().sub(direction.clone().multiplyScalar(size.dot(direction)));
			expect(Math.max(across.x, across.y, across.z)).toBeLessThanOrEqual(CONE_DIAMETER_PX + 1e-6);
		},
	);
});
