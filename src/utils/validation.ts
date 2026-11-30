import {
  DefectNote,
  DispositionType,
  PartSpec,
  ProductModel,
  ResponsibleSectionSpec,
  ValidationIssue,
  ValidationResult,
} from '../types/qc';

export interface DefectEntryDraft {
  inspectionDate: string;
  modelId: string;
  partId: string;
  disposition: DispositionType;
  affectedQty: number | string;
  dispositionReason: string;
  responsibleSection: string;
}

/**
 * Data Validation strictly for Models, Parts, and Responsible Sections (plus Date, Qty, and Manual Reason).
 */
export function validateDefectEntry(
  draft: DefectEntryDraft,
  models: ProductModel[],
  parts: PartSpec[],
  sections: ResponsibleSectionSpec[]
): ValidationResult {
  const issues: ValidationIssue[] = [];

  const model = models.find((m) => m.id === draft.modelId);
  const part = parts.find((p) => p.id === draft.partId);
  const matchedSection = sections.find(
    (s) => s.name.toLowerCase() === draft.responsibleSection.trim().toLowerCase()
  );

  // 1. Date Check
  if (!draft.inspectionDate.trim()) {
    issues.push({
      field: 'inspectionDate',
      level: 'error',
      ruleName: 'Date Required',
      message: 'Select an inspection date.',
    });
  }

  // 2. Model Data Validation
  if (!model) {
    issues.push({
      field: 'modelId',
      level: 'error',
      ruleName: 'Model Validation',
      message: 'Select a valid Model from the registry.',
    });
  } else if (model.status === 'Discontinued') {
    issues.push({
      field: 'modelId',
      level: 'error',
      ruleName: 'Active Model Policy',
      message: `Model "${model.name}" is Discontinued and blocked.`,
    });
  }

  // 3. Part Data Validation & Model-Part Compatibility
  if (!part) {
    issues.push({
      field: 'partId',
      level: 'error',
      ruleName: 'Part Validation',
      message: 'Select a valid Part from the catalog.',
    });
  } else {
    if (!part.active) {
      issues.push({
        field: 'partId',
        level: 'error',
        ruleName: 'Part Active Status',
        message: `Part "${part.name}" is marked Inactive.`,
      });
    }
    if (model && !part.compatibleModelIds.includes(model.id)) {
      issues.push({
        field: 'partId',
        level: 'error',
        ruleName: 'Model-Part Compatibility',
        message: `Part "${part.name}" is NOT mapped to "${model.name}".`,
      });
    }
    if (
      part.allowedDispositions.length > 0 &&
      !part.allowedDispositions.includes(draft.disposition)
    ) {
      issues.push({
        field: 'disposition',
        level: 'error',
        ruleName: 'Part Disposition Rule',
        message: `Part "${part.name}" does not allow "${draft.disposition}". Permitted: ${part.allowedDispositions.join(', ')}.`,
      });
    }
  }

  // 4. Responsible Section Data Validation
  if (!draft.responsibleSection.trim()) {
    issues.push({
      field: 'responsibleSection',
      level: 'error',
      ruleName: 'Responsible Section Required',
      message: 'Select a Responsible Section from the registry.',
    });
  } else if (!matchedSection) {
    issues.push({
      field: 'responsibleSection',
      level: 'error',
      ruleName: 'Responsible Section Validation',
      message: `"${draft.responsibleSection}" is not registered in the Responsible Sections list.`,
    });
  } else if (!matchedSection.active) {
    issues.push({
      field: 'responsibleSection',
      level: 'error',
      ruleName: 'Section Active Status',
      message: `Responsible Section "${matchedSection.name}" is Inactive.`,
    });
  }

  // 5. Quantity Check
  const qty = Number(draft.affectedQty);
  if (!Number.isInteger(qty) || qty < 1) {
    issues.push({
      field: 'affectedQty',
      level: 'error',
      ruleName: `${draft.disposition} Quantity`,
      message: `${draft.disposition} quantity must be a whole number of at least 1.`,
    });
  }

  // 6. Manual Reason Check
  if (draft.dispositionReason.trim().length < 2) {
    issues.push({
      field: 'dispositionReason',
      level: 'error',
      ruleName: `${draft.disposition} Reason`,
      message: `Enter the manual reason for ${draft.disposition.toLowerCase()}.`,
    });
  }

  return {
    isValid: issues.length === 0,
    issues,
  };
}

export function auditSavedNote(
  note: DefectNote,
  models: ProductModel[],
  parts: PartSpec[],
  sections: ResponsibleSectionSpec[]
): ValidationResult {
  return validateDefectEntry(
    {
      inspectionDate: note.inspectionDate,
      modelId: note.modelId,
      partId: note.partId,
      disposition: note.disposition,
      affectedQty: note.affectedQty,
      dispositionReason: note.dispositionReason,
      responsibleSection: note.responsibleSection,
    },
    models,
    parts,
    sections
  );
}
