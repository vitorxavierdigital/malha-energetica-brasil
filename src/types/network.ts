export type BrazilRegion =
  | 'Norte'
  | 'Nordeste'
  | 'Centro-Oeste'
  | 'Sudeste'
  | 'Sul';

export type PipelineKind = 'gasoduto' | 'oleoduto';

export type FacilityType =
  | 'refinaria'
  | 'ponto_entrega'
  | 'termeletrica'
  | 'estacao_compressao'
  | 'terminal_exportacao'
  | 'plataforma_offshore';

export type Platform3DArchetype =
  | 'fpso'
  | 'fixa_sem_fpso'
  | 'semissubmersivel'
  | 'subsea_duto_direto';

export interface OffshorePlatformSpec {
  basin: string;
  waterDepthM: string;
  archetype: Platform3DArchetype;
  platforms: string[];
  hasDirectPipelineToShore: boolean;
  offloadingMethod: string;
  subseaDetails: string;
}

export type CorridorId =
  | 'all'
  | 'gasbol'
  | 'sudeste-nts'
  | 'nordeste-tag'
  | 'norte-amazonico'
  | 'oleo-exportacao'
  | 'offshore-bacias';

export interface LatLngPoint {
  lat: number;
  lng: number;
}

export interface PipelineSegment {
  id: string;
  name: string;
  code: string;
  kind: PipelineKind;
  operator: string;
  regions: BrazilRegion[];
  states: string[];
  lengthKm: number;
  diameterInches: string;
  capacityLabel: string;
  status: 'Em Operação' | 'Implantação (SEAP)';
  corridorId: Exclude<CorridorId, 'all'>;
  description: string;
  path: LatLngPoint[];
  connectedNodeIds: string[];
}

export interface InfrastructureNode {
  id: string;
  name: string;
  shortName: string;
  type: FacilityType;
  region: BrazilRegion;
  state: string;
  municipality: string;
  operator: string;
  capacityLabel: string;
  fuelOrProduct: string;
  position: LatLngPoint;
  corridorIds: Exclude<CorridorId, 'all'>[];
  connectedPipelineIds: string[];
  connectedNodeIds: string[];
  description: string;
  offshoreSpec?: OffshorePlatformSpec;
}

export interface CorridorDefinition {
  id: CorridorId;
  label: string;
  shortLabel: string;
  description: string;
  regions: BrazilRegion[];
}

export type WorkspaceView =
  | 'mapa'
  | 'plataformas3d'
  | 'tabela'
  | 'corredores'
  | 'materiais';
