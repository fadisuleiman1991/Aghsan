import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import type { PropertyDefinition } from "../properties/tree-properties";
import type { Node } from "./model";
import { dayTripImage } from "./example-media";
import { exampleTranslations, type ExampleTranslate } from "./example-translations";
import { initialQuizNodes } from "./quiz-example";
import type { TaskStatus } from "./tasks";
import { configurableTreeExample, type TreeExampleOptions } from "./configurable-tree-example";
import type { RelationType } from "./node-relations";

type ExampleType = { id: string; semantics?: string };
type Example = {
  nodes: Node[];
  propertyDefinitions: PropertyDefinition[];
  relationTypes?: RelationType[];
};
type SampleNode = {
  label: string;
  description?: string;
  image?: string;
  children?: readonly SampleNode[];
  status?: TaskStatus;
  quantity?: number;
  storage?: "shelf" | "drawer";
};

const content: readonly SampleNode[] = [
  {
    label: messages.exampleTrip,
    children: [
      {
        label: messages.examplePlan,
        children: [
          {
            label: messages.exampleTrain,
            description: messages.exampleTrainNote,
            image: dayTripImage("train"),
          },
          {
            label: messages.exampleArrival,
            description: messages.exampleArrivalNote,
            image: dayTripImage("arrival"),
          },
          {
            label: messages.exampleOldTown,
            description: messages.exampleOldTownNote,
            image: dayTripImage("old-town"),
          },
          {
            label: messages.exampleRiver,
            description: messages.exampleRiverNote,
            image: dayTripImage("river"),
          },
          {
            label: messages.exampleMuseum,
            description: messages.exampleMuseumNote,
            image: dayTripImage("museum"),
          },
          {
            label: messages.exampleLunch,
            description: messages.exampleLunchNote,
            image: dayTripImage("lunch"),
          },
          {
            label: messages.exampleGarden,
            description: messages.exampleGardenNote,
            image: dayTripImage("garden"),
          },
          {
            label: messages.exampleLookout,
            description: messages.exampleLookoutNote,
            image: dayTripImage("lookout"),
          },
          {
            label: messages.exampleReturn,
            description: messages.exampleReturnNote,
            image: dayTripImage("return"),
          },
        ],
      },
      {
        label: messages.examplePacking,
        children: [
          { label: messages.exampleWater },
          { label: messages.exampleMap },
          { label: messages.exampleTickets },
          { label: messages.exampleRaincoat },
        ],
      },
    ],
  },
  {
    label: messages.exampleBackupPlan,
    description: messages.exampleBackupNote,
    children: [
      {
        label: messages.exampleIndoorStop,
        description: messages.exampleMuseumNote,
        image: dayTripImage("museum"),
      },
      { label: messages.exampleEarlierTrain },
      { label: messages.exampleMeetingPoint, description: messages.exampleArrivalNote },
    ],
  },
];

// Keep phases at the root so all task cases are visible on first open.
const tasks: readonly SampleNode[] = [
  {
    label: messages.examplePreparation,
    children: [
      { label: messages.exampleScope, status: "done" },
      { label: messages.exampleLayout, status: "inProgress" },
      { label: messages.exampleAudience, status: "done" },
      { label: messages.exampleSketch, status: "done" },
      { label: messages.exampleChecklist, status: "todo" },
    ],
  },
  {
    label: messages.exampleBuildPhase,
    children: [
      { label: messages.exampleNavigation, status: "done" },
      { label: messages.exampleContactForm, status: "inProgress" },
      { label: messages.exampleAssets, status: "inProgress" },
      { label: messages.exampleTranslations, status: "todo" },
      { label: messages.examplePermissions, status: "blocked" },
      { label: messages.exampleAccessibility, status: "todo" },
    ],
  },
  {
    label: messages.exampleLaunch,
    children: [
      { label: messages.exampleReview, status: "todo" },
      {
        label: messages.examplePublish,
        status: "blocked",
        description: messages.exampleBlockedNote,
      },
      { label: messages.exampleTestForms, status: "inProgress" },
      { label: messages.exampleArchive, status: "todo" },
      { label: messages.exampleFeedback, status: "todo" },
      { label: messages.exampleMonitor, status: "todo" },
    ],
  },
];

const knowledge: readonly SampleNode[] = [
  {
    label: messages.exampleWeb,
    children: [
      {
        label: messages.exampleFrontend,
        children: [
          { label: messages.exampleHtml, description: messages.exampleHtmlNote },
          { label: messages.exampleCss, description: messages.exampleCssNote },
          { label: messages.exampleJavaScript, description: messages.exampleJavaScriptNote },
          { label: messages.exampleSemantics, description: messages.exampleHtmlNote },
          { label: messages.exampleResponsive, description: messages.exampleCssNote },
        ],
      },
      {
        label: messages.exampleCommunication,
        children: [
          { label: messages.exampleHttp, description: messages.exampleHttpNote },
          { label: messages.exampleJson, description: messages.exampleJsonNote },
          { label: messages.exampleHeaders },
          { label: messages.exampleStatusCodes },
          { label: messages.exampleCaching },
        ],
      },
      {
        label: messages.exampleQuality,
        children: [
          { label: messages.exampleAccessibility },
          { label: messages.exampleKeyboard },
          { label: messages.exampleUnitTests },
          { label: messages.exampleIntegration },
          { label: messages.examplePerformance },
          { label: messages.examplePrivacy },
        ],
      },
    ],
  },
];

