<script setup lang="ts">
import { INFO_TOPICS } from '@/app/state/ui/infoTopics';
import { openInfoPanel } from '@/app/state/ui/infoPanel';
import MenuWithNestedDropDown from '@/shared/components/menu/MenuWithNestedDropDown.vue';
import type { NestedMenuLevel } from '@/shared/components/menu/menu.types';

const HELP_ITEMS: NestedMenuLevel<string> = {
	items: [
		{
			value: '',
			label: 'Cross Section Properties',
			children: {
				onSelect: openInfoPanel,
				items: [
					{
						value: '', label: 'Solvers', children: {
							onSelect: openInfoPanel,
							items: [
								{ value: INFO_TOPICS.whatIsFEMSolver, label: 'FEM' },
								{ value: INFO_TOPICS.whatIsGreensTheoremSolver, label: "Green's Theorem" },
								{ value: INFO_TOPICS.whatIsCompositeSolver, label: "Composite Section Calculator" },
								{ value: INFO_TOPICS.whatIsClassicSolver, label: "Classic Section Calculator" },
							]
						}
					},

					{ value: INFO_TOPICS.whatIsNegativeArea, label: 'Negative / Positive Area' },
					{ value: INFO_TOPICS.whatIsCustomShapeCsvFormat, label: 'CSV File For Custom Shape' },
					{ value: INFO_TOPICS.navigationAndShortcuts, label: 'Navigation & Shortcuts' },
				]
			}
		},

		{ value: INFO_TOPICS.aboutThisApp, label: 'About' },
	],
	onSelect: openInfoPanel
}
	;
</script>

<template>
	<MenuWithNestedDropDown title="Help" :level="HELP_ITEMS" />
</template>
