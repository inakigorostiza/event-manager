import { EventType, ParameterType } from './enums';

export interface Parameter {
  name: string;
  type: ParameterType;
  required: boolean | 'rec';
  example_value: string;
  description: string;
  isPII?: boolean;
}

export interface Journey {
  id: string;
  name: string;
  description?: string | null;
  screenshotUrl?: string | null;
  comment?: string | null;
  position: number;
  createdAt: string;
  updatedAt: string;
  funnels?: Funnel[];
  events?: EventRecord[];
}

export interface Funnel {
  id: string;
  journeyId: string;
  name: string;
  description?: string | null;
  screenshotUrl?: string | null;
  comment?: string | null;
  eventCount: number;
  position: number;
  createdAt: string;
  events?: EventRecord[];
}

export interface EventRecord {
  id: string;
  journeyId?: string | null;
  funnelId?: string | null;
  name: string;
  eventType: EventType;
  parameters: Parameter[];
  position: number;
  screenshotUrl?: string | null;
  comment?: string | null;
  isNewCustom: boolean;
  createdAt: string;
}

export interface Ga4Event {
  id: string;
  name: string;
  eventType: EventType;
  category?: string | null;
  subcategory?: string | null;
  description?: string | null;
  parameters: Parameter[];
}

export interface CustomEvent {
  id: string;
  name: string;
  parameters: Parameter[];
  createdAt: string;
}

// API request/response types
export interface CreateJourneyInput {
  name: string;
  description?: string;
  comment?: string;
}

export interface UpdateJourneyInput {
  name?: string;
  description?: string;
  screenshotUrl?: string;
  comment?: string;
}

export interface CreateFunnelInput {
  name: string;
  description?: string;
  comment?: string;
  eventCount: number;
}

export interface UpdateFunnelInput {
  name?: string;
  description?: string;
  screenshotUrl?: string;
  comment?: string;
}

export interface CreateEventInput {
  journeyId?: string;
  funnelId?: string;
  name: string;
  eventType: EventType;
  parameters?: Parameter[];
  position?: number;
  comment?: string;
  isNewCustom?: boolean;
}

export interface UpdateEventInput {
  name?: string;
  eventType?: EventType;
  parameters?: Parameter[];
  screenshotUrl?: string;
  comment?: string;
  isNewCustom?: boolean;
}

export interface ReorderInput {
  items: { id: string; position: number }[];
}
