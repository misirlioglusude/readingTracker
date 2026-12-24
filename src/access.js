// lib/access.js kurallarının uygulamanın durumuna bağlanmış hâli.
import { S } from './store.js';
import { syncAvailable } from './sync.js';
import { isPremium } from './premium.js';
import { FULL } from './config.js';
import { stageOf, isLimited } from './lib/access.js';

export function stage() {
  const at = stageOf(S, syncAvailable());
  if (FULL || at !== 'setup') return at;
  S.onboarded = true;   // sade sürümde hedef / hatırlatma adımları yok: tanıtım ve girişten sonra doğrudan uygulama
  return 'app';
}
export const limited = () => isLimited(S, syncAvailable(), isPremium());
