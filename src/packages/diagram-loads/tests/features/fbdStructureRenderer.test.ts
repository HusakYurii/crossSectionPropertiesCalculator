import { afterEach, describe, expect, it, vi } from 'vitest';
import { OrthographicCamera, type Mesh, PerspectiveCamera, Scene, Vector3, type Vector2, type WebGLRenderer } from 'three';
import { CanvasTransformService } from '@packages-diagram-loads/canvas/services/CanvasTransformService';
import type { UpdateCallback } from '@packages-diagram-loads/canvas/core/ThreeScene.types';
import type { ViewCamera } from '@packages-diagram-loads/canvas/viewportMath.types';
import { ElementViewCollection, FBDStructureRenderer } from '@packages-diagram-loads/services/fbd';
import {
	BarView,
	ElementView,
	PinnedSupportGlyph,
	createSupportGlyph,
	JointView,
	StructureResources,
	STRUCTURE_STYLE,
	SupportView,
} from '@packages-diagram-loads/features/free-body-diagram-viewer/components';
import { createCalculator } from '@packages-diagram-loads/store/createCalculator';
import { AXIS_INDICATOR_STYLE } from '@packages-diagram-loads/features/axis-indicator';

const VIEWPORT_HEIGHT = 600;

const makePerspective = (position: Vector3): PerspectiveCamera => {
	const camera = new PerspectiveCamera(60, 800 / VIEWPORT_HEIGHT, 0.01, 5000);
	camera.position.copy(position);
	camera.lookAt(0, 0, 0);
	camera.updateMatrixWorld();
	return camera;
};

const makeOrtho = (zoom: number): OrthographicCamera => {
	const camera = new OrthographicCamera(-4, 4, 3, -3, 0.01, 5000);
	camera.zoom = zoom;
	camera.position.set(0, 0, 10);
	camera.updateProjectionMatrix();
	camera.updateMatrixWorld();
	return camera;
};

/** the renderer on a plain Scene, the calculator's store and session, and a frame driven by hand */
type FakeElement = {
	style: Record<string, string>;
	textContent: string;
	children: FakeElement[];
	parent: FakeElement | null;
	ownerDocument: { createElement: () => FakeElement };
	appendChild: (child: FakeElement) => void;
	remove: () => void;
};

/** just enough of a DOM element for JointLabels in the node test environment */
const makeFakeElement = (): FakeElement => {
	const element: FakeElement = {
		style: {},
		textContent: '',
		children: [],
		parent: null,
		ownerDocument: { createElement: makeFakeElement },
		appendChild: (child) => {
			child.parent = element;
			element.children.push(child);
		},
		remove: () => {
			const parent = element.parent;
			if (parent) {
				parent.children.splice(parent.children.indexOf(element), 1);
				element.parent = null;
			}
		},
	};
	return element;
};

const setup = (initialCamera: ViewCamera = makePerspective(new Vector3(5, 5, 10)), labelContainer?: FakeElement) => {
	let camera = initialCamera;
	const calc = createCalculator({ id: 't' });
	const scene = new Scene();
	const listeners: UpdateCallback[] = [];
	const onUpdate = (callback: UpdateCallback) => {
		listeners.push(callback);
		return () => {
			listeners.splice(listeners.indexOf(callback), 1);
		};
	};
	const renderer = {
		getSize: (out: Vector2) => out.set(800, VIEWPORT_HEIGHT),
		getPixelRatio: () => 1,
	} as unknown as WebGLRenderer;
	const transform = new CanvasTransformService({
		getCamera: () => camera,
		renderer,
		getTarget: () => new Vector3(),
		onUpdate,
	});
	transform.initialize();
	const resources = new StructureResources();
	const resourcesDispose = vi.spyOn(resources, 'dispose');
	const renderer3d = new FBDStructureRenderer({
		scene,
		store: calc.store,
		session: calc.session,
		onUpdate,
		getCamera: () => camera,
		transform,
		resources,
		labelContainer: labelContainer as unknown as HTMLElement | undefined,
	});
	renderer3d.initialize();
	const frame = () => [...listeners].forEach((callback) => callback(16));
	return {
		calc,
		scene,
		renderer: renderer3d,
		transform,
		resources,
		resourcesDispose,
		frame,
		listeners,
		setCamera: (next: ViewCamera) => {
			camera = next;
		},
		getCamera: () => camera,
	};
};

afterEach(() => {
	vi.restoreAllMocks();
});

