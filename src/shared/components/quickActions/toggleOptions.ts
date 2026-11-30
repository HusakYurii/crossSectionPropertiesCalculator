/** turns a { key: { label, icon } } config into the options list of QuickToggleDropdown, in the key order of the config */
export function toToggleOptions<K extends string>(config: Record<K, { label: string; icon: string }>) {
	return (Object.keys(config) as K[]).map((key) => ({ key, ...config[key] }));
}
