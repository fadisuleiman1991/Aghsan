import { messages } from "../../shared/i18n/translations";
import { dataColors } from "../../shared/theme/colors";
import type { PropertyDefinition } from "../properties/tree-properties";
import type { Node } from "./model";
import { dayTripImage } from "./example-media";
import { initialQuizNodes } from "./quiz-example";
import type { TaskStatus } from "./tasks";

type ExampleType = { id: string; semantics?: string };
type Translate = (message: string, ...values: (string | number)[]) => string;
type Example = {
  nodes: Node[];
  propertyDefinitions: PropertyDefinition[];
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
  { label: messages.exampleTrip, children: [
    { label: messages.examplePlan, children: [
      { label: messages.exampleTrain, description: messages.exampleTrainNote, image: dayTripImage("train") },
      { label: messages.exampleArrival, description: messages.exampleArrivalNote, image: dayTripImage("arrival") },
      { label: messages.exampleOldTown, description: messages.exampleOldTownNote, image: dayTripImage("old-town") },
      { label: messages.exampleRiver, description: messages.exampleRiverNote, image: dayTripImage("river") },
      { label: messages.exampleMuseum, description: messages.exampleMuseumNote, image: dayTripImage("museum") },
      { label: messages.exampleLunch, description: messages.exampleLunchNote, image: dayTripImage("lunch") },
      { label: messages.exampleGarden, description: messages.exampleGardenNote, image: dayTripImage("garden") },
      { label: messages.exampleLookout, description: messages.exampleLookoutNote, image: dayTripImage("lookout") },
      { label: messages.exampleReturn, description: messages.exampleReturnNote, image: dayTripImage("return") },
    ] },
    { label: messages.examplePacking, children: [
      { label: messages.exampleWater },
      { label: messages.exampleMap },
    ] },
  ] },
  { label: messages.exampleBackupPlan, description: messages.exampleBackupNote },
];

// Keep categories at the top level so all four tasks are visible on
// first open, without expanding an extra project branch.
const tasks: readonly SampleNode[] = [
  { label: messages.examplePreparation, children: [
    { label: messages.exampleScope, status: "done" },
    { label: messages.exampleLayout, status: "inProgress" },
  ] },
  { label: messages.exampleLaunch, children: [
    { label: messages.exampleReview, status: "todo" },
    { label: messages.examplePublish, status: "blocked", description: messages.exampleBlockedNote },
  ] },
];

const knowledge: readonly SampleNode[] = [
  { label: messages.exampleWeb, children: [
    { label: messages.exampleFrontend, children: [
      { label: messages.exampleHtml, description: messages.exampleHtmlNote },
      { label: messages.exampleCss, description: messages.exampleCssNote },
    ] },
    { label: messages.exampleCommunication, children: [
      { label: messages.exampleHttp, description: messages.exampleHttpNote },
      { label: messages.exampleJson, description: messages.exampleJsonNote },
    ] },
  ] },
];

const properties: readonly SampleNode[] = [
  { label: messages.exampleInventory, children: [
    { label: messages.exampleOfficeSupplies, children: [
      { label: messages.exampleNotebooks, quantity: 6, storage: "shelf" },
      { label: messages.examplePens, quantity: 14, storage: "drawer" },
    ] },
    { label: messages.exampleElectronics, children: [
      { label: messages.exampleCables, quantity: 3, storage: "drawer" },
      { label: messages.exampleAdapters, quantity: 2, storage: "shelf" },
    ] },
  ] },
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
    label: kind === "quiz" ? messages.quizExampleAdd : kind === "tasks" ? messages.taskExampleAdd : messages.treeExampleAdd,
    hint: exampleHints[kind],
  };
}

export function initialTreeExample(
  enabled: boolean, type: string, types: readonly ExampleType[], t: Translate,
): Example {
  const kind = enabled ? exampleKind(type, types) : null;
  if (!kind) return { nodes: [], propertyDefinitions: [] };
  if (kind === "quiz") {
    return { nodes: initialQuizNodes(true, type, types, t), propertyDefinitions: [] };
  }

  const quantity: PropertyDefinition = {
    id: "example-quantity", name: t(messages.exampleQuantity), type: "number",
    defaultMode: "childrenSum", options: [], children: [],
  };
  const places = { shelf: t(messages.exampleShelf), drawer: t(messages.exampleDrawer) };
  const storage: PropertyDefinition = {
    id: "example-storage", name: t(messages.exampleStorage), type: "select",
    options: Object.values(places), children: [],
  };
  const samples = { content, tasks, knowledge, properties }[kind];
  const branchColor = dataColors[kind];
  const rows: Node[] = [];

  function add(list: readonly SampleNode[], parentId: string | null) {
    list.forEach((entry, order) => {
      const node: Node = {
        id: crypto.randomUUID(), parentId, kind: entry.children ? "category" : "item",
        name: t(entry.label), description: entry.description ? t(entry.description) : "",
        image: entry.image ?? "", color: entry.children ? branchColor : dataColors.node,
        order, props: [],
      };
      if (entry.status) {
        node.status = entry.status;
        node.done = entry.status === "done";
      }
      if (entry.quantity !== undefined) {
        node.props.push({ id: quantity.id, name: quantity.name, value: String(entry.quantity), children: [] });
      }
      if (entry.storage) {
        node.props.push({ id: storage.id, name: storage.name, value: places[entry.storage], children: [] });
      }
      rows.push(node);
      if (entry.children) add(entry.children, node.id);
    });
  }

  add(samples, null);
  return { nodes: rows, propertyDefinitions: kind === "properties" ? [quantity, storage] : [] };
}