describe('FBDStructureRenderer membership', () => {
	it('draws a joint view per joint and a bar view per bar', () => {
		const { calc, renderer, frame } = setup();
		const a = calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		const b = calc.actions.addJoint({ x: 1, y: 0, z: 0 });
		const bar = calc.actions.addBar(a, b)!;
		frame();
		// the overlays group is the fourth child
		expect(renderer.group.children.filter((child) => child !== renderer.overlays.object)).toHaveLength(3);
		expect(renderer.getBarView(bar)).toBeDefined();
	});

	it('is an empty group with an empty store', () => {
		const { renderer, frame } = setup();
		frame();
		expect(renderer.group.children).toEqual([renderer.overlays.object]);
	});

	it('removes the views of a removed joint and disposes only what they own', () => {
		const { calc, renderer, resources, frame } = setup();
		const a = calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		const b = calc.actions.addJoint({ x: 1, y: 0, z: 0 });
		const bar = calc.actions.addBar(a, b)!;
		frame();
		const barView = renderer.getBarView(bar)!;
		const barDispose = vi.spyOn(barView, 'dispose');
		const sphereDispose = vi.spyOn(resources.jointGeometry, 'dispose');
		const materialDispose = vi.spyOn(resources.jointMaterials.normal, 'dispose');
		const barMaterialDispose = vi.spyOn(resources.barMaterials.normal, 'dispose');
		calc.actions.removeJoint(a);
		frame();
		expect(renderer.group.children.filter((child) => child !== renderer.overlays.object)).toHaveLength(1);
		expect(renderer.getBarView(bar)).toBeUndefined();
		expect(barDispose).toHaveBeenCalledTimes(1);
		expect(sphereDispose).not.toHaveBeenCalled();
		expect(materialDispose).not.toHaveBeenCalled();
		expect(barMaterialDispose).not.toHaveBeenCalled();
	});
});

describe('FBDStructureRenderer data sync', () => {
	it('moves a joint without rebuilding its view, and updates its bar in the same frame', () => {
		const { calc, renderer, frame } = setup();
		const a = calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		const b = calc.actions.addJoint({ x: 1, y: 0, z: 0 });
		const bar = calc.actions.addBar(a, b)!;
		frame();
		const view = renderer.getJointView(a)!;
		const mesh = view.object;
		calc.actions.setJointPosition(a, { x: 0, y: 2, z: 0 });
		frame();
		expect(renderer.getJointView(a)).toBe(view);
		expect(view.object).toBe(mesh);
		expect(mesh.position.y).toBe(2);
		const positions = renderer.getBarView(bar)!.object.geometry.attributes.instanceStart;
		expect(positions.getY(0)).toBe(2);
	});

	it('does no work on an idle frame', () => {
		const { calc, frame } = setup();
		const a = calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		const b = calc.actions.addJoint({ x: 1, y: 0, z: 0 });
		calc.actions.addBar(a, b);
		calc.actions.setSupport(a, 'pinned');
		frame();
		const setState = vi.spyOn(ElementView.prototype, 'setState');
		const joint = vi.spyOn(JointView.prototype, 'updateFromStore');
		const bar = vi.spyOn(BarView.prototype, 'updateFromStore');
		const support = vi.spyOn(SupportView.prototype, 'updateFromStore');
		const jointSize = vi.spyOn(JointView.prototype, 'updateScreenSize');
		const supportSize = vi.spyOn(SupportView.prototype, 'updateScreenSize');
		frame();
		frame();
		expect(joint).not.toHaveBeenCalled();
		expect(bar).not.toHaveBeenCalled();
		expect(support).not.toHaveBeenCalled();
		expect(jointSize).not.toHaveBeenCalled();
		expect(supportSize).not.toHaveBeenCalled();
		expect(setState).not.toHaveBeenCalled();
	});

	it('redoes the size on screen when the camera moves', () => {
		const { calc, frame, setCamera } = setup();
		const a = calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		calc.actions.setSupport(a, 'pinned');
		frame();
		const jointSize = vi.spyOn(JointView.prototype, 'updateScreenSize');
		const supportSize = vi.spyOn(SupportView.prototype, 'updateScreenSize');
		setCamera(makePerspective(new Vector3(8, 8, 16)));
		frame();
		expect(jointSize).toHaveBeenCalledTimes(1);
		expect(supportSize).toHaveBeenCalledTimes(1);
	});
});

