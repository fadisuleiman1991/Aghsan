import type {Account,AccountPage} from "./admin-user-types";

export type AdminAccountCursor={page:number;index:number};
export const firstAdminAccountCursor:AdminAccountCursor={page:1,index:0};
export const maxAdminFilterScanPages=5;
export type AdminAccountMatch=(account:Account,emailEnabled:boolean)=>boolean;

/** Apply the actual tree predicate to authorized server pages. Never download
 * the complete account directory, and never describe a partial scan as a
 * global zero-result search. A cursor can resume within a source page. */
export async function scanAdminAccountPage(
 start:AdminAccountCursor,
 read:(page:number)=>Promise<AccountPage>,
 matches:AdminAccountMatch,
 maxSourcePages=maxAdminFilterScanPages,
){
 if(!Number.isSafeInteger(start.page)||start.page<1||start.index<0)throw Error("Invalid account cursor");
 const users:Account[]=[];
 let page=start.page,index=start.index,emailEnabled=false,total=0;
 let pageSize=25;
 for(let scanned=0;scanned<maxSourcePages;scanned++){
  const source=await read(page);
  if(source.page!==page||!Number.isSafeInteger(source.pageSize)||source.pageSize<1||source.pageSize>100||source.users.length>source.pageSize||!Number.isSafeInteger(source.total)||source.total<0)
    throw Error("Invalid account page");
  emailEnabled=source.emailEnabled;total=source.total;pageSize=source.pageSize;
  while(index<source.users.length){
   const account=source.users[index++];
   if(matches(account,emailEnabled)&&!users.some(previous=>previous.id===account.id))users.push(account);
   if(users.length>=pageSize){
    const next=index<source.users.length?{page,index}:page*pageSize<total?{page:page+1,index:0}:null;
    return {users,emailEnabled,total,pageSize,next};
   }
  }
  if(page*pageSize>=total)return {users,emailEnabled,total,pageSize,next:null};
  page++;index=0;
 }
 return {users,emailEnabled,total,pageSize,next:{page,index}};
}
