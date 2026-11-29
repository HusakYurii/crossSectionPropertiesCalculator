import { CS_INFO_TOPICS } from '@packages-cs-calculator/index';
import type { CsInfoTopic } from '@packages-cs-calculator/index';

// topics of the app's own help pages
export const APP_INFO_TOPICS = {
	aboutThisApp: 'aboutThisApp',
} as const;

// every topic the info panel can open: each package's topics + the app's own
export const INFO_TOPICS = { ...CS_INFO_TOPICS, ...APP_INFO_TOPICS } as const;

export type InfoTopic = (typeof INFO_TOPICS)[keyof typeof INFO_TOPICS];

// compile-time guards, nothing is emitted: (a) a package topic key must not collide with an app key (a later spread would overwrite it),
// (b) every package topic must be a topic the panel can open
type Assert<T extends true> = T;
export type InfoTopicGuards = [
	Assert<[Extract<keyof typeof CS_INFO_TOPICS, keyof typeof APP_INFO_TOPICS>] extends [never] ? true : false>,
	Assert<[CsInfoTopic] extends [InfoTopic] ? true : false>,
];
