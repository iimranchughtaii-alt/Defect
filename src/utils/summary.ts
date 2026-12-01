import * as XLSX from 'xlsx';
import {
  DefectNote,
  DispositionType,
  PartSpec,
  ProductModel,
  SummaryFilter,
} from '../types/qc';

export interface ParetoItem {
  key: string;
  label: string;
  noteCount: number;
  unitCount: number;
  rejectedUnits: number;
  reworkUnits: number;
  sharePercent: number;
}

export interface GroupedModelSummary {
  modelId: string;
  modelName: string;
  noteCount: number;
  unitCount: number;
  rejectedUnits: number;
  reworkUnits: number;
  parts: {
    partId: string;
    partName: string;
    noteCount: number;
    unitCount: number;
    rejectedUnits: number;
    reworkUnits: number;
    notes: DefectNote[];
  }[];
}

export interface ComputedQCSummary {
  filteredNotes: DefectNote[];
  totalNotes: number;
  totalAffectedUnits: number;
  totalRejectedUnits: number;
  totalReworkUnits: number;
  byDisposition: Record<DispositionType, number>;
  modelPareto: ParetoItem[];
  partPareto: ParetoItem[];
  sectionPareto: ParetoItem[];
  groupedByModel: GroupedModelSummary[];
  executiveText: string;
}

export function getDateThreshold(
  preset: SummaryFilter['datePreset'],
  referenceDate = '2026-11-29'
): string {
  const ref = new Date(`${referenceDate}T00:00:00Z`);
  if (preset === 'today') return referenceDate;
  if (preset === '7d') {
    ref.setUTCDate(ref.getUTCDate() - 6);
    return ref.toISOString().slice(0, 10);
  }
  if (preset === '30d') {
    ref.setUTCDate(ref.getUTCDate() - 29);
    return ref.toISOString().slice(0, 10);
  }
  return '1970-01-01';
}

export function filterDefectNotes(notes: DefectNote[], filter: SummaryFilter): DefectNote[] {
  const todayStr = new Date().toISOString().slice(0, 10);
  const presetMin =
    filter.datePreset === 'custom'
      ? filter.startDate || '1970-01-01'
      : filter.datePreset === 'all'
        ? '1970-01-01'
        : getDateThreshold(filter.datePreset, todayStr);
  const presetMax =
    filter.datePreset === 'custom' && filter.endDate ? filter.endDate : '9999-12-31';

  return notes.filter((n) => {
    if (n.inspectionDate < presetMin || n.inspectionDate > presetMax) return false;
    if (filter.modelId !== 'ALL' && n.modelId !== filter.modelId) return false;
    if (filter.partId !== 'ALL' && n.partId !== filter.partId) return false;
    if (filter.stage !== 'ALL' && (n.stage ?? 'Before') !== filter.stage) return false;
    if (filter.disposition !== 'ALL' && n.disposition !== filter.disposition) return false;
    if (
      filter.responsibleSection !== 'ALL' &&
      n.responsibleSection !== filter.responsibleSection
    )
      return false;
    return true;
  });
}

