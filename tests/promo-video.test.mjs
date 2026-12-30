import {test} from "node:test";
import assert from "node:assert/strict";
import {growthVideoFilename,promoVideoFilename,promoFormatForDevice,promoVariantForAccount,promoVariantForAudience,randomPromoVariant,otherPromoVariant} from "../src/workspace/promo-video.ts";

test("growth video selects appropriate language and device orientation",()=>{
  assert.equal(promoVariantForAudience("?audience=business"),"overview");
  assert.equal(promoVariantForAudience("?audience=personal"),"growth");
  assert.equal(promoVariantForAudience("?tree=public"),undefined);
  assert.equal(promoVariantForAudience("?audience=unknown"),undefined);
  assert.equal(randomPromoVariant(()=>0.49),"overview");
  assert.equal(randomPromoVariant(()=>0.5),"growth");
  assert.equal(otherPromoVariant("growth"),"overview");
  assert.equal(otherPromoVariant("overview"),"growth");
  let overview=0;
  for(let i=0;i<1000;i++){
    const id="account-"+i;
    const variant=promoVariantForAccount(id);
    assert.equal(promoVariantForAccount(id),variant);
    if(variant==="overview")overview++;
  }
  assert.ok(overview>425&&overview<575,"roughly balanced stable account cohorts");
  for (const language of ["ar","de","en"]) {
    assert.equal(promoVideoFilename(language,"mobile"),"Aghsan-Promo-"+language.toUpperCase()+".mp4");
    assert.equal(promoVideoFilename(language,"desktop"),"Aghsan-Promo-"+language.toUpperCase()+"-Desktop.mp4");
    assert.equal(growthVideoFilename(language,"mobile"),"Aghsan-Tree-Growth-"+language.toUpperCase()+"-Mobile.mp4");
    assert.equal(growthVideoFilename(language,"desktop"),"Aghsan-Tree-Growth-"+language.toUpperCase()+"-Desktop.mp4");
  }
  for(const [userAgent,platform,maxTouchPoints,wide,expected] of [
    ["Mozilla Android","Linux",5,true,"mobile"],
    ["Mozilla iPhone","iPhone",5,true,"mobile"],
    ["Mozilla Macintosh","MacIntel",5,true,"mobile"],
    ["Mozilla desktop","Linux",0,false,"mobile"],
    ["Mozilla desktop","Linux",0,true,"desktop"]
  ]){
    globalThis.window={navigator:{userAgent,platform,maxTouchPoints},matchMedia:()=>({matches:wide})};
    try{assert.equal(promoFormatForDevice(),expected);}finally{delete globalThis.window;}
  }
});
