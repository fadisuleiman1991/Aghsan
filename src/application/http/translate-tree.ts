import { treeTranslationProviderEnabled } from "../../infrastructure/ai/semantic-classification";
import { messages } from "../../shared/i18n/translations";
import {
  canWrite,
  config,
  db,
  fail,
  ownerTree,
  reply,
  safe,
  user,
} from "../../infrastructure/cloudflare/server";
import { languagePackKeyPrefix } from "../../shared/i18n/language-packs";
import { throttle } from "../accounts/account";
import { boundedJSON } from "../../infrastructure/http/bounded-json";
import {
  translateTexts,
  translationInput,
  translationLimits,
} from "../../infrastructure/ai/tree-translation";

function providerConfig() {
  const env = config();
  const key = typeof env.OPENAI_API_KEY === "string" ? env.OPENAI_API_KEY.trim() : "";
  const model = typeof env.OPENAI_MODEL === "string" ? env.OPENAI_MODEL.trim() : "";
  return { key: treeTranslationProviderEnabled(env) ? key : "", model: model || "gpt-4.1-mini" };
}

export async function GET(request: Request) {
  try {
    if (!canWrite(await user(request))) return fail(messages.pleaseLogIn, 401);
    return reply({ available: !!providerConfig().key });
  } catch {
    return fail(messages.treeTranslateFailed, 500);
  }
}

export async function POST(request: Request) {
  try {
    safe(request);
  } catch (e) {
    if (e instanceof Error && e.message === messages.requestOriginForbidden)
      return fail(messages.requestOriginForbidden, 403);
    return fail(messages.treeTranslateInvalid, 400);
  }

  try {
    const account = await user(request);
    if (!account || !canWrite(account)) return fail(messages.pleaseLogIn, 401);
    let input;
    try {
      input = translationInput(await boundedJSON(request, translationLimits.requestBytes));
    } catch {
      return fail(messages.treeTranslateInvalid, 400);
    }
    if (!input) return fail(messages.treeTranslateInvalid, 400);
    if (input.treeId !== undefined && !(await ownerTree(input.treeId, account)))
      return fail(messages.onlyTheOwnerCanEditThisTree, 403);

    if (
      input.target &&
      !(await db()
        .prepare("SELECT 1 FROM user_preferences WHERE owner=? AND key=?")
        .bind(account.id, languagePackKeyPrefix + input.target)
        .first())
    )
      return fail(messages.languagePackFailed, 404);

    const provider = providerConfig();
    if (!provider.key) return fail(messages.treeTranslateUnavailable, 503);
    await throttle("tree-translation:" + account.id, 30, 60);

    try {
      const translations = await translateTexts(
        input.texts,
        provider,
        request.signal,
        input.target,
      );
      return reply({ translations });
    } catch {
      // Do not surface provider responses, submitted text, or credentials.
      return fail(messages.treeTranslateFailed, 502);
    }
  } catch (e) {
    if (e instanceof Error && e.message === messages.tooManyAttempts)
      return fail(messages.tooManyAttempts, 429);
    return fail(messages.treeTranslateFailed, 500);
  }
}
