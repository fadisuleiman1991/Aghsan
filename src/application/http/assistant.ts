import { requestTreeEditPlan } from "../../infrastructure/ai/tree-edit-plan";
import { messages } from "../../shared/i18n/translations";
import {
  reply,
  fail,
  user,
  safe,
  canWrite,
  ownerTree,
  config,
} from "../../infrastructure/cloudflare/server";
import { throttle } from "../accounts/account";
import { validateNodes } from "../../domain/trees/model";
import { localPlan, applyPlan } from "../../shared/assistant/assistant-model";
export async function POST(r: Request) {
  try {
    safe(r);
    const u = await user(r);
    if (!canWrite(u)) return fail(messages.pleaseLogIn, 401);
    const b: any = await r.json();
    if (!(await ownerTree(b.treeId, u))) return fail(messages.onlyTheOwnerCanEditThisTree, 403);
    if (typeof b.message !== "string" || !b.message.trim() || b.message.length > 4000)
      return fail(messages.invalidMessage);
    const nodes = validateNodes(b.nodes);
    let plan;
    if (b.mode !== "ai") plan = localPlan(b.message, nodes, b.scope || null, b.language);
    else {
      const key = config().OPENAI_API_KEY;
      if (!key) return fail(messages.aiNotConfigured, 503);
      await throttle("ai:" + u!.id, 20, 60);
      if (nodes.length > 300) return fail(messages.aiContextTooLarge);
      const response = await requestTreeEditPlan(
        key,
        config().OPENAI_MODEL || "gpt-4.1-mini",
        b.message,
        b.language || "ar",
        b.scope,
        nodes,
      );
      if (!response.ok) return fail(messages.aiConnectionFailed, 502);
      const result: any = await response.json();
      const output = result.output
        ?.flatMap((i: any) => i.content || [])
        .find((c: any) => c.type === "output_text")?.text;
      if (!output) return fail(messages.aiPlanMissing, 502);
      plan = JSON.parse(output);
      plan.operations = plan.operations.map((o: any) =>
        Object.fromEntries(Object.entries(o).filter(([k, v]) => v !== null || k === "parentId")),
      );
    }
    applyPlan(nodes, plan.operations);
    return reply({ plan, mode: b.mode === "ai" ? "ai" : "commands" });
  } catch (e) {
    return fail(e instanceof Error ? e.message : messages.planPreparationFailed);
  }
}
