"use client";
import { BookOpen, Download, Info, Sparkles, Layers, Video } from "lucide-react";
import { Popover } from "radix-ui";
import { createPortal } from "react-dom";
import { useId, useRef, useState, type MouseEvent } from "react";
import Dialog from "../../shared/ui/Dialog";
import VideoPlayer from "../../shared/ui/VideoPlayer";
import InfoDialogButton from "../../shared/ui/InfoDialogButton";
import { promoFormatForDevice, growthVideoFilename, promoVideoFilename, promoVariantForAccount, promoVariantForAudience, randomPromoVariant, otherPromoVariant, type PromoVariant } from "../promo-video";
import KeyboardPopover from "../../shared/ui/KeyboardPopover";
import ActionButton from "../../shared/ui/ActionButton";
import { InstallSettingsAction } from "../../features/install/InstallApp";
import { installCopy } from "../../shared/i18n/install-copy";
import { download, downloadReference } from "../../infrastructure/browser/download";
import { defaultLanguage, isLanguage, getLocale } from "../../shared/i18n/locales";
import { messages } from "../../shared/i18n/translations";
import { useWorkspace } from "../context";
import { usePreferences } from "../../features/preferences/preferences";
import { useDeviceState } from "../../features/preferences/settings-store";
import SearchField from "../../shared/ui/SearchField";
import { findHelpTopics, helpTopics, type HelpTopic } from "../help-topics";

const sections = [
  [messages.aboutOrganize, [messages.aboutTreeHierarchy, messages.aboutCustomTreeTypes, messages.aboutTypedProperties, messages.aboutMultiValueProperties, messages.aboutTreeStructure]],
  [messages.aboutViews, [messages.aboutFourViews, messages.aboutCardFaces, messages.aboutPropertyDisplay, messages.aboutViewFormatting, messages.aboutCardStudio, messages.aboutSavedViewSettings]],
  [messages.aboutSearchTools, [messages.aboutDirectAdvancedSearch, messages.aboutTypedFilters, messages.aboutMultiPropertySort, messages.aboutExpressions, messages.aboutFindReplace, messages.aboutEditingReplace]],
  [messages.aboutSharing, [messages.aboutFormats, messages.aboutImportModes, messages.aboutBulkAttachments, messages.aboutAppSettings, messages.aboutImportIntegrity, messages.aboutSharingModes]],
  [messages.aboutGeneral, [messages.aboutKeyAdvantage, messages.aboutLanguages, messages.aboutResponsive, messages.aboutTreeTypes]],
  [messages.aboutSecurity, [messages.aboutAccessControl, messages.aboutPermissionGroups, messages.aboutServerAuthorization, messages.aboutPasswordSecurity, messages.aboutSessionSecurity, messages.aboutSecureRequests, messages.aboutRecoveryLinks, messages.aboutDataIntegrity, messages.aboutVersionProtection, messages.aboutBackupsSecurity, messages.aboutActivityLog]],
  [messages.aboutTechnology, [messages.aboutQualityAudit, messages.aboutTestCoverage, messages.aboutArchitecture, messages.aboutLayerSeparation, messages.aboutStack, messages.aboutLargeTrees, messages.aboutInteroperability]],
] as const;

export const informationChoices = [
  {route:"helpFeatures",title:messages.aboutFeatures,icon:Sparkles},
  {route:"helpUses",title:messages.aboutUseCases,icon:Layers},
  {route:"helpDownload",title:messages.aboutDownloadApp,icon:Download},
  {route:"help",title:messages.desktopHelp,icon:BookOpen},
] as const;
type InformationRoute = typeof informationChoices[number]["route"];

export default function HelpDialog() {
  const {modal}=useWorkspace();
  const choice=informationChoices.find(item=>item.route===modal);
  return choice?<InformationContent route={choice.route}/>:null;
}

function InformationContent({route}:{route:InformationRoute}) {
  switch(route){
    case "helpFeatures": return <AdvantagesContent/>;
    case "helpUses": return <UseCasesContent/>;
    case "helpDownload": return <DownloadContent/>;
    default: return <HelpContent/>;
  }
}

function HelpContent() {
  return <div className="help"><HelpArticles/><GuideDownloadAction/></div>;
}

