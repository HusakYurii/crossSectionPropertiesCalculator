import { watch } from 'vue';
import type { WatchHandle } from 'vue';
import { SUPPORT_TYPES } from '@packages-diagram-loads/store/fbdStore';
import type { EditorTool, SessionState } from '@packages-diagram-loads/store/createSessionState.types';
import type { ToolStrategy } from '@packages-diagram-loads/services/fbd';
import type { ToolButton } from './structureToolActions.types';

const TOOL_LABELS: Record<EditorTool, string> = { joint: 'Joint', bar: 'Bar', support: 'Support' };

/** the order of the buttons in the bar */
export const TOOL_ORDER: readonly EditorTool[] = ['joint', 'bar', 'support'];

/** the three tool toggles; a tool is on only while the session says so, so all are off by default */
export function getToolButtons(session: Pick<SessionState, 'activeTool'>): ToolButton[] {
	return TOOL_ORDER.map((tool) => ({ tool, label: TOOL_LABELS[tool], active: session.activeTool === tool }));
}

/** the line under the bar while a tool is on; empty with no tool */
export function getToolHint(session: Pick<SessionState, 'activeTool' | 'pendingBarStart' | 'supportType'>): string {
	switch (session.activeTool) {
		case 'joint':
			return 'Click the grid to add a joint';
		case 'bar':
			return session.pendingBarStart === null ? 'Click two joints to connect them' : 'Click the second joint';
		case 'support':
			return `Click a joint to add a ${SUPPORT_TYPES[session.supportType].label.toLowerCase()} support`;
		default:
			return '';
	}
}

/**
 * Keeps the editor on the tool the session names (no tool: the navigation one). Runs at once, so a view that was
 * remounted after a tab switch gets its tool back.
 */
export function followActiveTool(
	session: Pick<SessionState, 'activeTool'>,
	editor: { setTool: (tool: ToolStrategy) => void },
	tools: Record<EditorTool, ToolStrategy>,
	navigation: ToolStrategy,
): WatchHandle {
	return watch(() => session.activeTool, (tool) => editor.setTool((tool && tools[tool]) ?? navigation), { immediate: true, flush: 'sync' });
}