const properties: readonly SampleNode[] = [
  {
    label: messages.exampleInventory,
    children: [
      {
        label: messages.exampleOfficeSupplies,
        children: [
          { label: messages.exampleNotebooks, quantity: 6, storage: "shelf" },
          { label: messages.examplePens, quantity: 14, storage: "drawer" },
          { label: messages.examplePaper, quantity: 12, storage: "shelf" },
          { label: messages.exampleEnvelopes, quantity: 25, storage: "drawer" },
          { label: messages.exampleLabels, quantity: 18, storage: "drawer" },
        ],
      },
      {
        label: messages.exampleElectronics,
        children: [
          { label: messages.exampleCables, quantity: 3, storage: "drawer" },
          { label: messages.exampleAdapters, quantity: 2, storage: "shelf" },
          { label: messages.exampleKeyboards, quantity: 4, storage: "shelf" },
          { label: messages.exampleMice, quantity: 5, storage: "drawer" },
          { label: messages.exampleBatteries, quantity: 8, storage: "drawer" },
          { label: messages.exampleChargers, quantity: 3, storage: "shelf" },
        ],
      },
      {
        label: messages.examplePacking,
        children: [
          { label: messages.exampleBoxes, quantity: 10, storage: "shelf" },
          { label: messages.exampleTape, quantity: 3, storage: "drawer" },
          { label: messages.exampleBubbleWrap, quantity: 2, storage: "shelf" },
          { label: messages.exampleScissors, quantity: 1, storage: "drawer" },
          { label: messages.exampleBags, quantity: 15, storage: "shelf" },
        ],
      },
    ],
  },
];

const exampleHints = {
  content: messages.exampleContentHint,
  tasks: messages.exampleTasksHint,
  quiz: messages.quizExampleHint,
  knowledge: messages.exampleKnowledgeHint,
  properties: messages.examplePropertiesHint,
} as const;

function exampleKind(type: string, types: readonly ExampleType[]) {
  const match = types.find((candidate) => candidate.id === type);
  const semantics = match?.semantics ?? match?.id;
  if (semantics && Object.hasOwn(exampleHints, semantics)) {
    return semantics as keyof typeof exampleHints;
  }
  return null;
}

export function treeExampleCopy(type: string, types: readonly ExampleType[]) {
  const kind = exampleKind(type, types);
  if (!kind) return null;
  return {
    label:
      kind === "quiz"
        ? messages.quizExampleAdd
        : kind === "tasks"
          ? messages.taskExampleAdd
          : messages.treeExampleAdd,
    hint: exampleHints[kind],
  };
}

export function initialTreeExample(
  enabled: boolean,
  type: string,
  types: readonly ExampleType[],
  t: ExampleTranslate,
): Example {
  const kind = enabled ? exampleKind(type, types) : null;
  if (!kind) return { nodes: [], propertyDefinitions: [] };
  if (kind === "quiz") {
    return { nodes: initialQuizNodes(true, type, types, t), propertyDefinitions: [] };
  }

  const quantityCopy = exampleTranslations(t);
  const quantity: PropertyDefinition = {
    id: "example-quantity",
    name: quantityCopy.text(messages.exampleQuantity),
    type: "number",
    defaultMode: "childrenSum",
    options: [],
    children: [],
    dataTranslations: quantityCopy.rows(),
  };
  const storageCopy = exampleTranslations(t);
  const places = {
    shelf: storageCopy.text(messages.exampleShelf),
    drawer: storageCopy.text(messages.exampleDrawer),
  };
  const storage: PropertyDefinition = {
    id: "example-storage",
    name: storageCopy.text(messages.exampleStorage),
    type: "select",
    options: Object.values(places),
    children: [],
    dataTranslations: storageCopy.rows(),
  };
  const samples = { content, tasks, knowledge, properties }[kind];
  const branchColor = dataColors[kind];
  const rows: Node[] = [];

  function add(list: readonly SampleNode[], parentId: string | null) {
    list.forEach((entry, order) => {
      const copy = exampleTranslations(t);
      const node: Node = {
        id: crypto.randomUUID(),
        parentId,
        kind: entry.children ? "category" : "item",
        name: copy.text(entry.label),
        description: entry.description ? copy.text(entry.description) : "",
        image: entry.image ?? "",
        color: entry.children ? branchColor : dataColors.node,
        order,
        props: [],
        dataTranslations: copy.rows(),
      };
      if (entry.status) {
        node.status = entry.status;
        node.done = entry.status === "done";
      }
      if (entry.quantity !== undefined) {
        node.props.push({
          id: quantity.id,
          name: quantity.name,
          value: String(entry.quantity),
          children: [],
        });
      }
      if (entry.storage) {
        node.props.push({
          id: storage.id,
          name: storage.name,
          value: places[entry.storage],
          children: [],
        });
      }
      rows.push(node);
      if (entry.children) add(entry.children, node.id);
    });
  }

  add(samples, null);
  return { nodes: rows, propertyDefinitions: kind === "properties" ? [quantity, storage] : [] };
}

export function treeCreationExample(
  enabled: boolean,
  type: string,
  types: readonly ExampleType[],
  t: ExampleTranslate,
  options?: TreeExampleOptions,
): Example {
  const example = initialTreeExample(enabled, type, types, t);
  const kind = enabled && exampleKind(type, types);
  return kind && options ? configurableTreeExample(example.nodes, options, kind, t) : example;
}
