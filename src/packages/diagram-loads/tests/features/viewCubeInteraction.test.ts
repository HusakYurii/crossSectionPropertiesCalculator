import { describe, expect, it } from 'vitest';
import type { Intersection } from 'three';
import { pickViewCubePart } from '@packages-diagram-loads/features/services/ViewCubeInteractionService';

const hit = (materialIndex?: number): Intersection =>
	({ distance: 1, point: undefined, object: undefined, face: materialIndex === undefined ? null : { materialIndex } }) as unknown as Intersection;

describe('pickViewCubePart', () => {
	it('passes valid indices through', () => {
		expect(pickViewCubePart([hit(0)])).toBe(0);
		expect(pickViewCubePart([hit(13)])).toBe(13);
	});

	it('gives null for no hit, a hit without a face and an index out of range', () => {
		expect(pickViewCubePart([])).toBeNull();
		expect(pickViewCubePart([hit()])).toBeNull();
		expect(pickViewCubePart([hit(14)])).toBeNull();
		expect(pickViewCubePart([hit(-1)])).toBeNull();
	});

	it('counts only the nearest hit', () => {
		expect(pickViewCubePart([hit(2), hit(5)])).toBe(2);
		expect(pickViewCubePart([hit(), hit(5)])).toBeNull();
	});
});
