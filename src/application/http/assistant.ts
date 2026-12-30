import { boundedJSON, BoundedJSONError, jsonRequestMaxBytes } from "../../infrastructure/http/bounded-json";
import { treeEditProviderEnabled } from "../../infrastructure/ai/semantic-classification";
import { requestTreeEditPlan, treeEditRequest } from "../../infrastructure/ai/tree-edit-plan";
import { reserveClassificationBudget, reserveClassificationRate } from "../../infrastructure/cloudflare/classification-trial-budget";
import { assistantInput } from "../../shared/assistant/trial-context";
import { manageableTree,parseManagementRequest,resolveManagementAction,previewManagementAction } from "../../shared/assistant/management-plan";
import { messages } from "../../shared/i18n/translations";
import { reply, fail, user, safe, canWrite, ownerTree, treeJson, config } from "../../infrastructure/cloudflare/server";
import { validateNodes } from "../../domain/trees/model";
import { localPlan, applyPlan } from "../../shared/assistant/assistant-model";
export async function POST(r: Request) {
  try {
    safe(r);
    const u = await user(r);
    if (!canWrite(u)) return fail(messages.pleaseLogIn, 401);
    // Enforce the same transport limit as safe() even without Content-Length.
    // Authenticate before reading the stream; local commands may carry a full
    // 12 MB stored tree, while AI still has its stricter parsed payload limit.
    let b: any;
    try {
      b = await boundedJSON(r,jsonRequestMaxBytes);
    } catch (error) {
      return fail(error instanceof BoundedJSONError && error.reason === "limit" ? messages.requestTooLarge : messages.invalidMessage);
    }
    if (!b || typeof b.treeId !== "string") return fail(messages.onlyTheOwnerCanEditThisTree,403);
    const owned=await ownerTree(b.treeId,u);
    if(!owned)return fail(messages.onlyTheOwnerCanEditThisTree,403);
    if(b.mode==="management"){
      if(Object.keys(b).some(k=>!["treeId","mode","message","scope","language"].includes(k))||
         typeof b.message!=="string"||b.message.length>4000||!(b.scope===null||typeof b.scope==="string"))return fail(messages.assistantManagementUnsupported,400);
      const intent=parseManagementRequest(b.message,b.scope);
      if(!intent)return fail(messages.assistantManagementUnsupported,400);
      if(!manageableTree(owned,u!.id))return fail(messages.onlyTheOwnerCanEditThisTree,403);
      const tree=await treeJson(owned,true);
      const management=resolveManagementAction(tree,intent);
      previewManagementAction(tree,management);
      return reply({mode:"management",plan:{summary:messages.assistantManagementPreview,operations:[],management}});
    }
    if (typeof b.message==="string"&&parseManagementRequest(b.message,b.scope??null))return fail(messages.assistantManagementLocal,400);
    if (b.mode !== "ai") {
      if (typeof b.message !== "string" || !b.message.trim() || b.message.length > 4000) return fail(messages.invalidMessage);
      const nodes=validateNodes(b.nodes);
      const plan=localPlan(b.message,nodes,b.scope||null,b.language);
      applyPlan(nodes,plan.operations);
      return reply({plan,mode:"commands"});
    }
    const cfg=config();
    if (!treeEditProviderEnabled(cfg)) return fail(messages.aiNotConfigured,503);
    if (u!.role !== "admin") return fail(messages.assistantTrialAdminOnly,403);
    let input;
    try {
      input=assistantInput(b);
      treeEditRequest(input);
    } catch { return fail(messages.assistantTrialInvalid,400); }
    // Same rate key, model limits and permanent atomic $5 ledger as classification.
    try {
      if (!await reserveClassificationRate(u!.id)) return fail(messages.tooManyAttempts,429);
      if (!await reserveClassificationBudget()) return fail(messages.assistantTrialBudget,429);
    } catch { return fail(messages.aiNotConfigured,503); }
    try {
      const plan=await requestTreeEditPlan(cfg.OPENAI_API_KEY,input,r.signal);
      return reply({plan,mode:"ai"});
    } catch (error) { return fail(error instanceof Error&&error.message===messages.assistantLinkValueMissing?messages.assistantLinkValueMissing:messages.aiPlanMissing,502); }
  } catch (e) {
    return fail(e instanceof Error ? e.message : messages.planPreparationFailed);
  }
}
