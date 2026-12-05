import { Vector2, Vector3 } from 'three';
import { worldToClient } from '@packages-diagram-loads/canvas/viewportMath';
import type { ViewCamera } from '@packages-diagram-loads/canvas/viewportMath.types';
import type { FbdPoint, JointUID } from '@packages-diagram-loads/store/fbdStore.types';
import { AXIS_INDICATOR_STYLE } from '@packages-diagram-loads/features/axis-indicator';
import { STRUCTURE_STYLE } from './structureStyle';
import type { JointLabelsProps, ViewportSize } from './JointLabels.types';


const AXES = ['x', 'y', 'z'] as const;
/** each coordinate in the colour of its axis, as the axis indicator shows them */
const AXIS_COLORS = { x: AXIS_INDICATOR_STYLE.X_COLOR, y: AXIS_INDICATOR_STYLE.Y_COLOR, z: AXIS_INDICATOR_STYLE.Z_COLOR } as const;
/** the space between two coordinates of a label */
const PART_GAP = '0.6em';

type Label = {
	element: HTMLElement;
	/** one span per coordinate, "X 1.2", in the colour of its axis */
	parts: Record<(typeof AXES)[number], HTMLElement>;
	/** the world point, kept here so a camera change can place it again */
	point: Vector3;
	/** the values the text shows, NaN before the first write */
	x: number;
	y: number;
	z: number;
	/** the last CSS px offset written, NaN when hidden */
	left: number;
	top: number;
};

const _client = new Vector2();

/** a coordinate in m as the label shows it: at most 3 decimals (1 mm, as the store keeps them), never "-0" */
export function formatCoordinate(value: number): string {
	return String(Number(value.toFixed(3)) || 0);
}

/** the text of one coordinate of a label: "X 1.2" */
export function formatAxisPart(axis: 'x' | 'y' | 'z', value: number): string {
	return `${axis.toUpperCase()} ${formatCoordinate(value)}`;
}

/**
 * The X, Y, Z of every joint, as small HTML labels next to the joints (WebGL has no screen-space text), plus one for
 * the cursor preview of the Joint tool. They ignore the mouse, so the editor and the orbit controls still get every
 * event. Labels are added and removed by id, never rebuilt; the text is written only when a value changed, the
 * position only when the screen point moved. The FBDStructureRenderer drives it from its frame.
 */
export class JointLabels {
	private _props: JointLabelsProps;
	private _layer: HTMLElement;
	private _labels = new Map<JointUID, Label>();
	private _preview: Label;
	private _previewShown = false;

	constructor(props: JointLabelsProps) {
		this._props = props;
		this._layer = this._createElement('div');
		Object.assign(this._layer.style, {
			position: 'absolute',
			left: '0',
			top: '0',
			width: '0',
			height: '0',
			overflow: 'visible',
			pointerEvents: 'none',
			userSelect: 'none',
		} satisfies Partial<CSSStyleDeclaration>);
		props.container.appendChild(this._layer);
		this._preview = this._createLabel(true);
	}

	/** the number of joint labels, the preview not counted */
	get size(): number {
		return this._labels.size;
	}

	/** the text of a joint's label, "X 1.2  Y 0  Z -2", if it has one */
	getText(id: JointUID): string | undefined {
		const label = this._labels.get(id);
		return label ? this._textOf(label) : undefined;
	}

	/** the text of the preview label, or null while it is hidden */
	getPreviewText(): string | null {
		return this._previewShown ? this._textOf(this._preview) : null;
	}

	/** adds and removes labels to match the joints, and rewrites the text of those that changed. Call place after */
	sync(joints: Readonly<Record<JointUID, FbdPoint>>): void {
		for (const [id, label] of this._labels) {
			if (!(id in joints)) {
				label.element.remove();
				this._labels.delete(id);
			}
		}
		for (const id in joints) {
			let label = this._labels.get(id);
			if (!label) {
				label = this._createLabel(false);
				this._labels.set(id, label);
			}
			const point = joints[id]!;
			this._setPoint(label, point.x, point.y, point.z);
		}
	}

