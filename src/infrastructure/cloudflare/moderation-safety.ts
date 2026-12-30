import { db, fail } from "./server";
import { messages } from "../../shared/i18n/translations";
import { termsVersion } from "../../shared/accounts/moderation";

export async function hasAcceptedTerms(accountId:string) {
  return !!await db().prepare("SELECT 1 FROM accepted_terms WHERE user_id=? AND version=?").bind(accountId,termsVersion).first();
}
export async function termsRequired(accountId:string):Promise<Response|null> {
  return await hasAcceptedTerms(accountId) ? null : fail(messages.termsAcceptanceRequired,428);
}
/** SQL expressions must be generated from trusted constant fragments, not input.
 * Relationship blocking is symmetric for visibility and direct communication. */
export const unblockedSql=(first:string,second:string)=>`NOT EXISTS (SELECT 1 FROM user_blocks safety_block WHERE (safety_block.blocker=${first} AND safety_block.blocked=${second}) OR (safety_block.blocker=${second} AND safety_block.blocked=${first}))`;
export async function isUnblocked(first:string,second:string){
  if(first===second||!first||!second)return true;
  return !!await db().prepare(`SELECT 1 WHERE ${unblockedSql("?1","?2")}`).bind(first,second).first();
}
export const publicTreeAllowedSql=(tree:string,actor:string)=>`(${tree}.visibility='public' AND ${unblockedSql(actor,`${tree}.owner`)})`;
