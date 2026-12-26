export type EntityKey = "acme" | "vanguard" | "apex" | "tom_lead" | "northstar";

export type WorkflowKey =
  | "generateQuote"
  | "checkClearance"
  | "submitApprovals"
  | "submitOrder"
  | "seeStatus";

export type StepState = "pending" | "active" | "done";

export type RailTab = "home" | "plan" | "actions" | "order-actions" | "salesforce";
export type LeftView = "home" | "briefing" | "leads";
export type OrderViewMode = "command" | "standard";

export interface OrderEntity {
  key: EntityKey;
  accountName: string;
  badge: string;
  dealValue: string;
  dealStatus: string;
  products: string;
  quoteId: string;
  quoteClearance: string;
  approvalRequired: boolean;
  approvalReason: string;
  approvalStatus: string;
  orderId: string;
  orderStatus: string;
  stageIndex: number;
  workflow: Record<WorkflowKey, StepState>;
  nbsHeadline: string;
  nbsRationale: string;
  emailDesc: string;
  callDesc: string;
  taskDesc: string;
  confidence: string;
  impact: string;
  priority: string;
  customOmSummary: string | null;
}

export interface LineItem {
  sku: string;
  qty: string;
  term: string;
  discount: string;
  net: string;
}

export interface OrderMeta {
  billingTerms: string;
  sla: string;
  approver: string;
  poStatus: string;
  legalStatus: string;
  lineItems: LineItem[];
}

export interface PlaybookReasoning {
  nbsHeadline: string;
  nbsRationale: string;
  emailDesc: string;
  callDesc: string;
  taskDesc: string;
  confidence: string;
  impact: string;
  priority: string;
  omSummary: string;
}

export interface Playbook {
  id: number;
  title: string;
  desc: string;
  playbookLabel: string;
  targetEntityKey: EntityKey;
  prompt: string;
  chips: string[];
  reasoned: PlaybookReasoning;
}

export interface SfRecord {
  entityKey: EntityKey;
  type: string;
  name: string;
  line1: string;
  line2: string;
  cta: string;
}

export interface CrmLookupItem {
  entityKey: EntityKey | null;
  category: string;
  label: string;
  chip: string;
}

export interface StoreOption {
  id: string;
  label: string;
}

export type FieldType = "text" | "email" | "number" | "date" | "select" | "lookup";

export interface CreateField {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  options?: string[];
  lookupObject?: string;
  defaultValue?: string;
}

export type CreateSchemas = Record<string, CreateField[]>;

export interface AttachedFile {
  name: string;
  size: number;
}

export interface CreatedRecord {
  objectType: string;
  id: string;
  name: string;
  summary: string;
}

export interface PlanPriority {
  title: string;
  detail: string;
  entityKey: EntityKey;
}

export interface WatchItem {
  label: string;
  note: string;
  entityKey: EntityKey;
}

export interface BriefingDeal {
  title: string;
  detail: string;
  entityKey: EntityKey;
  prompt: string;
}

export interface LeadSignal {
  name: string;
  role: string;
  signal: string;
  entityKey: EntityKey;
}
