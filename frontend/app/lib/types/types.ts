export type NumericTimestamped = {
  id: number;
  created_at: string;
  updated_at: string;
};

export type NumericSoftDelete = NumericTimestamped & {
  deleted_at: string | null;
};
