import { describe, expect, it } from 'vitest';
import { Vector2, Vector3 } from 'three';
import { JointTool, BarTool, SupportTool } from '@packages-diagram-loads/services/fbd';
import { followActiveTool, getToolButtons, getToolHint } from '@packages-diagram-loads/features/free-body-diagram-viewer/quickActions/structureToolActions';
import { makeStructureRig } from '../services/structureRig';

const setup = () => {
	const t = makeStructureRig({ position: new Vector3(5, 5, 10) });
	t.editor.initialize();
	const tools = { joint: new JointTool(), bar: new BarTool(), support: new SupportTool() };
	followActiveTool(t.calc.session, t.editor, tools, t.editor.navigationTool);
	const click = (x: number, y: number) => {
		t.wrapper.pointer('pointerdown', x, y, 0, { buttons: 1, target: t.element });
		t.wrapper.pointer('pointerup', x, y, 0, { buttons: 0, target: t.element });
	};
	return { ...t, tools, click };
};

describe('getToolButtons', () => {
	it('has every button off by default, in the order joint, bar, support', () => {
		const t = setup();
		const buttons = getToolButtons(t.calc.session);
		expect(buttons.map((b) => b.tool)).toEqual(['joint', 'bar', 'support']);
		expect(buttons.every((b) => !b.active)).toBe(true);
	});

	it('turns the active one off and switches between them through toggleTool', () => {
		const t = setup();
		const active = () => getToolButtons(t.calc.session).filter((b) => b.active).map((b) => b.tool);
		t.calc.actions.toggleTool('joint');
		expect(active()).toEqual(['joint']);
		t.calc.actions.toggleTool('bar');
		expect(active()).toEqual(['bar']);
		t.calc.actions.toggleTool('bar');
		expect(active()).toEqual([]);
	});
});

describe('getToolHint', () => {
	it('has a line per tool, and a second one for a pending bar start', () => {
		const t = setup();
		const { session, actions } = t.calc;
		expect(getToolHint(session)).toBe('');
		actions.setActiveTool('joint');
		expect(getToolHint(session)).toBe('Click the grid to add a joint');
		actions.setActiveTool('bar');
		expect(getToolHint(session)).toBe('Click two joints to connect them');
		const id = actions.addJoint({ x: 0, y: 0, z: 0 });
		actions.setPendingBarStart(id);
		expect(getToolHint(session)).toBe('Click the second joint');
		actions.setActiveTool('support');
		expect(getToolHint(session)).toBe('Click a joint to add a pinned support');
	});
});

describe('followActiveTool', () => {
	it('puts a joint on a click on empty space while the joint tool is on, and only clears the selection with none', () => {
		const t = setup();
		const s = t.picker.toClient(new Vector3(1, 0, 1), new Vector2())!;
		t.calc.actions.setActiveTool('joint');
		expect(t.editor.tool).toBe(t.tools.joint);
		t.click(s.x, s.y);
		expect(Object.keys(t.calc.store.joints)).toHaveLength(1);
		t.calc.actions.setActiveTool(null);
		expect(t.editor.tool).toBe(t.editor.navigationTool);
		t.click(s.x + 40, s.y);
		expect(Object.keys(t.calc.store.joints)).toHaveLength(1);
		expect(t.calc.session.selection).toBeNull();
	});

	it('restores the tool the session already has (a remount)', () => {
		const t = makeStructureRig({ position: new Vector3(5, 5, 10) });
		t.editor.initialize();
		t.calc.actions.setActiveTool('support');
		const tools = { joint: new JointTool(), bar: new BarTool(), support: new SupportTool() };
		followActiveTool(t.calc.session, t.editor, tools, t.editor.navigationTool);
		expect(t.editor.tool).toBe(tools.support);
	});
});
