import type { EditorTool } from '@packages-diagram-loads/store/createSessionState.types';

/** one toggle of the tool group */
export type ToolButton = {
	tool: EditorTool;
	/** the tooltip, without the shortcut */
	label: string;
	/** is the tool on */
	active: boolean;
};
