"use client";
import { useEffect, useRef, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  GraduationCap,
  Network,
  Plus,
  Redo2,
  RotateCcw,
  Undo2,
  X,
} from "lucide-react";
import { usePreferences } from "../preferences/preferences";
import { TransientSettings } from "../preferences/settings-store";
import TreeViewTabs from "../tree-editor/components/toolbar/TreeViewTabs";
import TreeCanvas from "../tree-editor/components/TreeCanvas";
import CanvasActions from "../tree-editor/components/toolbar/CanvasActions";
import SearchControl from "../tree-editor/components/toolbar/SearchControl";
import FavoriteNodes from "../tree-editor/components/toolbar/FavoriteNodes";
import SavedViews from "../tree-editor/components/toolbar/SavedViews";
import Breadcrumb from "../tree-editor/components/Breadcrumb";
import NodeDialog from "../tree-editor/components/node-actions/NodeDialog";
import { NodeTypeProvider } from "../tree-editor/components/fields/NodeTypeProvider";
import {foldSearchText} from "../../domain/filtering/search-text";
import { messages } from "../../shared/i18n/translations";
import ActionButton from "../../shared/ui/ActionButton";
import Dialog from "../../shared/ui/Dialog";
import { WorkspaceContext } from "../../workspace/context";
import { useDesktopWorkspace } from "../../workspace/hooks/useDesktopWorkspace";
import {
  closedBranchId,
  lessonCopy,
  movedNodeId,
  nextGroupStep,
  nextStep,
  previousGroupStep,
  previousStep,
  requiredViews,
  targetFolderId,
  tourGroups,
  tourPosition,
  tourSteps,
  trainingOwner,
  type TourStep,
} from "./training-tour";
import { useTrainingTree } from "./useTrainingTree";
import TrainingLibraryPractice, {
  hasAccountPractice,
  hasLibraryPractice,
  TrainingAccountPractice,
} from "./TrainingLibraryPractice";

export default function TrainingWorkspace({ onExit }: { onExit: () => void }) {
  const [session, setSession] = useState(0);
  return (
    <TransientSettings key={session} owner={trainingOwner}>
      <Tour onExit={onExit} onRestart={() => setSession(session + 1)} />
    </TransientSettings>
  );
}