function GuideDownloadAction() {
  const { language, $tr } = useWorkspace();
  const { language: interfaceLanguage } = usePreferences();
  const [guideBusy, setGuideBusy] = useState(false);
  const [guideError, setGuideError] = useState(false);
  const guideLanguage = isLanguage(language) ? language : isLanguage(interfaceLanguage) ? interfaceLanguage : defaultLanguage;
  const guide = `Aghsan-User-Guide-${guideLanguage.toUpperCase()}.pdf`;
  const guideHref = `/guides/${guide}`;

  async function downloadInAndroid(event: MouseEvent<HTMLAnchorElement>) {
    const android = window as Window & {
      NativeFiles?: object;
      aghsanDownloadGuide?: (language: string) => boolean;
    };
    if (!android.NativeFiles && !android.aghsanDownloadGuide) return;
    event.preventDefault();
    if (guideBusy) return;

    setGuideError(false);
    if (android.aghsanDownloadGuide) {
      setGuideError(!android.aghsanDownloadGuide(guideLanguage.toUpperCase()));
      return;
    }

    setGuideBusy(true);
    try {
      const response = await fetch(guideHref);
      if (!response.ok) throw new Error("Guide unavailable");
      const pdf = await response.blob();
      if ((await pdf.slice(0, 5).text()) !== "%PDF-") throw new Error("Invalid PDF");
      // Older Android builds handle blob downloads via their file picker.
      download(pdf.slice(0, pdf.size, "application/pdf"), guide);
    } catch {
      setGuideError(true);
    } finally {
      setGuideBusy(false);
    }
  }

  return (
    <>
      <a
        className="button primary help-guide-link"
        href={guideHref}
        download={guide}
        onClick={downloadInAndroid}
        aria-busy={guideBusy}
        aria-disabled={guideBusy || undefined}
      >
        <Download size={16} aria-hidden="true" />
        {$tr(messages.downloadUserGuide)}
      </a>
      {guideError && <p className="form-error" role="alert">{$tr(messages.userGuideDownloadFailed)}</p>}
    </>
  );
}

function HelpArticles() {
  const { $tr } = useWorkspace();
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<HelpTopic | null>("start");
  const listId = useId();
  const matches = findHelpTopics(query, $tr);
  return <div className="help-articles">
    <SearchField value={query} onValueChange={setQuery} type="search"
      label={$tr(messages.helpSearchArticles)} clearLabel={$tr(messages.helpClearSearch)} controls={listId} />
    {!matches.length && <p role="status">{$tr(messages.helpNoArticles)}</p>}
    <div id={listId} className="help-article-list">
      {matches.map(id => {
        const article = helpTopics[id];
        const active = query.trim() ? true : expanded === id;
        return <div key={id} className="help-article" data-help-topic={id}>
          {query.trim() ? <h4>{$tr(article.title)}</h4> : <button type="button" className="help-article-toggle"
            aria-expanded={active} aria-controls={listId + "-" + id}
            onClick={() => setExpanded(active ? null : id)}><BookOpen size={16} aria-hidden="true" />{$tr(article.title)}</button>}
          <div className="help-article-body" id={listId + "-" + id} hidden={!active}>
            {active && article.lines.map(line => <p key={line}>{$tr(line)}</p>)}
          </div>
        </div>;
      })}
    </div>
  </div>;
}

/** One information entry point for the normal header, system workspaces and fullscreen. */
export function GeneralHelpButton({ disabled = false, local = false }: { disabled?: boolean; local?:boolean } = {}) {
  const { $tr,setModal } = useWorkspace();
  const {language}=usePreferences();
  const [open,setOpen]=useState(false);
  const [destination,setDestination]=useState<InformationRoute>();
  const trigger=useRef<HTMLButtonElement>(null);
  const launch=useRef(false);
  const title=$tr(messages.generalInformation);
  const host=trigger.current?.closest<HTMLElement>("[data-workspace-fullscreen], :fullscreen") ?? trigger.current?.ownerDocument.body;
  const choose=(route:InformationRoute)=>{
    launch.current=true;
    setOpen(false);
    if(local)setDestination(route);
    else setModal(route);
  };
  return <>
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger ref={trigger} type="button" className="icon-button general-info-button" aria-label={title} title={title} disabled={disabled}>
        <Info size={19} aria-hidden="true"/>
      </Popover.Trigger>
      {open&&<Popover.Portal container={host}>
        <KeyboardPopover className="preference-menu view-format-popover" dir={getLocale(language).direction}
          sideOffset={5} collisionPadding={8} align="end" aria-label={title}
          onCloseAutoFocus={event=>{if(launch.current){event.preventDefault();launch.current=false;}}}>
          <InformationMenuActions onChoose={choose}/>
        </KeyboardPopover>
      </Popover.Portal>}
    </Popover.Root>
    {destination&&host&&createPortal(<Dialog open title={$tr(informationChoices.find(item=>item.route===destination)!.title)}
      className="modal wide general-help-dialog" onCloseRequest={()=>{setDestination(undefined);trigger.current?.focus({preventScroll:true});}}>
      <InformationContent route={destination}/>
    </Dialog>,host)}
  </>;
}

