// Quick steps offered per stage. Each one must be a move the backend allows (see stageRules.test.ts).
export const NEXT_STEPS: Record<string, { label: string; to: string }[]> = {
  meeting: [{ label: 'Mandate signed', to: 'mandate' }, { label: 'Not interested', to: 'custrej' }],
  mandate: [{ label: 'Mandate signed', to: 'docs' }, { label: 'Not interested', to: 'custrej' }],
  docs: [{ label: 'Docs complete', to: 'login' }, { label: 'Park', to: 'hold' }],
  login: [{ label: 'Awaiting feedback', to: 'feedback' }, { label: 'Rejected', to: 'rejected' }],
  feedback: [{ label: 'Queries raised', to: 'queries' }, { label: 'Rejected', to: 'rejected' }],
  queries: [{ label: 'Queries answered', to: 'feedback' }, { label: 'PD call set', to: 'pd' }, { label: 'Rejected', to: 'rejected' }],
  pd: [{ label: 'PD done', to: 'sanction' }, { label: 'Send for legal vetting', to: 'legal' }, { label: 'Rejected', to: 'rejected' }],
  legal: [{ label: 'Vetting done', to: 'sanction' }, { label: 'Park', to: 'hold' }, { label: 'Rejected', to: 'rejected' }],
  sanction: [{ label: 'Term sheet in', to: 'ts' }, { label: 'Rejected', to: 'rejected' }, { label: 'Park', to: 'hold' }],
  ts: [{ label: 'TS accepted', to: 'disbpend' }, { label: 'Customer dropped', to: 'custrej' }],
  disbpend: [{ label: 'Money received', to: 'disbursed' }, { label: 'Park', to: 'hold' }],
};
