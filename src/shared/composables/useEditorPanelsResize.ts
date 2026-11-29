import { onBeforeUnmount, ref } from "vue";
import type { Ref } from "vue";

interface PanelBounds {
	min: number;
	max: number;
}

interface PanelsBounds {
	leftPanel: PanelBounds;
	rightPanel: PanelBounds;
}

const DEFAULT: PanelsBounds = {
	leftPanel: { min: 240, max: 400 },
	rightPanel: { min: 240, max: 400 },
}


export const RESIZE_TARGETS = {
	LEFT: 'LEFT',
	RIGHT: 'RIGHT',
};


/** Refs that hold the widths outside this composable, so they outlive the component (e.g. across a remount) */
interface ExternalWidths {
	leftWidth?: Ref<number>;
	rightWidth?: Ref<number>;
}

export const useEditorPanelsResize = (props?: Partial<PanelsBounds>, external?: ExternalWidths) => {


	// merged per panel, so a package can pass only the side it uses, e.g. { rightPanel }
	const leftPanel = { ...DEFAULT.leftPanel, ...props?.leftPanel };
	const rightPanel = { ...DEFAULT.rightPanel, ...props?.rightPanel };


	const leftWidth = external?.leftWidth ?? ref((leftPanel.min + leftPanel.max) / 2);
	const rightWidth = external?.rightWidth ?? ref((rightPanel.min + rightPanel.max) / 2);

	let activeResize: string | null = null;
	let startPointer = 0;
	let startValue = 0;

	function clamp(value: number, min: number, max: number) {
		return Math.min(max, Math.max(min, value));
	}

	function onMouseMove(event: MouseEvent) {
		if (!activeResize) return;

		if (activeResize === RESIZE_TARGETS.LEFT) {
			const delta = event.clientX - startPointer;
			leftWidth.value = clamp(startValue + delta, leftPanel.min, leftPanel.max);
			return;
		}

		const delta = startPointer - event.clientX;
		rightWidth.value = clamp(startValue + delta, rightPanel.min, rightPanel.max);
	}

	function stopResize() {
		activeResize = null;
		document.removeEventListener('mousemove', onMouseMove);
		document.removeEventListener('mouseup', stopResize);
		document.body.style.cursor = '';
		document.body.style.userSelect = '';
	}

	function startResize(target: string, event: MouseEvent) {
		event.preventDefault();

		activeResize = target;
		startPointer = event.clientX;
		startValue = target === RESIZE_TARGETS.LEFT ? leftWidth.value : rightWidth.value;
		document.body.style.cursor = 'col-resize';

		document.body.style.userSelect = 'none';
		document.addEventListener('mousemove', onMouseMove);
		document.addEventListener('mouseup', stopResize);
	}

	onBeforeUnmount(stopResize);

	return {
		leftWidth,
		rightWidth,
		startResize
	}
}
