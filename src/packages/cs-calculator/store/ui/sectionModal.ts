import { reactive } from 'vue';
import type { ShapeType } from '@packages-cs-calculator/shapes/types/common.types';
import type { CSCalculatorSessionState } from '../csCalculatorSessionState.types';
import type { SectionModalState } from './sectionModal.types';

/** A fresh state of the shape dialog: every calculator instance has its own */
export const createSectionModalState = () => reactive<SectionModalState>({
	isOpen: false,
	shapeType: null,
	selectedShapeUID: null,
	showRotation: false,
});

export const createSectionModalActions = (state: SectionModalState, session: CSCalculatorSessionState) => {
	const openSectionModal = (data: { shapeType: ShapeType, selectedShapeUID: string | null; }) => {
		state.shapeType = data.shapeType;
		state.selectedShapeUID = data.selectedShapeUID;
		state.showRotation = data.selectedShapeUID
			? session.showRotationFor[data.selectedShapeUID] ?? false
			: false;
		state.isOpen = true;
	}

	const closeSectionModal = () => {
		state.isOpen = false;
		state.selectedShapeUID = null;
	}

	return { openSectionModal, closeSectionModal };
}

export type SectionModalActions = ReturnType<typeof createSectionModalActions>;
