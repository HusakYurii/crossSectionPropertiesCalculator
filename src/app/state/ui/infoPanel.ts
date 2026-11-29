import { reactive } from 'vue';
import type { InfoTopic } from './infoTopics';

/** Which help page is open; runtime only, never part of the project file */
export const infoPanelState = reactive<{ topic: InfoTopic | null }>({ topic: null });

export function openInfoPanel(topic: InfoTopic) {
	infoPanelState.topic = topic;
}

export function closeInfoPanel() {
	infoPanelState.topic = null;
}
