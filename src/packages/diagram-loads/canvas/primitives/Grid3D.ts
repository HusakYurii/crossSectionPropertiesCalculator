import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { CANVAS_COLORS } from '@/shared/styles/canvasColors';
import { GRID } from '../constants/canvasInteraction';
import { GRID_STYLE } from '../constants/canvasStyle';
import type { CanvasTransformState } from '../services/CanvasTransformService.types';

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
	// the lines along z (constant x) and along x (constant z) are measured apart: looked at from a low angle, the cells
	// are squashed along the view, and only the lines that crowd together there fade, not the ones across the view
	float lineCoverage(float cell, float widthCssPx) {
		vec2 coord = vFloor / cell;
		// cells per framebuffer pixel across each family of lines: the length of the screen gradient, not fwidth, whose
		// |dx| + |dy| overstates it up to 1.41 times for lines running diagonally on screen
		// (never 0: a pixel the plane covers exactly edge-on would divide by it)
		vec2 cellsPerPx = max(
			vec2(
				length(vec2(dFdx(coord.x), dFdy(coord.x))),
				length(vec2(dFdx(coord.y), dFdy(coord.y)))
			),
			vec2(1e-6)
		);
		// framebuffer px from the nearest line of each family
		vec2 distPx = abs(fract(coord - 0.5) - 0.5) / cellsPerPx;
		float halfWidthPx = 0.5 * widthCssPx * uPixelRatio;
		vec2 coverage = clamp(halfWidthPx + 0.5 - distPx, 0.0, 1.0);

		vec2 cellCssPx = 1.0 / (cellsPerPx * uPixelRatio);
		vec2 fade = smoothstep(vec2(uFadeToPx), vec2(uFadeFromPx), cellCssPx);
		return max(coverage.x * fade.x, coverage.y * fade.y);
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
 * Like the 2D grid, its spacing follows the zoom: CanvasTransformService measures it where the view meets the floor
 * and picks the spacing, so call `update` with its state on every view change. The floor itself is fixed in the world
 * (GRID.SIZE), so zooming in brings it closer like a real floor. The lines are drawn by a shader on a single plane, so a 1 cm grid over the whole floor costs the same
 * as a 100 m one, the lines are anti-aliased, and where the cells get too small on screen (far off, or squashed along a
 * low view) they fade out (GRID.DENSITY_FADE).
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
	 * Follows the camera: draws the spacing CanvasTransformService picked. The pixel ratio (framebuffer px per CSS px)
	 * keeps the line widths and the fade in CSS px.
	 */
	update(state: Readonly<CanvasTransformState>): void {
		if (!state.isValid) {
			return;
		}
		const { uniforms } = this.material;
		uniforms.uStep.value = state.gridStep;
		uniforms.uMajorEvery.value = state.gridMajorEvery;
		uniforms.uPixelRatio.value = state.pixelRatio;
	}

	dispose(): void {
		this.geometry.dispose();
		this.material.dispose();
	}
}
