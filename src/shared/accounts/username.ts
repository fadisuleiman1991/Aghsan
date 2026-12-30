export const usernameMinLength=3;
export const usernameMaxLength=32;
const reservedNames=new Set([
  "admin","administrator","root","system","aghsan","support","help","security","moderator",
  "official","api","login","logout","register","account","settings","public","private",
  "anonymous","guest","owner","null","undefined","info","contact","billing","staff","team",
]);
/** Restrict handles to ASCII to avoid visually confusable Unicode identities.
 * Spelling is canonical, lowercased, and independent of display names. */
export function usernameCandidate(value:unknown):{ok:true;username:string|null}|{ok:false;reason:"invalid"|"unavailable"}{
  if(typeof value!=="string")return {ok:false,reason:"invalid"};
  const name=value.trim();
  if(!name)return {ok:true,username:null};
  if(name.length<usernameMinLength||name.length>usernameMaxLength||!/^[A-Za-z][A-Za-z0-9_]*$/.test(name))return {ok:false,reason:"invalid"};
  const username=name.toLowerCase();
  if(reservedNames.has(username)||reservedNames.has(username.split("_")[0]))return {ok:false,reason:"unavailable"};
  return {ok:true,username};
}
