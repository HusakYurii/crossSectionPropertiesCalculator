import { describe, expect, it } from 'vitest';
import { createAppState } from '@/app/state/appState';
import { AppHistory } from '@/app/history/AppHistory';
import { nextNumberedName } from '@/shared/utils/numberedName';
import { createCSCalculator } from '@packages-cs-calculator/store/createCSCalculator';
import { addShape } from '@packages-cs-calculator/tests/store/helpers';

// the real calculator factory (it needs no .vue file), with a fresh app history per test
const makeProject = () => {
	const history = new AppHistory();
	const project = createAppState({ createCalculator: createCSCalculator, history });
	return { history, project, state: project.state };
};

describe('appState', () => {
	it('starts on the diagram tab with no sub-projects', () => {
		const { state } = makeProject();
		expect(state.session.activeTabID).toBe('diagram');
		expect([...state.session.openCsTabs]).toEqual([]);
		expect(Object.keys(state.csCalculatorProjects)).toEqual([]);
	});

	it('creating a sub-project opens its tab and activates it', () => {
		const { project, state } = makeProject();
		const web = project.createCsProject('Web');
		expect(web.name).toBe('Web');
		expect([...state.session.openCsTabs]).toEqual([web.id]);
		expect(state.session.activeTabID).toBe(web.id);
		expect(state.csCalculatorProjects[web.id].name).toBe('Web');
		expect(project.getActiveCalculator()?.id).toBe(web.id);
	});

	it('gives every sub-project its own instance and history', () => {
		const { project } = makeProject();
		const web = project.createCsProject('Web');
		const flange = project.createCsProject('Flange');
		expect(web.id).not.toBe(flange.id);
		addShape(web, 'one');
		expect(web.history.canUndo.value).toBe(true);
		expect(flange.history.canUndo.value).toBe(false);
	});

	it('routes the app history to the active sub-project', () => {
		const { project, history } = makeProject();
		const web = project.createCsProject('Web');
		const flange = project.createCsProject('Flange');
		addShape(web, 'one');
		// Flange is active and has nothing to undo
		expect(history.canUndo.value).toBe(false);
		project.setActiveTab('diagram');
		expect(history.canUndo.value).toBe(false);
		project.openCsTab(web.id);
		expect(history.canUndo.value).toBe(true);
		expect(history.undo()).toBe(true);
		expect(Object.keys(web.store.geometry)).toEqual([]);
		expect(flange.history.canRedo.value).toBe(false);
	});

	it('opens an existing sub-project whose tab was closed, and ignores an unknown id', () => {
		const { project, state } = makeProject();
		const web = project.createCsProject('Web');
		project.closeCsTab(web.id);
		project.openCsTab('nope');
		expect([...state.session.openCsTabs]).toEqual([]);
		expect(state.session.activeTabID).toBe('diagram');
		project.openCsTab(web.id);
		project.openCsTab(web.id);
		expect([...state.session.openCsTabs]).toEqual([web.id]);
		expect(state.session.activeTabID).toBe(web.id);
	});

	it('closing the active tab activates the nearest remaining one, then the diagram', () => {
		const { project, state } = makeProject();
		const a = project.createCsProject('A');
		const b = project.createCsProject('B');
		const c = project.createCsProject('C');
		project.openCsTab(b.id);
		project.closeCsTab(b.id);
		expect([...state.session.openCsTabs]).toEqual([a.id, c.id]);
		expect(state.session.activeTabID).toBe(c.id);
		project.closeCsTab(c.id);
		expect(state.session.activeTabID).toBe(a.id);
		project.closeCsTab(a.id);
		expect(state.session.activeTabID).toBe('diagram');
	});

	it('closing a tab that is not active keeps the active tab', () => {
		const { project, state } = makeProject();
		const a = project.createCsProject('A');
		const b = project.createCsProject('B');
		project.closeCsTab(a.id);
		expect(state.session.activeTabID).toBe(b.id);
	});

	it('keeps the sub-project, its shapes and its undo stack when the tab is closed and reopened', () => {
		const { project, state } = makeProject();
		const web = project.createCsProject('Web');
		addShape(web, 'one');
		project.closeCsTab(web.id);
		expect(state.csCalculatorProjects[web.id]).toBeDefined();
		project.openCsTab(web.id);
		const reopened = project.getActiveCalculator()!;
		expect(reopened.id).toBe(web.id);
		expect(Object.keys(reopened.store.geometry)).toEqual(['one']);
		expect(reopened.history.canUndo.value).toBe(true);
	});

	it('does not mutate the project it is created from, nor share it between sub-projects', () => {
		const { project } = makeProject();
		const source = createCSCalculator({ id: 'src', name: 'Src' });
		addShape(source, 'x');
		const file = JSON.parse(JSON.stringify({ meta: { source: 'CrossSectionPropertiesCalculator', version: 1 }, appSessionState: {}, state: { geometry: source.store.geometry, geometryExtra: source.store.geometryExtra, crossSectionProperties: source.store.crossSectionProperties, crossSectionPolygon: source.store.crossSectionPolygon, crossSectionMesh: {} } }));
		const before = JSON.stringify(file);
		const first = project.createCsProject('First', file);
		const second = project.createCsProject('Second', file);
		const positionBefore = JSON.stringify(second.store.geometryExtra['x'].position);
		// a nested field of the first instance
		first.actions.updateGeometryExtraData({ uid: 'x', data: { position: { x: 1234, y: 5678 } } });
		expect(first.store.geometryExtra['x'].position).toEqual({ x: 1234, y: 5678 });
		expect(JSON.stringify(file)).toBe(before);
		expect(JSON.stringify(second.store.geometryExtra['x'].position)).toBe(positionBefore);
	});
});

describe('nextNumberedName', () => {
	it('uses the smallest unused number', () => {
		expect(nextNumberedName('Cross-section', [])).toBe('Cross-section 1');
		expect(nextNumberedName('Cross-section', ['Cross-section 1', 'Cross-section 2'])).toBe('Cross-section 3');
		expect(nextNumberedName('Cross-section', ['Cross-section 2', 'Web'])).toBe('Cross-section 1');
	});
});