export function InformationMenuActions({onChoose}:{onChoose:(route:InformationRoute)=>void}){
  const {$tr}=useWorkspace();
  return <div className="table-settings-menu" role="group" aria-label={$tr(messages.generalInformation)}>
    {informationChoices.map(({route,title,icon:Icon})=><ActionButton key={route} className="preference-menu-option"
      data-information-choice={route} onClick={()=>onChoose(route)}><Icon size={17} aria-hidden="true"/><span>{$tr(title)}</span></ActionButton>)}
  </div>;
}

function AdvantagesContent(){
  const {$tr}=useWorkspace();
  return <div className="help help-advantages"><p className="help-intro">{$tr(messages.aboutAghsanIntro)}</p><FeatureSections/></div>;
}
function FeatureSections(){
  const {$tr}=useWorkspace();
  return <>{sections.map(([heading, items]) => (
    <section key={heading}>
      <h3>{$tr(heading)}</h3>
      <ul>{items.map(item => <li key={item}>{item === messages.aboutKeyAdvantage ? <><strong>{$tr(messages.aboutKeyAdvantageLabel)}</strong> {$tr(item)}</> : $tr(item)}</li>)}</ul>
    </section>
  ))}</>;
}

const useCases=[
  [messages.aboutUseBusiness,messages.aboutUseBusinessExamples],[messages.aboutUseTrade,messages.aboutUseTradeExamples],
  [messages.aboutUseAssets,messages.aboutUseAssetsExamples],[messages.aboutUseEducation,messages.aboutUseEducationExamples],
  [messages.aboutUseKnowledge,messages.aboutUseKnowledgeExamples],[messages.aboutUseSoftware,messages.aboutUseSoftwareExamples],
  [messages.aboutUseCommunity,messages.aboutUseCommunityExamples],[messages.aboutUsePersonal,messages.aboutUsePersonalExamples],
  [messages.aboutUseLibrary,messages.aboutUseLibraryExamples],[messages.aboutUsePlanning,messages.aboutUsePlanningExamples],
] as const;
function UseCasesContent(){
  const {$tr}=useWorkspace();
  return <div className="help"><p className="help-intro">{$tr(messages.aboutUseCasesIntro)}</p>
    {useCases.map(([title,examples])=><section key={title}><h3>{$tr(title)}</h3><p>{$tr(examples)}</p></section>)}
  </div>;
}
function DownloadContent(){
  const {$tr,language}=useWorkspace();
  const {language:interfaceLanguage}=usePreferences();
  const currentLanguage=isLanguage(language)?language:isLanguage(interfaceLanguage)?interfaceLanguage:defaultLanguage;
  const copy=installCopy[currentLanguage];
  return <div className="help"><p className="help-intro">{$tr(messages.aboutDownloadIntro)}</p>
    <InstallSettingsAction/>
    <section><h3>{$tr(messages.aboutDownloadApple)}</h3><p>{copy.apple}</p></section>
    <section><h3>{$tr(messages.aboutDownloadOther)}</h3><p>{copy.other}</p></section>
    <section className="dialog-action-group" data-operation-group="">
      <PromoVideoButton variant="overview"/>
      <PromoVideoButton variant="growth"/>
    </section>
  </div>;
}

const promoTitle = (variant: PromoVariant) => variant === "growth" ? messages.aboutGrowthVideo : messages.aboutPromoVideo;
const promoWatchTitle = (variant: PromoVariant) => variant === "growth" ? messages.aboutWatchGrowthVideo : messages.aboutWatchOverviewVideo;

/** The main action uses a fixed A/B cohort, not a new random choice each click.
 * Guests retain a one-bit preference locally; signed-in users use their account ID. */