describe('FBDStructureRenderer size on screen', () => {
	const expectSizes = (setupResult: ReturnType<typeof setup>, jointId: string, supportId: string) => {
		const { renderer, transform } = setupResult;
		const joint = renderer.getJointView(jointId)!.object;
		const support = renderer.getSupportView(supportId)!.object;
		const jointPx = joint.scale.x * transform.getCssPxPerUnitAt(joint.position) * 2;
		expect(Math.abs(jointPx - STRUCTURE_STYLE.JOINT_DIAMETER_PX) / STRUCTURE_STYLE.JOINT_DIAMETER_PX).toBeLessThan(1e-9);
		const supportPx = support.scale.x * transform.getCssPxPerUnitAt(support.position);
		expect(Math.abs(supportPx - STRUCTURE_STYLE.SUPPORT_SIZE_PX) / STRUCTURE_STYLE.SUPPORT_SIZE_PX).toBeLessThan(1e-9);
	};

	it.each([5, 15, 60])('keeps the size in px at a perspective distance of %d', (distance) => {
		const result = setup(makePerspective(new Vector3(0, 0, distance)));
		const id = result.calc.actions.addJoint({ x: 0.5, y: 0, z: 0 });
		const supportId = result.calc.actions.setSupport(id, 'pinned')!;
		result.frame();
		expectSizes(result, id, supportId);
	});

	it.each([0.5, 1, 4])('keeps the size in px at an orthographic zoom of %d', (zoom) => {
		const result = setup(makeOrtho(zoom));
		const id = result.calc.actions.addJoint({ x: 0.5, y: 0, z: 0 });
		const supportId = result.calc.actions.setSupport(id, 'pinned')!;
		result.frame();
		expectSizes(result, id, supportId);
	});

	it('gives joints at different depths different scales in perspective', () => {
		const { calc, renderer, frame } = setup(makePerspective(new Vector3(0, 0, 10)));
		const near = calc.actions.addJoint({ x: 0, y: 0, z: 5 });
		const far = calc.actions.addJoint({ x: 0, y: 0, z: -5 });
		frame();
		expect(renderer.getJointView(far)!.object.scale.x).toBeGreaterThan(renderer.getJointView(near)!.object.scale.x);
	});
});

describe('FBDStructureRenderer states', () => {
	it('gives a hovered joint and its support the hover material, and a selected bar only itself', () => {
		const { calc, renderer, resources, frame } = setup();
		const a = calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		const b = calc.actions.addJoint({ x: 1, y: 0, z: 0 });
		const bar = calc.actions.addBar(a, b)!;
		const support = calc.actions.setSupport(a, 'pinned')!;
		frame();
		calc.actions.setHover({ kind: 'joint', id: a });
		frame();
		expect(renderer.getJointView(a)!.object.material).toBe(resources.jointMaterials.hover);
		expect(renderer.getSupportView(support)!.state).toBe('hover');
		calc.actions.setHover(null);
		calc.actions.select({ kind: 'bar', id: bar });
		frame();
		expect(renderer.getBarView(bar)!.object.material).toBe(resources.barMaterials.selected);
		expect(renderer.getJointView(a)!.state).toBe('normal');
		expect(renderer.getSupportView(support)!.state).toBe('normal');
	});

	it('shows the pending joint, but selected wins', () => {
		const { calc, renderer, frame } = setup();
		const a = calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		frame();
		calc.actions.setPendingBarStart(a);
		frame();
		expect(renderer.getJointView(a)!.state).toBe('pending');
		calc.actions.select({ kind: 'joint', id: a });
		frame();
		expect(renderer.getJointView(a)!.state).toBe('selected');
	});

	it('touches only the views of the old and the new hover', () => {
		const { calc, renderer, frame } = setup();
		const ids = [0, 1, 2].map((x) => calc.actions.addJoint({ x, y: 0, z: 0 }));
		calc.actions.select({ kind: 'joint', id: ids[2] });
		calc.actions.setHover({ kind: 'joint', id: ids[0] });
		frame();
		const spies = ids.map((id) => vi.spyOn(renderer.getJointView(id)!, 'setState'));
		calc.actions.setHover({ kind: 'joint', id: ids[1] });
		frame();
		expect(spies[0]).toHaveBeenCalledWith('normal');
		expect(spies[1]).toHaveBeenCalledWith('hover');
		expect(spies[2]).not.toHaveBeenCalled();
	});
});