function buildPareto(
  entries: {
    key: string;
    label: string;
    unitCount: number;
    disposition: DispositionType;
  }[],
  totalUnits: number
): ParetoItem[] {
  const map = new Map<
    string,
    {
      label: string;
      noteCount: number;
      unitCount: number;
      rejectedUnits: number;
      reworkUnits: number;
    }
  >();

  for (const e of entries) {
    const existing = map.get(e.key);
    const rej = e.disposition === 'Rejected' ? e.unitCount : 0;
    const rew = e.disposition === 'Rework' ? e.unitCount : 0;
    if (existing) {
      existing.noteCount += 1;
      existing.unitCount += e.unitCount;
      existing.rejectedUnits += rej;
      existing.reworkUnits += rew;
    } else {
      map.set(e.key, {
        label: e.label,
        noteCount: 1,
        unitCount: e.unitCount,
        rejectedUnits: rej,
        reworkUnits: rew,
      });
    }
  }

  return Array.from(map.entries())
    .map(([key, v]) => ({
      key,
      ...v,
      sharePercent: totalUnits > 0 ? Math.round((v.unitCount / totalUnits) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.unitCount - a.unitCount || b.noteCount - a.noteCount);
}

export function generateQCSummary(
  allNotes: DefectNote[],
  filter: SummaryFilter,
  models: ProductModel[],
  parts: PartSpec[],
  defaultSectionName = ''
): ComputedQCSummary {
  const filteredNotes = filterDefectNotes(allNotes, filter).sort(
    (a, b) =>
      b.inspectionDate.localeCompare(a.inspectionDate) ||
      b.createdAt.localeCompare(a.createdAt)
  );

  const modelMap = new Map(models.map((m) => [m.id, m]));
  const partMap = new Map(parts.map((p) => [p.id, p]));

  const totalNotes = filteredNotes.length;
  let totalAffectedUnits = 0;
  let totalRejectedUnits = 0;
  let totalReworkUnits = 0;

  const byDisposition: Record<DispositionType, number> = {
    Rejected: 0,
    Rework: 0,
  };

  for (const n of filteredNotes) {
    totalAffectedUnits += n.affectedQty;
    if (n.disposition === 'Rejected') {
      totalRejectedUnits += n.affectedQty;
    } else {
      totalReworkUnits += n.affectedQty;
    }
    byDisposition[n.disposition] += 1;
  }

  const modelPareto = buildPareto(
    filteredNotes.map((n) => {
      const m = modelMap.get(n.modelId);
      return {
        key: n.modelId,
        label: m ? m.name : 'Unknown Model',
        unitCount: n.affectedQty,
        disposition: n.disposition,
      };
    }),
    totalAffectedUnits
  );

  const partPareto = buildPareto(
    filteredNotes.map((n) => {
      const p = partMap.get(n.partId);
      return {
        key: n.partId,
        label: p ? p.name : 'Unknown Part',
        unitCount: n.affectedQty,
        disposition: n.disposition,
      };
    }),
    totalAffectedUnits
  );

  const sectionPareto = buildPareto(
    filteredNotes.map((n) => ({
      key: n.responsibleSection,
      label: n.responsibleSection,
      unitCount: n.affectedQty,
      disposition: n.disposition,
    })),
    totalAffectedUnits
  );

  // Group Model -> Part -> Notes
  const groupMap = new Map<string, GroupedModelSummary>();
  for (const n of filteredNotes) {
    const m = modelMap.get(n.modelId);
    const p = partMap.get(n.partId);
    const rej = n.disposition === 'Rejected' ? n.affectedQty : 0;
    const rew = n.disposition === 'Rework' ? n.affectedQty : 0;

    let g = groupMap.get(n.modelId);
    if (!g) {
      g = {
        modelId: n.modelId,
        modelName: m ? m.name : 'Unknown Model',
        noteCount: 0,
        unitCount: 0,
        rejectedUnits: 0,
        reworkUnits: 0,
        parts: [],
      };
      groupMap.set(n.modelId, g);
    }
    g.noteCount += 1;
    g.unitCount += n.affectedQty;
    g.rejectedUnits += rej;
    g.reworkUnits += rew;

    let pGroup = g.parts.find((x) => x.partId === n.partId);
    if (!pGroup) {
      pGroup = {
        partId: n.partId,
        partName: p ? p.name : 'Unknown Part',
        noteCount: 0,
        unitCount: 0,
        rejectedUnits: 0,
        reworkUnits: 0,
        notes: [],
      };
      g.parts.push(pGroup);
    }
    pGroup.noteCount += 1;
    pGroup.unitCount += n.affectedQty;
    pGroup.rejectedUnits += rej;
    pGroup.reworkUnits += rew;
    pGroup.notes.push(n);
  }

  const groupedByModel = Array.from(groupMap.values()).sort(
    (a, b) => b.unitCount - a.unitCount
  );

  for (const g of groupedByModel) {
    g.parts.sort((a, b) => b.unitCount - a.unitCount);
  }

  // Plain-text summary
  const lines: string[] = [];
  lines.push(`ROYAL FAN INDUSTRY — QC SUMMARY REPORT (${new Date().toISOString().slice(0, 10)})`);
  lines.push(
    `Entries: ${totalNotes} | Total Qty: ${totalAffectedUnits} | Rejected: ${totalRejectedUnits} | Rework: ${totalReworkUnits}`
  );
  lines.push('------------------------------------------------------------');

  if (groupedByModel.length === 0) {
    lines.push('No records matched the selected filter.');
  } else {
    lines.push('BY RESPONSIBLE SECTION:');
    for (const s of sectionPareto) {
      lines.push(`  • ${s.label}: Rejected ${s.rejectedUnits} / Rework ${s.reworkUnits}`);
    }
    lines.push('\nBY MODEL & PART:');
    for (const g of groupedByModel) {
      lines.push(
        `\n${g.modelName} — Rejected ${g.rejectedUnits} | Rework ${g.reworkUnits}`
      );
      for (const p of g.parts) {
        lines.push(
          `  • ${p.partName}: Rejected ${p.rejectedUnits} / Rework ${p.reworkUnits}`
        );
        for (const n of p.notes) {
          const secLabel = n.sectionName || defaultSectionName;
          const codeLabel = n.defectCode ? `#${n.defectCode} | ` : '';
          lines.push(
            `     - ${codeLabel}${n.inspectionDate}${secLabel ? ` | ${secLabel}` : ''} | ${n.stage ?? 'Before'} | ${n.disposition} Qty ${n.affectedQty} | Section: ${n.responsibleSection} | Reason: ${n.dispositionReason}`
          );
        }
      }
    }
  }

  return {
    filteredNotes,
    totalNotes,
    totalAffectedUnits,
    totalRejectedUnits,
    totalReworkUnits,
    byDisposition,
    modelPareto,
    partPareto,
    sectionPareto,
    groupedByModel,
    executiveText: lines.join('\n'),
  };
}

export function exportNotesToCsv(
  notes: DefectNote[],
  models: ProductModel[],
  parts: PartSpec[],
  defaultSectionName = ''
): string {
  const modelMap = new Map(models.map((m) => [m.id, m]));
  const partMap = new Map(parts.map((p) => [p.id, p]));
  const escape = (val: unknown) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };

  const headers = [
    'Defect Note',
    'Date',
    'Section Name',
    'Model',
    'Part',
    'Location',
    'Rejected / Rework',
    'Quantity',
    'Reason',
    'Responsible Section',
  ];

  const rows = notes.map((n) => {
    const m = modelMap.get(n.modelId);
    const p = partMap.get(n.partId);
    return [
      n.defectCode ?? '',
      n.inspectionDate,
      n.sectionName || defaultSectionName,
      m?.name ?? n.modelId,
      p?.name ?? n.partId,
      n.stage ?? 'Before',
      n.disposition,
      n.affectedQty,
      n.dispositionReason,
      n.responsibleSection,
    ]
      .map(escape)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

function autoFitColumns(rows: unknown[][]): { wch: number }[] {
  if (rows.length === 0) return [];
  const colCount = rows.reduce((max, r) => Math.max(max, r.length), 0);
  const widths: { wch: number }[] = [];
  for (let c = 0; c < colCount; c++) {
    let maxLen = 14;
    for (const r of rows) {
      const val = r[c] != null ? String(r[c]) : '';
      maxLen = Math.max(maxLen, Math.min(val.length + 3, 50));
    }
    widths.push({ wch: maxLen });
  }
  return widths;
}

export interface ExportFileResult {
  ok: boolean;
  message: string;
}

function uint8ToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    parts.push(String.fromCharCode(...slice));
  }
  return btoa(parts.join(''));
}

interface CapacitorFilesystemPlugin {
  writeFile(options: {
    path: string;
    data: string;
    directory: string;
    recursive?: boolean;
  }): Promise<{ uri: string }>;
  getUri(options: { path: string; directory: string }): Promise<{ uri: string }>;
}

interface CapacitorSharePlugin {
  share(options: {
    title?: string;
    text?: string;
    url?: string;
    dialogTitle?: string;
  }): Promise<unknown>;
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean;
  Plugins?: {
    Filesystem?: CapacitorFilesystemPlugin;
    Share?: CapacitorSharePlugin;
  };
}

async function saveOrShareFile(
  bytes: Uint8Array,
  fileName: string,
  mimeType: string
): Promise<ExportFileResult> {
  const cap = (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor;
  const isNative = Boolean(cap?.isNativePlatform?.());
  const fsPlugin = cap?.Plugins?.Filesystem;
  const sharePlugin = cap?.Plugins?.Share;

  if (isNative && fsPlugin) {
    const base64Data = uint8ToBase64(bytes);
    let savedToDocuments = false;

    try {
      await fsPlugin.writeFile({
        path: `RoyalFanQC/${fileName}`,
        data: base64Data,
        directory: 'DOCUMENTS',
        recursive: true,
      });
      savedToDocuments = true;
    } catch {
      // Documents write can be restricted on some Android 14 devices; fallback to Cache + Share
    }

    try {
      await fsPlugin.writeFile({
        path: fileName,
        data: base64Data,
        directory: 'CACHE',
        recursive: true,
      });
      const uriRes = await fsPlugin.getUri({
        path: fileName,
        directory: 'CACHE',
      });
      if (sharePlugin && uriRes?.uri) {
        await sharePlugin.share({
          title: fileName,
          text: 'Royal Fan Industry — QC Report',
          url: uriRes.uri,
          dialogTitle: 'Save or Open Excel Report',
        });
        return {
          ok: true,
          message: savedToDocuments
            ? `${fileName} saved to Documents/RoyalFanQC & ready to share.`
            : `${fileName} ready — choose Files, Excel, or WhatsApp to save.`,
        };
      }
      if (savedToDocuments) {
        return {
          ok: true,
          message: `${fileName} saved to Documents/RoyalFanQC.`,
        };
      }
    } catch (err) {
      if (savedToDocuments) {
        return {
          ok: true,
          message: `${fileName} saved to Documents/RoyalFanQC.`,
        };
      }
      return {
        ok: false,
        message:
          err instanceof Error
            ? `Export failed: ${err.message}`
            : 'Unable to save file on device.',
      };
    }
  }

  const copiedBytes = new Uint8Array(bytes.length);
  copiedBytes.set(bytes);
  const blob = new Blob([copiedBytes.buffer], { type: mimeType });

  // Web Share API fallback on mobile webviews / iOS Safari when available
  if (
    isNative &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof File === 'function'
  ) {
    try {
      const file = new File([blob], fileName, { type: mimeType });
      const canShare =
        typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] });
      if (canShare) {
        await navigator.share({
          title: fileName,
          files: [file],
        });
        return { ok: true, message: `${fileName} shared.` };
      }
    } catch {
      // Continue to anchor download fallback
    }
  }

  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 2500);
    return { ok: true, message: `${fileName} exported successfully.` };
  } catch {
    return { ok: false, message: 'Unable to export file on this device.' };
  }
}

