import { adminServices } from './firebase-admin';
import { requireAdmin, type Identity } from './session';
import { timestampMs } from '../captcha-analytics';
import { REFERENCE_PROTOCOL, LEGACY_REFERENCE_PROTOCOL } from '../aim-training';
import type { AimRankingRun } from '../coach-rankings';
const stable = (value: unknown): string => Array.isArray(value) ? '[' + value.map(stable).join(',') + ']' : value && typeof value === 'object' ? '{' + Object.entries(value).sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => JSON.stringify(k) + ':' + stable(v)).join(',') + '}' : JSON.stringify(value);
export async function aimRankingData(identity: Identity): Promise<{ runs: AimRankingRun[]; generatedAt: number }> {
  requireAdmin(identity);
  const { db } = adminServices();
  const [users, sessions] = await Promise.all([db.collection('users').select('email', 'name').get(), db.collection('aimSessions').select('email', 'startTime', 'createdAt', 'schemaVersion', 'settings', 'profile', 'trainingProtocol', 'gameMode', 'status', 'score', 'misses', 'totalDuration', 'comparisonCondition', 'comparable').get()]);
  const names = new Map(users.docs.map(d => [String(d.data().email), String(d.data().name)])); names.set(identity.email, identity.name);
  const runs = sessions.docs.flatMap(doc => {
    const d = doc.data(), name = names.get(String(d.email)); if (!name) return [];
    const settings = d.settings && typeof d.settings === 'object' ? d.settings : null;
    const device = typeof d.comparisonCondition === 'string' ? d.comparisonCondition : 'Cihaz/ölçü qeydə alınmayıb';
    const profile = d.profile === 'direct' ? 'Direct Aim' : d.profile === 'progressive' ? 'Mərhələli AIM' : String(d.gameMode ?? 'AIM');
    const protocol = String(d.trainingProtocol ?? settings?.training ?? 'custom');
    const version = protocol === REFERENCE_PROTOCOL ? 'Cari temp' : protocol === LEGACY_REFERENCE_PROTOCOL ? 'Əvvəlki temp' : settings?.training ? 'Mərhələli temp' : 'Fərdi ayarlar';
    return [{ id: doc.id, email: String(d.email), name, startMs: timestampMs(d.startTime) || timestampMs(d.createdAt), status: String(d.status ?? 'unknown'), hits: typeof d.score === 'number' ? d.score : 0, misses: typeof d.misses === 'number' ? d.misses : 0, durationMs: typeof d.totalDuration === 'number' ? d.totalDuration : 0,
      group: stable([d.profile ?? '', protocol, settings, device]), groupLabel: `${profile} · ${device} · ${settings?.diameter ?? '?'} px hədəf · ${settings?.lives ?? '?'} can · ${settings?.targetsPerSecond ?? '?'}/san başlanğıc · ${version}`,
      eligible: d.schemaVersion === 2 && !!settings && Number.isInteger(d.score) && d.score >= 0 && Number.isFinite(d.misses) && d.misses >= 0 && Number.isFinite(d.totalDuration) && d.totalDuration > 0 && (!settings.training || d.comparable === true) }];
  });
  return { runs, generatedAt: Date.now() };
}
