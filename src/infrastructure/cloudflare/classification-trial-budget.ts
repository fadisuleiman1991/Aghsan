import { db, digest } from "./server";

/** Reserve before any network call, including calls whose result is lost.
 * Per request: provider JSON capped at 24,000 UTF-8 bytes (conservative
 * token bound plus substantial framing allowance), output <= 2,048 tokens.
 * At documented Luna prices a $0.01 reservation has more than 2x headroom.
 * Shared by semantic classification and tree-edit assistant: both use the same
 * payload/output limits and reviewed model. Global non-resetting $5 ceiling,
 * independent of actor count and feature. Keep the existing trial/key IDs.
 * It is not a claim about external project-level costs or provider price changes.
 */
export const classificationTrialBudgetMicrousd = 5_000_000;
export const classificationReservationMicrousd = 10_000;
export const classificationHourlyLimit = 12;
const trialId = "semantic-v1";

export async function reserveClassificationRate(actorId: string, now = Date.now()) {
  const key = await digest("rate:semantic-classification:" + actorId);
  const updated = await db().prepare(
    "INSERT INTO login_attempts(key,count,expires) VALUES (?,1,?) " +
    "ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<=? THEN 1 ELSE count+1 END, " +
    "expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END " +
    "WHERE expires<=? OR count<?",
  ).bind(key, now + 60 * 60_000, now, now, now, classificationHourlyLimit).run();
  return updated.meta.changes === 1;
}
export async function reserveClassificationBudget() {
  const updated = await db().prepare(
    "INSERT INTO ai_classification_budget(id,reserved_microusd) VALUES (?,?) " +
    "ON CONFLICT(id) DO UPDATE SET reserved_microusd=reserved_microusd+excluded.reserved_microusd " +
    "WHERE reserved_microusd<=?",
  ).bind(trialId, classificationReservationMicrousd,
    classificationTrialBudgetMicrousd - classificationReservationMicrousd).run();
  return updated.meta.changes === 1;
}
