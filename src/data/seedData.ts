import {
  DefectNote,
  PartSpec,
  ProductModel,
  ResponsibleSectionSpec,
} from '../types/qc';

export const INITIAL_SECTIONS: ResponsibleSectionSpec[] = [
  {
    id: 'sec-cnc',
    name: 'CNC',
    active: true,
    updatedAt: '2026-11-29T08:00:00Z',
  },
  {
    id: 'sec-powder-coating',
    name: 'Powder Coating',
    active: true,
    updatedAt: '2026-11-29T08:00:00Z',
  },
  {
    id: 'sec-drill-tap',
    name: 'Drill Tap',
    active: true,
    updatedAt: '2026-11-29T08:00:00Z',
  },
  {
    id: 'sec-molding',
    name: 'Molding',
    active: true,
    updatedAt: '2026-11-29T08:00:00Z',
  },
];

export const INITIAL_MODELS: ProductModel[] = [
  {
    id: 'mdl-passion-dc',
    name: 'Passion Dc',
    status: 'Active',
    updatedAt: '2026-11-29T08:00:00Z',
  },
  {
    id: 'mdl-passion-56',
    name: 'Passion 56',
    status: 'Active',
    updatedAt: '2026-11-29T08:00:00Z',
  },
  {
    id: 'mdl-passion-36',
    name: 'Passion 36',
    status: 'Active',
    updatedAt: '2026-11-29T08:00:00Z',
  },
  {
    id: 'mdl-desire',
    name: 'Desire',
    status: 'Active',
    updatedAt: '2026-11-29T08:00:00Z',
  },
  {
    id: 'mdl-regency',
    name: 'Regency',
    status: 'Active',
    updatedAt: '2026-11-29T08:00:00Z',
  },
  {
    id: 'mdl-rl-040',
    name: 'Rl-040',
    status: 'Active',
    updatedAt: '2026-11-29T08:00:00Z',
  },
];

const ALL_DEFAULT_MODEL_IDS = INITIAL_MODELS.map((m) => m.id);

export const INITIAL_PARTS: PartSpec[] = [
  {
    id: 'prt-nakka',
    name: 'Nakka',
    compatibleModelIds: [...ALL_DEFAULT_MODEL_IDS],
    allowedDispositions: ['Rejected', 'Rework'],
    active: true,
    updatedAt: '2026-11-29T08:00:00Z',
  },
  {
    id: 'prt-axel',
    name: 'Axel',
    compatibleModelIds: [...ALL_DEFAULT_MODEL_IDS],
    allowedDispositions: ['Rejected', 'Rework'],
    active: true,
    updatedAt: '2026-11-29T08:00:00Z',
  },
  {
    id: 'prt-body',
    name: 'Body',
    compatibleModelIds: [...ALL_DEFAULT_MODEL_IDS],
    allowedDispositions: ['Rejected', 'Rework'],
    active: true,
    updatedAt: '2026-11-29T08:00:00Z',
  },
  {
    id: 'prt-plate',
    name: 'Plate',
    compatibleModelIds: [...ALL_DEFAULT_MODEL_IDS],
    allowedDispositions: ['Rejected', 'Rework'],
    active: true,
    updatedAt: '2026-11-29T08:00:00Z',
  },
  {
    id: 'prt-rotor',
    name: 'Rotor',
    compatibleModelIds: [...ALL_DEFAULT_MODEL_IDS],
    allowedDispositions: ['Rejected', 'Rework'],
    active: true,
    updatedAt: '2026-11-29T08:00:00Z',
  },
];

export const INITIAL_DEFECT_NOTES: DefectNote[] = [];
