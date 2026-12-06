import {sendAccountEmail} from "../../infrastructure/email/send-account-email";
import { messages } from "../../shared/i18n/translations";
import {translateText} from '../../shared/i18n/i18n';
import {isLanguage} from '../../shared/i18n/locales';
import {db,config,random,digest} from '../../infrastructure/cloudflare/server';
export const mailReady=()=>!!(config().MAIL_API_KEY&&config().MAIL_FROM);
export async function throttle(key:string,max=5,minutes=15){const k=await digest('rate:'+key);const now=Date.now();const old=await db().prepare('SELECT * FROM login_attempts WHERE key=?').bind(k).first<any>();if(old&&old.expires>now&&old.count>=max)throw Error(messages.tooManyAttempts);await db().prepare('INSERT INTO login_attempts(key,count,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires<? THEN 1 ELSE count+1 END, expires=CASE WHEN expires<? THEN excluded.expires ELSE expires END').bind(k,now+minutes*60000,now,now).run();}
export async function issueToken(account:{id:string;email:string},purpose:'verify'|'reset',origin:string,language='ar'){
 if(!mailReady())throw Error(messages.emailDeliveryIsNotConfiguredConnectAn);
 const token=random();const hash=await digest(token);const expires=Date.now()+(purpose==='verify'?86400000:1800000);await db().prepare('INSERT INTO account_tokens(token,user_id,purpose,expires,used) VALUES (?,?,?,?,NULL)').bind(hash,account.id,purpose,expires).run();
 const url=origin+'/#'+purpose+'='+token;
 const lang=isLanguage(language)?language:'ar';const title=translateText(purpose==='verify'?messages.verifyYourAghsanEmail:messages.resetYourAghsanPassword,lang);const text=title+'\n\n'+url+'\n\n'+translateText(messages.ignoreThisEmailIfYouDidNot,lang);

 try{
 const response=await sendAccountEmail(account.email,title,text,hash);
 if(!response.ok)throw Error(messages.emailSendFailed);await db().prepare('DELETE FROM account_tokens WHERE user_id=? AND purpose=? AND token<>? AND used IS NULL').bind(account.id,purpose,hash).run();
 }catch(e){await db().prepare('DELETE FROM account_tokens WHERE token=?').bind(hash).run();throw e}
}