export async function exportCsvFile(
  notes: DefectNote[],
  models: ProductModel[],
  parts: PartSpec[],
  filenamePrefix = 'qc-summary',
  defaultSectionName = ''
): Promise<ExportFileResult> {
  const csv = exportNotesToCsv(notes, models, parts, defaultSectionName);
  const encoder = new TextEncoder();
  const bytes = encoder.encode(`\uFEFF${csv}`);
  const dateTag = new Date().toISOString().slice(0, 10);
  return saveOrShareFile(bytes, `${filenamePrefix}-${dateTag}.csv`, 'text/csv;charset=utf-8;');
}

export async function exportSummaryToExcel(
  summary: ComputedQCSummary,
  models: ProductModel[],
  parts: PartSpec[],
  filenamePrefix = 'qc-summary',
  defaultSectionName = ''
): Promise<ExportFileResult> {
  const modelMap = new Map(models.map((m) => [m.id, m]));
  const partMap = new Map(parts.map((p) => [p.id, p]));

  const wb = XLSX.utils.book_new();

  // Sheet 1: QC Records (Defect Note, Date, Section Name right after Date, Model, Part, Location [Before/After], Rejected/Rework, Qty, Reason, Responsible Section)
  const detailHeader = [
    'Defect Note',
    'Date',
    'Section Name',
    'Model',
    'Part',
    'Location',
    'Rejected / Rework',
    'Quantity',
    'Reason',
    'Responsible Section',
  ];
  const detailRows: unknown[][] = [
    detailHeader,
    ...summary.filteredNotes.map((n) => {
      const m = modelMap.get(n.modelId);
      const p = partMap.get(n.partId);
      return [
        n.defectCode ?? '',
        n.inspectionDate,
        n.sectionName || defaultSectionName,
        m?.name ?? n.modelId,
        p?.name ?? n.partId,
        n.stage ?? 'Before',
        n.disposition,
        n.affectedQty,
        n.dispositionReason,
        n.responsibleSection,
      ];
    }),
  ];
  const wsDetails = XLSX.utils.aoa_to_sheet(detailRows);
  wsDetails['!cols'] = autoFitColumns(detailRows);
  XLSX.utils.book_append_sheet(wb, wsDetails, 'QC Records');

  // Sheet 2: Summary Overview
  const overviewRows: unknown[][] = [
    ['Royal Fan Industry — QC Summary Report'],
    ['Generated Date', new Date().toISOString().slice(0, 10)],
    [],
    ['Metric', 'Value'],
    ['Total Entries', summary.totalNotes],
    ['Rejected Quantity', summary.totalRejectedUnits],
    ['Rework Quantity', summary.totalReworkUnits],
    ['Total Quantity', summary.totalAffectedUnits],
    [],
    ['Responsible Section Name', 'Rejected Qty', 'Rework Qty', 'Total Qty', 'Entries'],
    ...summary.sectionPareto.map((s) => [
      s.label,
      s.rejectedUnits,
      s.reworkUnits,
      s.unitCount,
      s.noteCount,
    ]),
    [],
    ['Model', 'Rejected Qty', 'Rework Qty', 'Total Qty', 'Entries'],
    ...summary.modelPareto.map((m) => [
      m.label,
      m.rejectedUnits,
      m.reworkUnits,
      m.unitCount,
      m.noteCount,
    ]),
  ];
  const wsOverview = XLSX.utils.aoa_to_sheet(overviewRows);
  wsOverview['!cols'] = autoFitColumns(overviewRows);
  XLSX.utils.book_append_sheet(wb, wsOverview, 'Summary Overview');

  // Sheet 3: Model & Part Summary
  const mpRows: unknown[][] = [
    ['Model', 'Part', 'Rejected Qty', 'Rework Qty', 'Total Qty', 'Entries'],
  ];
  for (const g of summary.groupedByModel) {
    for (const p of g.parts) {
      mpRows.push([
        g.modelName,
        p.partName,
        p.rejectedUnits,
        p.reworkUnits,
        p.unitCount,
        p.noteCount,
      ]);
    }
  }
  const wsModelPart = XLSX.utils.aoa_to_sheet(mpRows);
  wsModelPart['!cols'] = autoFitColumns(mpRows);
  XLSX.utils.book_append_sheet(wb, wsModelPart, 'Model & Part Summary');

  const dateTag = new Date().toISOString().slice(0, 10);
  const fileName = `${filenamePrefix}-${dateTag}.xlsx`;
  const rawBuffer = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer | Uint8Array;
  const bytes = rawBuffer instanceof Uint8Array ? rawBuffer : new Uint8Array(rawBuffer);

  return saveOrShareFile(
    bytes,
    fileName,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
}
