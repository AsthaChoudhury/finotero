import type { EntityType } from '../types/company';
import type { FigureKey } from './financials';

/** The industry a type belongs to. It decides which general figures apply. */
export type Family = 'epc' | 'realty' | 'mfg' | 'fmcg' | 'dealer' | 'jewel' | 'trading' | 'services' | 'nbfc' | 'other';

/** A figure to ask for: its key, what to call it, and why it matters. */
export type Ask = readonly [FigureKey, string, string];

export interface BusinessType {
  id: string; family: Family; name: string;
  /** Rows shown for this type on top of the core ones. */
  rows: readonly string[];
  asks: readonly Ask[];
  ownPlant?: boolean; assetLight?: boolean; exporter?: boolean; early?: boolean;
  /** The family's own rows don't suit this type. */
  skipFamilyRows?: boolean;
}

export const FAMILIES: readonly (readonly [Family, string])[] = [
  ['epc', 'Contracting and construction'], ['realty', 'Real estate'], ['mfg', 'Manufacturing'],
  ['fmcg', 'Food, FMCG and consumer brands'], ['dealer', 'Dealers'], ['jewel', 'Jewellery'],
  ['trading', 'Trading and retail'], ['services', 'Services'], ['nbfc', 'Financial companies'],
];

/** Shown until someone chooses. */
export const UNCLASSIFIED: BusinessType = { id: '', family: 'other', name: 'Not chosen yet', rows: [], asks: [] };