export function MainVideoButton(){
  const {user}=useWorkspace();
  const [guestVariant,setGuestVariant]=useDeviceState<PromoVariant|null>("promoFirstVariant",null);
  const chooseFirst=()=>{
    const audience=typeof window!=="undefined"?promoVariantForAudience(window.location?.search??""):undefined;
    if(audience)return audience;
    if(user?.id)return promoVariantForAccount(user.id);
    if(guestVariant==="growth"||guestVariant==="overview")return guestVariant;
    const variant=randomPromoVariant();
    setGuestVariant(variant);
    return variant;
  };
  return <PromoVideoButton variant="overview" chooseFirst={chooseFirst}/>;
}

/** Both entry points use the same suspended-caller dialog and native player. */
function PromoVideoButton({variant,chooseFirst}:{variant:PromoVariant;chooseFirst?:()=>PromoVariant}){
  const {$tr}=useWorkspace();
  const [activeVariant,setActiveVariant]=useState(variant);
  const [continued,setContinued]=useState(false);
  const header=!!chooseFirst;
  const label=$tr(header?messages.aboutVideos:promoTitle(variant));
  const icon=<Video size={19} aria-hidden="true"/>;
  const nextVariant=header&&!continued?otherPromoVariant(activeVariant):undefined;
  return <InfoDialogButton title={label}
    dialogTitle={$tr(promoTitle(activeVariant))}
    onOpenChange={open=>{if(open){setActiveVariant(chooseFirst?.()??variant);setContinued(false);}}}
    buttonClassName={header?"action-button icon-button promo-video-button":`action-button button primary help-guide-link promo-${variant}-button`}
    dialogClassName="modal wide promo-video-dialog"
    icon={header?icon:<>{icon}<span>{label}</span></>}>
    <PromoVideoContent key={activeVariant} variant={activeVariant} nextVariant={nextVariant}
      onContinue={next=>{setContinued(true);setActiveVariant(next);}}/>
  </InfoDialogButton>;
}

/** Choose the current interface language and device only when the player opens. */
function PromoVideoContent({variant,nextVariant,onContinue}:{variant:PromoVariant;nextVariant?:PromoVariant;onContinue:(next:PromoVariant)=>void}){
  const {$tr,language}=useWorkspace();
  const {language:interfaceLanguage}=usePreferences();
  const currentLanguage=isLanguage(language)?language:isLanguage(interfaceLanguage)?interfaceLanguage:defaultLanguage;
  const [filename]=useState(()=>variant==="growth"
    ? growthVideoFilename(currentLanguage,promoFormatForDevice())
    : promoVideoFilename(currentLanguage,promoFormatForDevice()));
  const [ended,setEnded]=useState(false);
  const label=$tr(promoTitle(variant));
  return <>
    <VideoPlayer src={`/videos/${filename}`} autoPlay aria-label={label} className="promo-video-player" onEnded={()=>setEnded(true)}/>
    <div className="dialog-action-group" data-operation-group="">
      <PromoDownloadLink filename={filename}/>
      {nextVariant&&ended&&<ActionButton className="button primary" data-promo-next="" onClick={()=>onContinue(nextVariant)}>
        <Video size={16} aria-hidden="true"/>{$tr(promoWatchTitle(nextVariant))}
      </ActionButton>}
    </div>
  </>;
}

/** Browser downloads use the normal anchor; installed Android uses the same
 * bounded same-origin blob download path as attachments and export files. */
function PromoDownloadLink({filename}:{filename:string}){
  const {$tr}=useWorkspace();
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState(false);
  const href=`/videos/${filename}`;
  async function downloadInAndroid(event:MouseEvent<HTMLAnchorElement>){
    const android=window as Window & {NativeFiles?:object;aghsanDownloadGuide?:(language:string)=>boolean};
    if(!android.NativeFiles&&!android.aghsanDownloadGuide)return;
    event.preventDefault();
    if(busy)return;
    setError(false);setBusy(true);
    try{await downloadReference(href,filename,"video/mp4");}
    catch{setError(true);}
    finally{setBusy(false);}
  }
  return <>
    <a className="button primary help-guide-link" href={href} download={filename} data-promo-download=""
      onClick={downloadInAndroid} aria-busy={busy} aria-disabled={busy||undefined}>
      <Download size={16} aria-hidden="true"/>{$tr(messages.aboutPromoDownload)}
    </a>
    {error&&<p className="form-error" role="alert">{$tr(messages.attachmentDownloadFailed)}</p>}
  </>;
}
