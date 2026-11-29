export const CS_INFO_TOPICS = {
	navigationAndShortcuts: 'navigationAndShortcuts',
	whatIsNegativeArea: 'whatIsNegativeArea',
	whatIsGreensTheoremSolver: 'whatIsGreensTheoremSolver',
	whatIsFEMSolver: 'whatIsFEMSolver',
	whatIsCustomShapeCsvFormat: 'whatIsCustomShapeCsvFormat',
	whatIsCompositeSolver: 'whatIsCompositeSolver',
	whatIsClassicSolver: 'whatIsClassicSolver',
} as const;

export type CsInfoTopic = (typeof CS_INFO_TOPICS)[keyof typeof CS_INFO_TOPICS];
