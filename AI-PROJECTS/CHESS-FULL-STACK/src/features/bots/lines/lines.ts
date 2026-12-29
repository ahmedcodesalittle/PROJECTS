export type Moment =
  | 'greeting'
  | 'opening'
  | 'winsMaterial'
  | 'losesMaterial'
  | 'givesCheck'
  | 'receivesCheck'
  | 'strongMove'
  | 'mistake'
  | 'lowTime'
  | 'offersDraw'
  | 'acceptsDraw'
  | 'refusesDraw'
  | 'wins'
  | 'loses'
  | 'draws';

export type Lines = Record<Moment, string[]>;
