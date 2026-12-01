export type ModelStatus = 'Active' | 'Discontinued';

export type DispositionType = 'Rejected' | 'Rework';

export type StageType = 'Before' | 'After';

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
  defectCode?: string; // 4-digit Defect Code serial (e.g. 0001)
  createdAt: string;
  inspectionDate: string; // Date (YYYY-MM-DD)
  sectionName?: string; // One-time Section Name from Settings
  modelId: string; // Model
  partId: string; // Part
  stage?: StageType; // Before or After
  disposition: DispositionType; // Rejected or Rework
  affectedQty: number; // Quantity
  dispositionReason: string; // Manual Reason
  responsibleSection: string; // Data-Validated Responsible Section
}

export interface ValidationIssue {
  field:
    | 'defectCode'
    | 'inspectionDate'
    | 'modelId'
    | 'partId'
    | 'stage'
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
  stage: StageType | 'ALL';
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

export interface SecuritySettings {
  pinEnabled: boolean;
  editDeletePin: string;
  validationLockEnabled: boolean;
  validationPassword: string;
  sectionLockEnabled: boolean;
  sectionPassword: string;
  settingsLockEnabled: boolean;
  settingsPassword: string;
}