describe('FBDStructureRenderer supports', () => {
	it('keeps the support view and its uid when the type is set again', () => {
		const { calc, renderer, frame } = setup();
		const a = calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		const id = calc.actions.setSupport(a, 'pinned')!;
		frame();
		const view = renderer.getSupportView(id);
		expect(calc.actions.setSupport(a, 'pinned')).toBe(id);
		frame();
		expect(renderer.getSupportView(id)).toBe(view);
	});

	it('builds the pinned glyph of the shared geometries of its type', () => {
		const { resources } = setup();
		const glyph = createSupportGlyph('pinned', resources);
		expect(glyph).toBeInstanceOf(PinnedSupportGlyph);
		const geometries = glyph.object.children.map((child) => (child as Mesh).geometry);
		expect(geometries).toEqual([resources.supportGeometries.pinned.body, resources.supportGeometries.pinned.plate]);
	});

	it('points the glyphs along the screen-down of the camera in a side view', () => {
		const camera = makeOrtho(1);
		// rolled, so the screen-down is not world -Y
		camera.up.set(0, 0, -1);
		camera.lookAt(0, 0, 0);
		camera.position.set(0, 10, 0);
		camera.lookAt(0, 0, 0);
		camera.updateMatrixWorld();
		const { calc, renderer, frame } = setup(camera);
		const a = calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		const id = calc.actions.setSupport(a, 'pinned')!;
		frame();
		calc.actions.setView('top');
		frame();
		const expected = new Vector3(0, -1, 0).applyQuaternion(camera.quaternion);
		const down = renderer.getSupportView(id)!.getGlyphDown(new Vector3());
		expect(down.distanceTo(expected)).toBeLessThan(1e-9);
		const pointed = new Vector3(0, -1, 0).applyQuaternion(renderer.getSupportView(id)!.object.children[0].quaternion);
		expect(pointed.distanceTo(expected)).toBeLessThan(1e-9);
	});

	it('gives the middle of the glyph in world space, below the joint, and null for an unknown support', () => {
		const { calc, renderer, frame } = setup();
		const a = calc.actions.addJoint({ x: 1, y: 2, z: 3 });
		const id = calc.actions.setSupport(a, 'pinned')!;
		frame();
		const out = new Vector3();
		expect(renderer.getSupportHitCenter(id, out)).toBe(out);
		expect(out.x).toBeCloseTo(1, 9);
		expect(out.z).toBeCloseTo(3, 9);
		expect(out.y).toBeLessThan(2);
		expect(renderer.getSupportHitCenter('nope', out)).toBeNull();
	});

	it('has a ground plate under the pinned glyph', () => {
		const { calc, renderer, frame } = setup();
		const a = calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		const id = calc.actions.setSupport(a, 'pinned')!;
		frame();
		expect(renderer.getSupportView(id)!.object.children[0].children).toHaveLength(2);
	});
});

describe('FBDStructureRenderer undo', () => {
	it('removes, restores and moves the views back with the history', () => {
		const { calc, renderer, frame } = setup();
		const a = calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		calc.history.commit();
		calc.actions.setJointPosition(a, { x: 3, y: 0, z: 0 });
		calc.history.commit();
		frame();
		expect(renderer.getJointView(a)!.object.position.x).toBe(3);
		calc.history.undo();
		frame();
		expect(renderer.getJointView(a)!.object.position.x).toBe(0);
		calc.history.undo();
		frame();
		expect(renderer.getJointView(a)).toBeUndefined();
		calc.history.redo();
		calc.history.redo();
		frame();
		expect(renderer.getJointView(a)!.object.position.x).toBe(3);
	});
});

describe('FBDStructureRenderer overlays', () => {
	it('shows, moves and hides the rubber band', () => {
		const { renderer } = setup();
		const { overlays } = renderer;
		const [rubber] = overlays.object.children;
		expect(rubber.visible).toBe(false);
		overlays.setRubberBand(new Vector3(), new Vector3(1, 0, 0));
		expect(rubber.visible).toBe(true);
		overlays.setRubberBand(null);
		expect(rubber.visible).toBe(false);
	});

	it('adds the cursor preview at the joint size on screen, and takes it out of the group when hidden', () => {
		const { renderer, transform, frame } = setup();
		// the transform measures the viewport on the first frame
		frame();
		const { overlays } = renderer;
		expect(overlays.object.children).toHaveLength(1);
		overlays.setCursorPoint(new Vector3(1, 2, 3));
		expect(overlays.object.children).toHaveLength(2);
		expect(overlays.cursorPoint?.toArray()).toEqual([1, 2, 3]);
		const ghost = overlays.object.children[1];
		const expected = STRUCTURE_STYLE.JOINT_DIAMETER_PX / 2 / transform.getCssPxPerUnitAt(new Vector3(1, 2, 3));
		expect(ghost.scale.x).toBeCloseTo(expected, 9);
		overlays.setCursorPoint(null);
		// a fit to screen measures hidden objects too
		expect(overlays.object.children).toHaveLength(1);
		expect(overlays.cursorPoint).toBeNull();
	});
});

