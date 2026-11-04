export type SymbolCategory =
  | 'all'
  | 'contact'
  | 'education'
  | 'identity'
  | 'dividers'
  | 'medical'
  | 'security'
  | 'shapes'
  | 'office'
  | 'transport'
  | 'custom';

export interface IdSymbol {
  id: string;
  name: string;
  category: SymbolCategory;
  tags: string[];
  svgPath: string;
  viewBoxWidth?: number; // default 24
  viewBoxHeight?: number; // default 24
  defaultWidthMm?: number; // default 10
  defaultHeightMm?: number; // default 10
}
