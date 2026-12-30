import { canWrite, config, fail, ownerTree, reply, safe, user } from "../../infrastructure/cloudflare/server";
import { reserveClassificationBudget, reserveClassificationRate } from "../../infrastructure/cloudflare/classification-trial-budget";
import { semanticInput, semanticLimits } from "../../domain/external-sources/semantic-classification";
import { requestSemanticClassification, semanticProvider, semanticRequest } from "../../infrastructure/ai/semantic-classification";
import { boundedJSON } from "../../infrastructure/http/bounded-json";
import { messages } from "../../shared/i18n/translations";

export async function POST(request: Request) {
  try {
    safe(request);
  } catch (error) {
    if (error instanceof Error && error.message === messages.requestOriginForbidden) return fail(messages.requestOriginForbidden, 403);
    return fail(messages.semanticClassificationInvalid, 400);
  }
  try {
    const actor = await user(request);
    if (!canWrite(actor)) return fail(messages.pleaseLogIn, 401);
    if (actor!.role !== "admin") return fail(messages.semanticClassificationAdminOnly, 403);
    let input;
    try {
      input = semanticInput(await boundedJSON(request, semanticLimits.requestBytes));
    } catch { return fail(messages.semanticClassificationInvalid, 400); }
    if (!input) return fail(messages.semanticClassificationInvalid, 400);
    if (input.treeId && !(await ownerTree(input.treeId, actor))) return fail(messages.onlyTheOwnerCanEditThisTree, 403);
    const provider = semanticProvider(config());
    if (!provider) return fail(messages.semanticClassificationUnavailable, 503);
    // Verify the exact outbound body limit before consuming any quota.
    try { semanticRequest(input, provider.model); } catch { return fail(messages.semanticClassificationInvalid, 400); }
    if (!await reserveClassificationRate(actor!.id)) return fail(messages.tooManyAttempts, 429);
    if (!await reserveClassificationBudget()) return fail(messages.semanticClassificationBudget, 429);
    try {
      return reply({ paths: await requestSemanticClassification(input, provider, request.signal) });
    } catch {
      return fail(messages.semanticClassificationFailed, 502);
    }
  } catch {
    // Includes missing/unavailable ledger storage. Fail closed, never send a
    // paid request when its budget reservation cannot be confirmed.
    return fail(messages.semanticClassificationFailed, 503);
  }
}
