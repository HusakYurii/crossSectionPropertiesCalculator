import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { CANVAS_COLORS } from '@/shared/styles/canvasColors';
import { GRID } from '../constants/canvasInteraction';
import { GRID_STYLE } from '../constants/canvasStyle';
import { getGridSpacing } from './gridSpacing';

const vertexShader = /* glsl */ `
	varying vec2 vFloor;

	void main() {
		vec4 world = modelMatrix * vec4(position, 1.0);
		vFloor = world.xz;
		gl_Position = projectionMatrix * viewMatrix * world;
	}
`;

const fragmentShader = /* glsl */ `
	uniform float uStep;
	uniform float uMajorEvery;
	uniform float uPixelRatio;
	uniform vec3 uMinorColor;
	uniform vec3 uMajorColor;
	uniform float uMinorWidth;
	uniform float uMajorWidth;
	uniform float uFadeFromPx;
	uniform float uFadeToPx;

	varying vec2 vFloor;

	// how much of this pixel a line of the grid with the given cell covers (0 to 1), anti-aliased, faded out
	// where the cells are too small on screen to be drawn without moire
	float lineCoverage(float cell, float widthCssPx) {
		vec2 coord = vFloor / cell;
		// cells per framebuffer pixel, along x and z
		// (never 0: a pixel the plane covers exactly edge-on would divide by it)
		vec2 cellsPerPx = max(fwidth(coord), vec2(1e-6));
		// framebuffer px from the nearest line, along x and z
		vec2 distPx = abs(fract(coord - 0.5) - 0.5) / cellsPerPx;
		float halfWidthPx = 0.5 * widthCssPx * uPixelRatio;
		float coverage = clamp(halfWidthPx + 0.5 - min(distPx.x, distPx.y), 0.0, 1.0);

		float cellCssPx = 1.0 / (max(cellsPerPx.x, cellsPerPx.y) * uPixelRatio);
		return coverage * smoothstep(uFadeToPx, uFadeFromPx, cellCssPx);
	}

	void main() {
		float minor = lineCoverage(uStep, uMinorWidth);
		float major = lineCoverage(uStep * uMajorEvery, uMajorWidth);

		// a major line is drawn over the minor one it lies on
		float alpha = max(minor, major);
		if (alpha <= 0.0) {
			discard;
		}
		vec3 color = mix(uMinorColor, uMajorColor, major / alpha);
		gl_FragColor = vec4(color, alpha);

		#include <colorspace_fragment>
	}
`;

/**
 * The floor grid of a 3D view, on the XZ plane, in the minor and major colors of the cs-calculator grid.
 * Like the 2D grid, its spacing follows the zoom (see getGridSpacing): the zoom is measured at the orbit target, so
 * call `update` on every frame. The floor itself is fixed in the world (GRID.SIZE), so zooming in brings it closer like
 * a real floor. The lines are drawn by a shader on a single plane, so a 1 cm grid over the whole floor costs the same
 * as a 100 m one, the lines are anti-aliased, and far off, where the cells get too small, they fade out
 * (GRID.DENSITY_FADE).
 */
export class Grid3D extends Mesh<PlaneGeometry, ShaderMaterial> {
	constructor() {
		const geometry = new PlaneGeometry(GRID.SIZE, GRID.SIZE);
		// the plane is made on XY; lying it down puts it on XZ, facing up
		geometry.rotateX(-Math.PI / 2);

		const material = new ShaderMaterial({
			vertexShader,
			fragmentShader,
			uniforms: {
				uStep: { value: GRID.MIN_STEP },
				uMajorEvery: { value: 10 },
				uPixelRatio: { value: 1 },
				// Color converts the sRGB hex to the renderer's working space; colorspace_fragment converts it back
				uMinorColor: { value: new Color(CANVAS_COLORS.GRID_MINOR) },
				uMajorColor: { value: new Color(CANVAS_COLORS.GRID_MAJOR) },
				uMinorWidth: { value: GRID_STYLE.MINOR_LINE_WIDTH },
				uMajorWidth: { value: GRID_STYLE.MAJOR_LINE_WIDTH },
				uFadeFromPx: { value: GRID.DENSITY_FADE.FROM_CELL_PX },
				uFadeToPx: { value: GRID.DENSITY_FADE.TO_CELL_PX },
			},
			transparent: true,
			depthWrite: false,
			// seen from below the floor too
			side: DoubleSide,
			// pushed back a little, so lines lying on the floor (the X and Z axes) are drawn over the grid, not into it
			polygonOffset: true,
			polygonOffsetFactor: 1,
			polygonOffsetUnits: 1,
		});

		super(geometry, material);
		// the floor is part of the background: drawn before everything else that is transparent
		this.renderOrder = -1;
	}

	/**
	 * Follows the camera: picks the spacing from `cssPxPerUnit`, the zoom at the orbit target (see getCssPxPerUnitAt).
	 * `pixelRatio` is the renderer's, framebuffer px per CSS px, so the line widths and the fade stay in CSS px.
	 */
	update(cssPxPerUnit: number, pixelRatio: number): void {
		if (!Number.isFinite(cssPxPerUnit) || cssPxPerUnit <= 0) {
			return;
		}
		const { step, majorEvery } = getGridSpacing(cssPxPerUnit);
		const { uniforms } = this.material;
		uniforms.uStep.value = step;
		uniforms.uMajorEvery.value = majorEvery;
		uniforms.uPixelRatio.value = pixelRatio;
	}

	dispose(): void {
		this.geometry.dispose();
		this.material.dispose();
	}
}
