import { createApp } from 'vue';
import { APP_INFO_PANEL_API_KEY } from '@/shared/types/appInfoPanelAPI';
import type { AppInfoPanelAPI } from '@/shared/types/appInfoPanelAPI';
import { ReportPage, loadReportSnapshot } from '@packages-cs-calculator/features/results-page';
import { createCSCalculator } from '@packages-cs-calculator/store/createCSCalculator';
import { loadProjectData } from '@packages-cs-calculator/store/persistence/storeDataImporter';

// the report has no help panel: the info panel calls do nothing
const NO_APP_INFO_PANEL_API: AppInfoPanelAPI = { infoPanelState: { topic: null }, openInfoPanel: () => {}, closeInfoPanel: () => {} };

/** report mode: the report opens in a new tab of the same bundle (`?report=<id>`, a snapshot saved by File -> Show Results) */
export function bootReport(reportId: string, el: string | Element) {
	document.documentElement.classList.add('report-mode');
	const snapshot = loadReportSnapshot(reportId);
	// a throwaway instance: the report reads the snapshot's project, nothing else touches it
	const calculator = createCSCalculator({ id: 'report', name: 'Report' });
	const ok = snapshot !== null && loadProjectData(calculator, snapshot.project) === 'ok';
	createApp(ReportPage, { snapshot: ok ? snapshot : null, calculator }).provide(APP_INFO_PANEL_API_KEY, NO_APP_INFO_PANEL_API).mount(el);
}