/** Keep the ids in step with BusinessTypes.java. */
export const BUSINESS_TYPES: readonly BusinessType[] = [
  {
    id: 'epc_civil', family: 'epc', name: 'Civil EPC / infrastructure contractor',
    rows: ['orderBook', 'orderCover', 'unbilled', 'retention', 'bgOut'],
    asks: [
      ['orderBook', 'Order book (contract-wise, unexecuted value)', 'sizes both bank-guarantee and fund limits'],
      ['bgOut', 'Bank guarantees outstanding and the BG limit', 'non-fund exposure is a separate line'],
      ['retention', 'Retention money', 'sits inside receivables and comes in late'],
      ['unbilled', 'Unbilled revenue / WIP', 'work done but not yet billed'],
    ],
  },
  {
    id: 'epc_power', family: 'epc', name: 'Power T&D / electrical EPC',
    rows: ['orderBook', 'orderCover', 'unbilled', 'retention', 'bgOut'],
    asks: [
      ['orderBook', 'Order book with utility / PSU clients', 'revenue visibility and bank-guarantee need'],
      ['bgOut', 'Bank guarantees outstanding and the BG limit', 'utility tenders need performance guarantees'],
      ['retention', 'Retention and LD deductions', 'common in utility contracts'],
    ],
  },
  {
    id: 'epc_solar', family: 'epc', name: 'Solar / renewable EPC', rows: ['orderBook', 'orderCover', 'unbilled', 'bgOut'],
    asks: [
      ['orderBook', 'Order book (MW and value)', 'revenue visibility'],
      ['contingent', 'Contingent liabilities and guarantees given', 'large EPC players carry big guarantee books'],
    ],
  },
  {
    id: 'epc_specialist', family: 'epc', name: 'Specialist contractor (waterproofing, precast, fit-out)',
    rows: ['orderBook', 'orderCover', 'unbilled', 'retention'],
    asks: [
      ['orderBook', 'Order book / running projects', 'revenue visibility'],
      ['unbilled', 'Unbilled work', 'often large for specialists'],
    ],
  },
  {
    id: 'contractor_firm', family: 'epc', name: 'Contractor run as a partnership / small firm',
    rows: ['orderBook', 'orderCover', 'unsecuredPromoter'],
    asks: [
      ['orderBook', 'Running work orders', 'revenue visibility'],
      ['unsecuredPromoter', 'Unsecured loans from partners and relatives', 'lenders may count them as quasi-equity if subordinated'],
    ],
  },
  {
    id: 'homebuild_startup', family: 'epc', name: 'Home-construction start-up', rows: ['orderBook', 'burnMonthly'], skipFamilyRows: true, early: true,
    asks: [['orderBook', 'Signed customer contracts', 'revenue visibility']],
  },
  {
    id: 'realty', family: 'realty', name: 'Real-estate developer / redevelopment',
    rows: ['projectCost', 'salesBooked', 'collections', 'unsoldStock', 'costIncurred'],
    asks: [
      ['projectCost', 'Project cost and means of finance', 'what the loan funds'],
      ['salesBooked', 'Sales booked', 'market demand'],
      ['collections', 'Collections to date', 'cash already in'],
      ['unsoldStock', 'Unsold inventory', 'the security for a construction loan'],
      ['costIncurred', 'Cost incurred to date (CA certificate)', 'progress of the project'],
    ],
  },
  { id: 'mfg_metal', family: 'mfg', name: 'Metals / engineering manufacturer', ownPlant: true, rows: ['capacityUtil'], asks: [] },
  {
    id: 'mfg_electronics', family: 'mfg', name: 'Electronics / defence / hi-tech manufacturer', ownPlant: true, rows: ['orderBook', 'orderCover'],
    asks: [['orderBook', 'Order book (defence / government orders)', 'long execution cycles']],
  },
  {
    id: 'mfg_small', family: 'mfg', name: 'Small manufacturer / machine builder', ownPlant: true, rows: ['unsecuredPromoter'],
    asks: [['unsecuredPromoter', 'Director loans', 'often the main funding of a small unit']],
  },
  { id: 'mfg_textile', family: 'mfg', name: 'Textile / garment exporter', ownPlant: true, exporter: true, rows: [], asks: [] },
  {
    id: 'mfg_solar', family: 'mfg', name: 'Solar module / renewable equipment maker', ownPlant: true, rows: ['capacityUtil'],
    asks: [['projectCost', 'Capex plan and means of finance', 'what a term loan would fund']],
  },
  { id: 'mfg_consumer', family: 'mfg', name: 'Consumer products maker (hygiene, personal care)', ownPlant: true, rows: [], asks: [] },
  {
    id: 'mfg_contract', family: 'mfg', name: 'Manufacturer without its own plant (job work)', assetLight: true, rows: [],
    asks: [['jobWork', 'Job-work / conversion charges', 'an asset-light maker pays others for the plant it does not own']],
  },
  { id: 'mfg_food', family: 'fmcg', name: 'Food / FMCG manufacturer', ownPlant: true, rows: ['capacityUtil'], asks: [] },
  { id: 'd2c_brand', family: 'fmcg', name: 'Consumer brand / D2C (VC-funded)', early: true, skipFamilyRows: true, rows: ['burnMonthly'], asks: [] },
  {
    id: 'auto_dealer', family: 'dealer', name: 'Automobile dealership (showroom + service)', rows: ['serviceRevenue', 'unitsSold', 'stores', 'rent'],
    asks: [
      ['unitsSold', 'Vehicles sold', 'the volume behind the turnover'],
      ['serviceRevenue', 'Service and spares revenue', 'the steadier, higher-margin part'],
      ['stores', 'Showrooms and workshops', 'scale'],
    ],
  },
  { id: 'jeweller', family: 'jewel', name: 'Jewellery retailer', rows: ['stores'], asks: [['stores', 'Showrooms', 'scale']] },
  {
    id: 'retail', family: 'trading', name: 'Retail showroom / stores', rows: ['stores', 'rent', 'rentShare'],
    asks: [['stores', 'Number of stores', 'scale'], ['rent', 'Rent', 'the main fixed cost of a store']],
  },
  { id: 'trader', family: 'trading', name: 'Trader / distributor', assetLight: true, rows: ['gcaDays', 'roce'], asks: [] },
  { id: 'trader_new', family: 'trading', name: 'New / small trading company', assetLight: true, early: true, rows: [], asks: [] },
  { id: 'health_trade', family: 'trading', name: 'Healthcare / pharma trading', assetLight: true, rows: [], asks: [] },
  {
    id: 'it_services', family: 'services', name: 'IT / software / automation services', assetLight: true, rows: ['empShare', 'exportShare'],
    asks: [['employees', 'Headcount', 'revenue per employee']],
  },
  {
    id: 'manpower', family: 'services', name: 'Manpower / outsourcing services', assetLight: true, rows: ['empShare'],
    asks: [['employees', 'Deployed headcount', 'payroll is the main cost']],
  },
  {
    id: 'logistics_light', family: 'services', name: 'Logistics / freight platform (asset-light)', assetLight: true, rows: ['unbilled'],
    asks: [['unbilled', 'Unbilled receivables', 'can be large in freight']],
  },
  { id: 'logistics_fleet', family: 'services', name: 'Transport / fleet operator (owns vehicles)', ownPlant: true, rows: [], asks: [] },
  {
    id: 'nbfc', family: 'nbfc', name: 'NBFC / lender', rows: ['loanBook', 'gnpa', 'nnpa', 'crar'],
    asks: [
      ['loanBook', 'Loan book / AUM', 'size of the business'],
      ['gnpa', 'Gross NPA', 'asset quality'],
      ['crar', 'Capital adequacy (CRAR)', 'regulatory capital'],
    ],
  },
  {
    id: 'fin_guarantee', family: 'nbfc', name: 'Financial-guarantee company', rows: ['guaranteeBook', 'guaranteeLev', 'liquidCover'],
    asks: [['guaranteeBook', 'Guarantees outstanding', 'the real exposure against net worth']],
  },
  {
    id: 'broker', family: 'nbfc', name: 'Stock broker / securities firm', rows: ['clientFunds', 'liquidCover'],
    asks: [['clientFunds', 'Client funds held', 'kept apart from own funds']],
  },
  { id: 'holding', family: 'nbfc', name: 'Holding / investment company', rows: ['liquidCover'], asks: [] },
];