describe('FBDStructureRenderer joint labels', () => {
	it('has no labels without a container', () => {
		const { renderer } = setup();
		expect(renderer.labels).toBeNull();
	});

	it('labels every joint with its X, Y, Z, follows a move, and removes the label with the joint', () => {
		const container = makeFakeElement();
		const { calc, renderer, frame } = setup(undefined, container);
		const labels = renderer.labels!;
		const a = calc.actions.addJoint({ x: 1.25, y: 0, z: -2 });
		const b = calc.actions.addJoint({ x: 0, y: 3, z: 0.5 });
		frame();
		expect(labels.size).toBe(2);
		expect(labels.getText(a)).toBe('X 1.25  Y 0  Z -2');
		calc.actions.setJointPosition(a, { x: 1.25, y: 0.4, z: -2 });
		frame();
		expect(labels.getText(a)).toBe('X 1.25  Y 0.4  Z -2');
		calc.actions.removeJoint(b);
		frame();
		expect(labels.size).toBe(1);
		expect(labels.getText(b)).toBeUndefined();
		// the layer holds the preview label and one joint label
		expect(container.children[0].children).toHaveLength(2);
	});

	it('colours each coordinate like its axis in the axis indicator', () => {
		const container = makeFakeElement();
		const { calc, frame } = setup(undefined, container);
		calc.actions.addJoint({ x: 1, y: 2, z: 3 });
		frame();
		const [x, y, z] = container.children[0].children[1].children;
		expect([x.textContent, y.textContent, z.textContent]).toEqual(['X 1', 'Y 2', 'Z 3']);
		expect(x.style.color).toBe(AXIS_INDICATOR_STYLE.X_COLOR);
		expect(y.style.color).toBe(AXIS_INDICATOR_STYLE.Y_COLOR);
		expect(z.style.color).toBe(AXIS_INDICATOR_STYLE.Z_COLOR);
	});

	it('places a label next to its joint on screen, and again when the camera moves', () => {
		const container = makeFakeElement();
		const { calc, renderer, frame, getCamera } = setup(undefined, container);
		// off the point the camera looks at, so turning the camera moves it on screen
		const a = calc.actions.addJoint({ x: 1, y: 0, z: 0 });
		frame();
		const element = container.children[0].children[1];
		const before = element.style.transform;
		expect(before).toMatch(/^translate\(\d+px, \d+px\)$/);
		expect(element.style.display).toBe('');
		getCamera().position.set(-5, 5, 10);
		getCamera().lookAt(0, 0, 0);
		frame();
		expect(element.style.transform).not.toBe(before);
		expect(renderer.labels!.getText(a)).toBe('X 1  Y 0  Z 0');
	});

	it('shows the cursor preview label with the preview point and frees the layer on dispose', () => {
		const container = makeFakeElement();
		const { renderer } = setup(undefined, container);
		renderer.overlays.setCursorPoint(new Vector3(0.5, 1, -0.001));
		expect(renderer.labels!.getPreviewText()).toBe('X 0.5  Y 1  Z -0.001');
		renderer.overlays.setCursorPoint(null);
		expect(renderer.labels!.getPreviewText()).toBeNull();
		renderer.dispose();
		expect(container.children).toHaveLength(0);
	});
});

describe('FBDStructureRenderer lifecycle', () => {
	it('is gone from the scene after dispose and frees the resources once', () => {
		const { calc, scene, renderer, resourcesDispose, frame } = setup();
		calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		frame();
		expect(scene.children).toContain(renderer.group);
		renderer.dispose();
		expect(scene.children).not.toContain(renderer.group);
		expect(resourcesDispose).toHaveBeenCalledTimes(1);
	});

	it('does no work after dispose, even when its old frame callback is called', () => {
		const { calc, renderer, listeners, frame } = setup();
		const a = calc.actions.addJoint({ x: 0, y: 0, z: 0 });
		frame();
		// the renderer subscribed last, after the transform
		const oldCallback = listeners[listeners.length - 1];
		renderer.dispose();
		const update = vi.spyOn(JointView.prototype, 'updateFromStore');
		const syncMembers = vi.spyOn(ElementViewCollection.prototype, 'syncMembers');
		calc.actions.setJointPosition(a, { x: 1, y: 0, z: 0 });
		calc.actions.addJoint({ x: 2, y: 0, z: 0 });
		oldCallback(16);
		frame();
		expect(update).not.toHaveBeenCalled();
		expect(syncMembers).not.toHaveBeenCalled();
		expect(renderer.group.children).toEqual([renderer.overlays.object]);
		expect(renderer.getJointView(a)).toBeUndefined();
	});
});
