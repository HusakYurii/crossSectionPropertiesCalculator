import { Box3, type InterleavedBufferAttribute } from 'three';
import type { LineSegments2 } from 'three/examples/jsm/lines/LineSegments2.js';
import type { LineSegmentsGeometry } from 'three/examples/jsm/lines/LineSegmentsGeometry.js';

/**
 * Writes the one segment of a LineSegmentsGeometry in place. The first write creates the buffers (setPositions); the
 * next ones reuse them, since replacing the attributes on every move would leave the old GPU buffers behind.
 * The bounds are redone, so frustum culling stays right.
 */
export function writeSegment(geometry: LineSegmentsGeometry, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
	const start = geometry.attributes.instanceStart;
	if (!start) {
		geometry.setPositions([ax, ay, az, bx, by, bz]);
		return;
	}
	const buffer = (start as InterleavedBufferAttribute).data;
	const array = buffer.array;
	array[0] = ax;
	array[1] = ay;
	array[2] = az;
	array[3] = bx;
	array[4] = by;
	array[5] = bz;
	buffer.needsUpdate = true;
	geometry.computeBoundingBox();
	geometry.computeBoundingSphere();
}

/** Makes a hidden segment count for nothing in a Box3.expandByObject (fit to screen), without freeing its buffers */
export function emptyBounds(geometry: LineSegmentsGeometry): void {
	if (geometry.boundingBox) {
		geometry.boundingBox.makeEmpty();
	} else {
		geometry.boundingBox = new Box3();
	}
}

/**
 * Writes the dash distances of the one segment of a line in place (0 at the start, the length at the end), after
 * writeSegment. LineSegments2.computeLineDistances makes new buffers on every call, so it only runs for the first one.
 */
export function writeSegmentDistance(line: LineSegments2, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
	const end = line.geometry.attributes.instanceDistanceEnd;
	if (!end) {
		line.computeLineDistances();
		return;
	}
	const buffer = (end as InterleavedBufferAttribute).data;
	buffer.array[0] = 0;
	buffer.array[1] = Math.hypot(bx - ax, by - ay, bz - az);
	buffer.needsUpdate = true;
}
