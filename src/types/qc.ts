export type ModelStatus = 'Active' | 'Discontinued';

export type DispositionType = 'Rejected' | 'Rework';

export interface ProductModel {
  id: string;
  name: string;
  status: ModelStatus;
  updatedAt: string;
}

export interface PartSpec {
  id: string;
  name: string;
  compatibleModelIds: string[];
  allowedDispositions: DispositionType[];
  active: boolean;
  updatedAt: string;
}

export interface ResponsibleSectionSpec {
  id: string;
  name: string;
  active: boolean;
  updatedAt: string;
}

export interface DefectNote {
  id: string;
  createdAt: string;
  inspectionDate: string; // Date (YYYY-MM-DD)
  modelId: string; // Model
  partId: string; // Part
  disposition: DispositionType; // Rejected or Rework
  affectedQty: number; // Quantity
  dispositionReason: string; // Manual Reason
  responsibleSection: string; // Responsible Section Name
}

export interface ValidationIssue {
  field:
    | 'inspectionDate'
    | 'modelId'
    | 'partId'
    | 'disposition'
    | 'affectedQty'
    | 'dispositionReason'
    | 'responsibleSection';
  level: 'error';
  ruleName: string;
  message: string;
}

export interface ValidationResult {
  isValid: boolean;
  issues: ValidationIssue[];
}

export interface SummaryFilter {
  datePreset: 'today' | '7d' | '30d' | 'all' | 'custom';
  startDate: string;
  endDate: string;
  modelId: string; // 'ALL' or id
  partId: string; // 'ALL' or id
  disposition: DispositionType | 'ALL';
  responsibleSection: string; // 'ALL' or section name
}

export interface SavedSummarySnapshot {
  id: string;
  title: string;
  generatedAt: string;
  filter: SummaryFilter;
  totalNotes: number;
  totalUnits: number;
  rejectedUnits: number;
  reworkUnits: number;
  reportText: string;
}