const FAMILY_ROWS: Record<Family, readonly string[]> = {
  epc: ['orderBook', 'orderCover', 'unbilled', 'retention', 'bgOut'], realty: ['projectCost', 'salesBooked', 'collections'],
  mfg: ['fixedAssets', 'fixedTurn', 'capex'], fmcg: ['fixedAssets', 'fixedTurn'], dealer: ['invTurns', 'invFunding'],
  jewel: ['invTurns', 'invFunding'], trading: ['invTurns'], services: [], nbfc: ['lev', 'roa', 'roe'], other: [],
};

export const businessType = (id: string | null | undefined): BusinessType => BUSINESS_TYPES.find((t) => t.id === id) ?? UNCLASSIFIED;

/** Rows that matter for the type itself; they show even when nothing is on file. */
export const typeRows = (t: BusinessType): string[] => [...new Set([...(t.skipFamilyRows ? [] : FAMILY_ROWS[t.family]), ...t.rows])];

/** Rows that come from a trait of the type; they show only when there is a figure. */
export const traitRows = (t: BusinessType): string[] => [
  ...(t.ownPlant ? ['grossBlock', 'fixedAssets', 'fixedTurn', 'capex'] : []),
  ...(t.assetLight ? ['jobWork', 'rent'] : []),
  ...(t.exporter ? ['exportShare'] : []),
];

/** Everything worth asking this customer for, each figure once. */
export const typeAsks = (t: BusinessType, entity: EntityType, lossMaking: boolean): Ask[] => {
  const asks: Ask[] = [...t.asks];
  if (t.ownPlant) {
    asks.push(['grossBlock', 'Gross block and plant capacity', 'sizes term loans and shows the plant the business stands on'],
      ['capacityUtil', 'Capacity utilisation', 'shows room to grow before new capex']);
  }
  if (t.exporter) asks.push(['exportRevenue', 'Export turnover', 'export (packing) credit is sized on it']);
  if (entity === 'PARTNERSHIP_FIRM_LLP') {
    asks.push(['unsecuredPromoter', "Partners' loans, capital and drawings", 'in a firm, net worth is capital the partners can withdraw']);
  }
  if (t.early) asks.push(['burnMonthly', 'Monthly MIS (revenue, burn, cash)', 'annual accounts are too old to show the trend of a young company']);
  if (lossMaking) asks.push(['burnMonthly', 'Monthly cash burn', 'runway is worked out from it']);
  return asks.filter(([key], i) => asks.findIndex(([k]) => k === key) === i);
};
