// lib/access.js kurallarının uygulamanın durumuna bağlanmış hâli.
import { S } from './store.js';
import { syncAvailable } from './sync.js';
import { isPremium } from './premium.js';
import { stageOf, isLimited } from './lib/access.js';

export const stage = () => stageOf(S, syncAvailable());
export const limited = () => isLimited(S, syncAvailable(), isPremium());