	/** shows the preview label at `point`, or hides it with null */
	setPreview(point: Vector3 | null): void {
		if (!point) {
			if (this._previewShown) {
				this._previewShown = false;
				this._hide(this._preview);
			}
			return;
		}
		this._previewShown = true;
		this._setPoint(this._preview, point.x, point.y, point.z);
		this._placeLabel(this._preview, this._props.getCamera(), this._props.getViewportSize());
	}

	/** moves every label to the screen point of its joint: after a sync, and when the camera or the viewport changed */
	place(): void {
		const camera = this._props.getCamera();
		camera.updateMatrixWorld();
		const viewport = this._props.getViewportSize();
		for (const label of this._labels.values()) {
			this._placeLabel(label, camera, viewport);
		}
		if (this._previewShown) {
			this._placeLabel(this._preview, camera, viewport);
		}
	}

	/** removes the layer and every label */
	dispose(): void {
		this._labels.clear();
		this._layer.remove();
	}

	private _setPoint(label: Label, x: number, y: number, z: number): void {
		label.point.set(x, y, z);
		// only the coordinates that changed: a drag along one axis rewrites one span
		if (x !== label.x) {
			label.x = x;
			label.parts.x.textContent = formatAxisPart('x', x);
		}
		if (y !== label.y) {
			label.y = y;
			label.parts.y.textContent = formatAxisPart('y', y);
		}
		if (z !== label.z) {
			label.z = z;
			label.parts.z.textContent = formatAxisPart('z', z);
		}
	}

	private _textOf(label: Label): string {
		return AXES.map((axis) => label.parts[axis].textContent).join('  ');
	}

	private _placeLabel(label: Label, camera: ViewCamera, viewport: ViewportSize): void {
		const { width, height } = viewport;
		const client = width > 0 && height > 0
			? worldToClient(camera, label.point, { left: 0, top: 0, width, height }, _client)
			: null;
		if (!client || client.x < 0 || client.y < 0 || client.x > width || client.y > height) {
			this._hide(label);
			return;
		}
		const left = Math.round(client.x + STRUCTURE_STYLE.LABEL_OFFSET_X_PX);
		const top = Math.round(client.y + STRUCTURE_STYLE.LABEL_OFFSET_Y_PX);
		if (left === label.left && top === label.top) {
			return;
		}
		label.left = left;
		label.top = top;
		label.element.style.transform = `translate(${left}px, ${top}px)`;
		label.element.style.display = '';
	}

	private _hide(label: Label): void {
		if (Number.isNaN(label.left)) {
			return;
		}
		label.left = NaN;
		label.top = NaN;
		label.element.style.display = 'none';
	}

	private _createLabel(preview: boolean): Label {
		const element = this._createElement('div');
		Object.assign(element.style, {
			position: 'absolute',
			left: '0',
			top: '0',
			display: 'none',
			padding: '1px 4px',
			borderRadius: '3px',
			background: STRUCTURE_STYLE.LABEL_BACKGROUND,
			fontSize: `${STRUCTURE_STYLE.LABEL_FONT_SIZE_PX}px`,
			lineHeight: '1.3',
			fontVariantNumeric: 'tabular-nums',
			whiteSpace: 'nowrap',
			opacity: preview ? '0.7' : '1',
		} satisfies Partial<CSSStyleDeclaration>);
		const parts = {} as Label['parts'];
		for (const axis of AXES) {
			const part = this._createElement('span');
			part.style.color = AXIS_COLORS[axis];
			if (axis !== 'x') {
				part.style.marginLeft = PART_GAP;
			}
			element.appendChild(part);
			parts[axis] = part;
		}
		this._layer.appendChild(element);
		return { element, parts, point: new Vector3(), x: NaN, y: NaN, z: NaN, left: NaN, top: NaN };
	}

	private _createElement(tag: string): HTMLElement {
		return this._props.container.ownerDocument.createElement(tag);
	}
}