function Tour({ onExit, onRestart }: { onExit: () => void; onRestart: () => void }) {
  const { t } = usePreferences();
  const work = useTrainingTree();
  const desktop = useDesktopWorkspace();
  const [step, setStep] = useState<TourStep>("intro");
  const [completed, setCompleted] = useState<ReadonlySet<TourStep>>(new Set());
  const [backward, setBackward] = useState(false);
  const [visited, setVisited] = useState<string[]>([]);
  const [flippedGridCard, setFlippedGridCard] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const guideRef = useRef<HTMLDivElement>(null);
  const lessonHeading = useRef<HTMLHeadingElement>(null);
  const { view } = work;
  const { group, groupIndex, stepIndex } = tourPosition(step);
  const [title, hint] = lessonCopy(t, step);
  const active = work.tree?.nodes.find((n) => n.id === work.ops);
  const savedViews = work.preferences.values["tree:" + work.tree?.id + ":views"];
  const savedViewCount = Array.isArray(savedViews) ? savedViews.length : 0;
  const currentMoveParent = work.tree?.nodes.find((n) => n.id === movedNodeId)?.parentId;
  const searched =
    foldSearchText(work.search.trim()) === foldSearchText(t(messages.trainingWater));
  const expanded = work.expanded.has(closedBranchId);
  const visibleEditor = work.modal === "node";
  const review = completed.has(step);

  function snapshot() {
    return {
      expanded,
      selected: work.multiIds.size,
      descriptions: new Map(work.tree?.nodes.map((n) => [n.id, n.description])),
      currentMoveParent,
      future: work.future.length,
      sort: work.sort,
      slide: work.slide,
      searched,
      favorite: work.favoriteIds.size,
      favoritesOnly: work.favoritesOnly,
      savedViewCount,
    };
  }
  const baseline = useRef(snapshot());
  function jump(target: TourStep, focus = true) {
    if (target === step) return;
    baseline.current = snapshot();
    setBackward(tourSteps.indexOf(target) < tourSteps.indexOf(step));
    if (target === "views") setVisited([]);
    if (target === "grid") setFlippedGridCard(false);
    setStep(target);
    requestAnimationFrame(() => {
      if (guideRef.current) guideRef.current.scrollTop = 0;
      if (focus) lessonHeading.current?.focus({ preventScroll: true });
    });
  }

  useEffect(() => {
    titleRef.current?.focus();
  }, []);
  useEffect(() => {
    if (step === "views" && (requiredViews as readonly string[]).includes(view))
      setVisited((prev) => (prev.includes(view) ? prev : [...prev, view]));
  }, [step, view]);

  const conditions: Partial<Record<TourStep, boolean>> = {
    expand: expanded && expanded !== baseline.current.expanded,
    selection: work.multiIds.size > 0 && work.multiIds.size !== baseline.current.selected,
    add: !!work.tree?.nodes.some((n) => !baseline.current.descriptions.has(n.id)),
    edit: !!work.tree?.nodes.some(
      (n) =>
        baseline.current.descriptions.has(n.id) &&
        baseline.current.descriptions.get(n.id) !== n.description,
    ),
    move:
      currentMoveParent === targetFolderId &&
      currentMoveParent !== baseline.current.currentMoveParent,
    history: work.future.length > baseline.current.future,
    views: requiredViews.every((v) => visited.includes(v)),
    table: view === "table" && !!work.sort && work.sort !== baseline.current.sort,
    grid: view === "grid" && flippedGridCard,
    slides: view === "slides" && work.slide !== baseline.current.slide,
    search: searched && !baseline.current.searched,
    favorite:
      work.favoritesOnly &&
      work.favoriteIds.size > 0 &&
      (work.favoritesOnly !== baseline.current.favoritesOnly ||
        work.favoriteIds.size !== baseline.current.favorite),
    saved: savedViewCount > baseline.current.savedViewCount,
  };
  const practice = Object.hasOwn(conditions, step);
  const passed = !!conditions[step];
  useEffect(() => {
    if (!passed || review || backward) return;
    setCompleted((prev) => new Set([...prev, step]));
    jump(nextStep(step), false);
  }, [step, passed, review, backward]);

  const compactLibraryGuide = groupIndex === 0;
  function guideIcon(
    label: string,
    Icon: typeof ChevronLeft,
    onClick: () => void,
    options: {
      slot: string;
      primary?: boolean;
      hidden?: boolean;
      directional?: boolean;
    },
  ) {
    return (
      <ActionButton
        type="button"
        className={
          (options.primary ? "button primary" : "icon-button") + " training-navigation-button"
        }
        data-tour-navigation={options.slot}
        data-tour-placeholder={options.hidden || undefined}
        aria-label={label}
        title={label}
        disabled={options.hidden}
        aria-hidden={options.hidden || undefined}
        onClick={onClick}
      >
        <Icon
          className={options.directional ? "training-navigation-directional" : undefined}
          size={19}
          aria-hidden="true"
        />
      </ActionButton>
    );
  }
  function progressFor(index: number, count: number, position: number) {
    return t(messages.trainingGroupProgress, index + 1, tourGroups.length, position + 1, count);
  }
  const measurement = tourSteps.map((id) => {
    const location = tourPosition(id);
    const [label, body] = lessonCopy(t, id);
    return (
      <div key={id} className="training-lesson-measure">
        {location.group && (
          <div className="training-progress">
            <strong>{t(location.group.title)}</strong>
            <span>
              {progressFor(location.groupIndex, location.group.steps.length, location.stepIndex)}
            </span>
          </div>
        )}
        <h2>{label}</h2>
        <p>{body}</p>
        {location.group && <p className="training-review">{t(messages.trainingReview)}</p>}
      </div>
    );
  });
  const nextLabel = t(
    practice && !review && !backward ? messages.trainingSkip : messages.trainingNextStep,
  );
  const focusOutline = step === "expand" || step === "move";
  const displayedError = work.error ? t(work.error) : "";

  return (
    <WorkspaceContext.Provider value={work.context}>
      <NodeTypeProvider>
        <main
          className="training-workspace"
          data-tour-step={step}
          data-training-library-group={compactLibraryGuide || undefined}
          data-desktop-workspace={desktop || undefined}
        >
          <header className="training-header">
            <h1 ref={titleRef} tabIndex={-1}>
              <GraduationCap size={21} aria-hidden="true" />
              {t(messages.trainingTour)}
            </h1>
            <ActionButton
              type="button"
              className="icon-button"
              aria-label={t(messages.trainingExit)}
              title={t(messages.trainingExit)}
              onClick={onExit}
            >
              <X size={19} aria-hidden="true" />
            </ActionButton>
          </header>
          <section className="training-instructions" aria-label={t(messages.trainingTour)}>
            <div className="training-lesson-reserve">
              <div className="training-lesson-measurements" aria-hidden="true" inert>
                {measurement}
              </div>
              <div
                ref={guideRef}
                className="training-lesson"
                aria-live="polite"
                aria-atomic="true"
                tabIndex={0}
              >
                {group && (
                  <div className="training-progress">
                    <strong>{t(group.title)}</strong>
                    <span>{progressFor(groupIndex, group.steps.length, stepIndex)}</span>
                  </div>
                )}
                <h2 ref={lessonHeading} tabIndex={-1}>
                  {title}
                </h2>
                <p>{hint}</p>
                {review && <p className="training-review">{t(messages.trainingReview)}</p>}
              </div>
            </div>
            <div
              className="training-guide-actions"
              role="group"
              aria-label={t(messages.trainingTour)}
            >
              {guideIcon(
                t(messages.trainingPreviousGroup),
                ChevronsLeft,
                () => jump(previousGroupStep(step)),
                { slot: "previous-group", hidden: step === "intro", directional: true },
              )}
              {guideIcon(
                t(messages.trainingPreviousStep),
                ChevronLeft,
                () => jump(previousStep(step)),
                { slot: "previous-step", hidden: step === "intro", directional: true },
              )}
              {guideIcon(
                step === "intro"
                  ? t(messages.trainingBegin)
                  : step === "done"
                    ? t(messages.trainingRestart)
                    : nextLabel,
                step === "done" ? RotateCcw : ChevronRight,
                step === "done" ? onRestart : () => jump(nextStep(step)),
                {
                  slot: "next-step",
                  primary: step === "intro" || step === "done" || !practice || review || backward,
                  directional: step !== "done",
                },
              )}
              {guideIcon(
                t(messages.trainingSkipGroup),
                ChevronsRight,
                () => jump(nextGroupStep(step)),
                {
                  slot: "next-group",
                  hidden: step === "intro" || step === "done",
                  directional: true,
                },
              )}
              {guideIcon(t(messages.tree), Network, () => work.setView("tree"), {
                slot: "tree",
                hidden: !focusOutline || view === "tree",
              })}
            </div>
          </section>
          <TrainingLibraryPractice treeName={work.tree?.name ?? ""} step={step} />
          {hasLibraryPractice(step) ? null : hasAccountPractice(step) ? (
            <TrainingAccountPractice key={step} step={step} />
          ) : (
            <div
              className="training-editor tree-workspace"
              onClickCapture={(event) => {
                if (
                  step === "grid" &&
                  view === "grid" &&
                  event.target instanceof Element &&
                  event.target.closest(".card-face-indicator")
                )
                  setFlippedGridCard(true);
              }}
            >
              <div className="training-editor-toolbar">
                <h2>{work.tree?.name}</h2>
                <div className="training-views">
                  <TreeViewTabs />
                </div>
                {desktop && <CanvasActions />}
                <div className="training-search">
                  <SearchControl />
                </div>
                <div className="training-utility-actions">
                  <span className="training-favorite">
                    <FavoriteNodes />
                  </span>
                  <span className="training-saved">
                    <SavedViews />
                  </span>
                </div>
                <div className="training-edit-actions">
                  <ActionButton
                    className="button accent training-add"
                    type="button"
                    onClick={() => work.addNode(work.scope)}
                  >
                    <Plus size={17} aria-hidden="true" />
                    {t(messages.addBranch)}
                  </ActionButton>
                  <button
                    type="button"
                    className="icon-button"
                    disabled={!work.past.length}
                    aria-label={t(messages.undo)}
                    title={t(messages.undo)}
                    onClick={work.undo}
                  >
                    <Undo2 size={17} />
                  </button>
                  <button
                    type="button"
                    className="icon-button"
                    disabled={!work.future.length}
                    aria-label={t(messages.redo)}
                    title={t(messages.redo)}
                    onClick={work.redo}
                  >
                    <Redo2 size={17} />
                  </button>
                </div>
              </div>
              <Breadcrumb />
              {displayedError && !visibleEditor && (
                <p className="form-error" role="alert">
                  {displayedError}
                </p>
              )}
              <TreeCanvas desktop={desktop} hideShare />
            </div>
          )}
        </main>
        <Dialog
          open={visibleEditor}
          title={t(work.editId ? messages.editNode : messages.newNode)}
          onCloseRequest={work.closeModal}
          className="modal wide"
        >
          {displayedError && (
            <p className="form-error" role="alert">
              {displayedError}
            </p>
          )}
          <NodeDialog hideAttachment />
        </Dialog>
        <Dialog
          open={!!active}
          title={active?.name || ""}
          onCloseRequest={work.closeModal}
          className="modal"
        >
          {active && (
            <div className="operation-menu embedded">
              <div className="operation-group">
                <ActionButton onClick={() => work.editNode(active)}>
                  {t(messages.editNode)}
                </ActionButton>
                {active.kind === "category" && (
                  <ActionButton
                    onClick={() => {
                      work.setOps(null);
                      work.addNode(active.id);
                    }}
                  >
                    {t(messages.addBranch)}
                  </ActionButton>
                )}
                <ActionButton onClick={() => void work.deleteNode(active)}>
                  {t(messages.deleteBranch)}
                </ActionButton>
              </div>
            </div>
          )}
        </Dialog>
      </NodeTypeProvider>
    </WorkspaceContext.Provider>
  );
}
