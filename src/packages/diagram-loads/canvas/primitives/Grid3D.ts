import { Color, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { CANVAS_COLORS } from '@/shared/styles/canvasColors';
import type { CanvasTransformState } from '../services/CanvasTransformService.types';
import type { GridAxis, GridPlane } from './Grid3D.types';

/** The floor grid. Its spacing follows the zoom, see CanvasTransformService. */
export const GRID = {
	/** the finest spacing, in world units (m): 1 cm */
	MIN_STEP: 0.01,
	/** the narrowest a grid cell gets on screen at the orbit target, in CSS px: the spacing grows until the cells are this wide */
	MIN_CELL_PX: 10,
	/** the spacing climbs a 1-2-5 ladder: these mantissas times 1, 10, 100 ... */
	STEP_MANTISSAS: [1, 2, 5],
	/**
	 * the side of the floor plane, in world units (m), centered on the origin. The floor is fixed in the world, so it
	 * comes closer and its edge moves out of the view as the camera zooms in, like a real floor; a floor sized by the
	 * zoom looks the same at every zoom, and the snap of the step then reads as the camera moving back.
	 * 400 m reaches 200 m from the origin each way, which is enough for a structure; the AxesGizmo axes span the same
	 */
	SIZE: 400,
	/**
	 * where the cells get smaller on screen than the grid can show without moiré, a family of lines fades out as its
	 * spacing shrinks from FROM_CELL_PX to TO_CELL_PX (CSS px); the major lines, with bigger cells, reach further. Each
	 * family is measured apart: the lines across the view at the scale point are never under GRID.MIN_CELL_PX, so they
	 * never fade there; the lines along a low view are squashed by the sine of the camera elevation and fade first
	 * (with these values from below about 24 degrees, at the smallest cell)
	 */
	DENSITY_FADE: {
		FROM_CELL_PX: 4,
		TO_CELL_PX: 2,
	},
} as const;

/** the axis a grid plane is perpendicular to: z for xy, y for xz, x for yz */
export function getPlaneNormalAxis(plane: GridPlane): GridAxis {
	return plane === 'xy' ? 'z' : plane === 'xz' ? 'y' : 'x';
}

/** The floor grid. WebGL has no line width, so the lines are drawn by a shader and the widths are its own. */
const GRID_STYLE = {
	/** in CSS px, like the 2D GRID_STYLE at the usual canvas px ratio of 2 */
	MINOR_LINE_WIDTH: 0.75,
	MAJOR_LINE_WIDTH: 1.25,
} as const;

const vertexShader = /* glsl */ `
	varying vec2 vFloor;

	void main() {
		vec4 world = modelMatrix * vec4(position, 1.0);
		// the grid is centered on the origin, unscaled, and only turned in 90 degree steps, so its local XY are the world
		// coordinates in its plane
		vFloor = position.xy;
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
	// the two families of lines in the plane (constant x and constant y, in the grid's own coordinates) are measured apart: looked at from a low angle, the cells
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

		// the line through the origin of each family is left out: the AxesGizmo axis lying on it is drawn there instead,
		// and the two would z-fight. The nearest line's index is 0 only around that line
		coverage *= vec2(notEqual(floor(coord + 0.5), vec2(0.0)));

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
 * The floor grid of a 3D view: on the XZ floor of the Y-up world, turned to XY or YZ by the Front and Right views, in the minor and major colors of the cs-calculator grid.
 * Like the 2D grid, its spacing follows the zoom: CanvasTransformService measures it where the view meets the floor
 * and picks the spacing, so call `update` with its state on every view change. The floor itself is fixed in the world
 * (GRID.SIZE), so zooming in brings it closer like a real floor. The lines are drawn by a shader on a single plane, so a 1 cm grid over the whole floor costs the same
 * as a 100 m one, the lines are anti-aliased, and where the cells get too small on screen (far off, or squashed along a
 * low view) they fade out (GRID.DENSITY_FADE).
 */
export class Grid3D extends Mesh<PlaneGeometry, ShaderMaterial> {
	private _plane: GridPlane = 'xz';
	private _planeSet = false;

	constructor() {
		const geometry = new PlaneGeometry(GRID.SIZE, GRID.SIZE);
		// PlaneGeometry is made on XY; setPlane lies it down on the XZ floor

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
			// pushed back a little, so lines lying on the grid's plane are drawn over it, not into it
			polygonOffset: true,
			polygonOffsetFactor: 1,
			polygonOffsetUnits: 1,
		});

		super(geometry, material);
		// the floor is part of the background: drawn before everything else that is transparent
		this.renderOrder = -1;
		this.setPlane('xz');
	}

	get plane(): GridPlane {
		return this._plane;
	}

	/** the axis the grid plane is perpendicular to: z for xy, y for xz, x for yz */
	get normalAxis(): GridAxis {
		return getPlaneNormalAxis(this._plane);
	}

	/** turns the grid to a world plane; the side views show it in the plane they look at */
	setPlane(plane: GridPlane): void {
		// called on every frame of a view turn: only a change touches the matrix
		if (this._planeSet && plane === this._plane) {
			return;
		}
		this._planeSet = true;
		this._plane = plane;
		if (plane === 'xy') {
			this.rotation.set(0, 0, 0);
		} else if (plane === 'xz') {
			// facing up, +Y
			this.rotation.set(-Math.PI / 2, 0, 0);
		} else {
			this.rotation.set(0, Math.PI / 2, 0);
		}
		this.updateMatrixWorld();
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
