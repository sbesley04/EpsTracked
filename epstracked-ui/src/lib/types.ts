/** How the quoted text compares with the source thread. */
export type QuoteMatch = "exact" | "close" | "unmatched";

/** Someone named in a thread. The id is null when they have no profile. */
export interface NamedParty {
  name: string;
  id: string | null;
}

export interface EpsEvent {
  threadId: string;
  subject: string;
  eventId: string;
  eventType: string;
  layer: number;
  actor: string;
  actorIds: string[];
  recipient: string;
  recipientIds: string[];
  eventDescription: string;
  quotedEvidence: string;
  source: string;
  sourceType: string;
  dateCase: string;
  dateNormalized: string;
  dateConfidence: string;
  locationNormalized: string;
  locationConfidence: string;
  threadTraffickingLikelihood: number;
  traffickingFlag: boolean;
  traffickingLikelihood: number;
  judgementConfidence: number;
  traffickingIndicators: string;
  flagReasoning: string;
  isDuplicate: boolean;
  duplicateOf: string;
  quoteMatch: QuoteMatch;
  /** True when the model was given only the start of the thread. */
  sourceTruncated: boolean;
  /** Why the parties or description differ from what the model wrote. */
  correction?: string;
  namedInThread: NamedParty[];
}

export interface Entity {
  id: string;
  name: string;
  kind: "person" | "organization";
  asActor: number;
  asRecipient: number;
  totalEvents: number;
  flaggedEvents: number;
  connectionCount: number;
  connections: string[];
  eventTypes: Record<string, number>;
}

export interface Connection {
  source: string;
  target: string;
  count: number;
  flaggedCount: number;
}

export interface Summary {
  totalEvents: number;
  flaggedEvents: number;
  totalEntities: number;
  totalThreads: number;
  eventTypes: Record<string, number>;
  quoteMatches: Record<QuoteMatch, number>;
  truncatedThreads: number;
}

export interface Dataset {
  events: EpsEvent[];
  entities: Entity[];
  connections: Connection[];
  summary: Summary;
  /** Ids from before profiles were rebuilt, mapped to their new page. */
  legacyIds: Record<string, string>;
}

export const EVENT_TYPE_LABELS: Record<string, string> = {
  communicative: "Communicative",
  reported_allegation: "Reported allegation",
  concealment: "Concealment",
  relational: "Relational",
  realized: "Realized",
  financial: "Financial",
  "": "Unknown",
};
