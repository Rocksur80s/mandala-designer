

export interface GridPoint {
  rIndex: number; // Index of the concentric circle (0 to n)
  angleIndex: number; // Index of the radial line (0 to divisions)
}

export interface Segment {
  start: GridPoint;
  end: GridPoint;
  id: string;
  repeats: number; // Number of times this segment is mirrored/rotated
}

export interface Point {
  x: number;
  y: number;
}

export interface FreehandPath {
  id: string;
  points: Point[];
  repeats: number;
}

export interface MandalaConfig {
  wallDiameterCm: number;
  tapeWidthMm: number;
  divisions: number; // Number of radial sections (e.g., 8, 12, 16)
  radii: number[]; // Normalized radii (0.0 to 1.0)
  segments: Segment[];
  freehandPaths: FreehandPath[];
  tapeColor: string;
}

export interface ReferenceImageConfig {
  url: string | null;
  opacity: number;
  scale: number;
  x: number;
  y: number;
  rotation: number;
}

export interface ProjectFile {
  version: number;
  timestamp: number;
  config: MandalaConfig;
  referenceImage: ReferenceImageConfig;
  currentSymmetry: number;
}

export enum ViewMode {
  REALISTIC = 'REALISTIC',
  BLUEPRINT = 'BLUEPRINT'
}

export enum DrawingTool {
  LINE = 'LINE',
  FREEHAND = 'FREEHAND',
  MOVE = 'MOVE',
  DELETE = 'DELETE'
}

export const CIRCLE_COLORS = [
  '#ef4444', // Red
  '#f97316', // Orange
  '#f59e0b', // Amber
  '#84cc16', // Lime
  '#10b981', // Emerald
  '#06b6d4', // Cyan
  '#3b82f6', // Blue
  '#8b5cf6', // Violet
  '#d946ef', // Fuchsia
  '#ec4899', // Pink
];