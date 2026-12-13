export type BrazilRegion =
  | 'Norte'
  | 'Nordeste'
  | 'Centro-Oeste'
  | 'Sudeste'
  | 'Sul'
  | 'Internacional';

export type PipelineKind = 'gasoduto' | 'oleoduto';

/** Classe regulatória/funcional do trecho (ANP); 'misto' agrega classes distintas. */
export type PipelineClass =
  | 'transporte'
  | 'transferencia'
  | 'escoamento'
  | 'ilustrativa'
  | 'misto';

export type ClassificationStatus = 'confirmada' | 'parcial' | 'nao_confirmada';

/** Filtro da interface por classe do duto; 'Todas' não recorta. */
export type PipelineClassFilter = 'Todas' | PipelineClass;

export type FacilityType =
  | 'refinaria'
  | 'ponto_entrega'
  | 'processamento_gas'
  | 'termeletrica'
  | 'estacao_compressao'
  | 'terminal_exportacao'
  | 'plataforma_offshore'
  | 'ponto_internacional';

export type OperatorScope = 'Petrobras' | 'NaoPetrobras' | 'Internacional';

export type OperatorFilter = 'Todos' | OperatorScope;

export type ThermalFuelType =
  | 'Gás Natural / GNL'
  | 'Carvão Mineral'
  | 'Óleo Combustível / Diesel';

export type ThermalFuelFilter = 'Todos' | ThermalFuelType;

export type ThermalSupplyMode =
  | 'Gasoduto Tronco / Ramal'
  | 'Terminal de GNL Regaseificado'
  | 'GNL Criogênico Rodoviário'
  | 'Carvão Mineral (Correia Portuária)'
  | 'Carvão Mineral (Boca-de-Mina / Ferrovia)'
  | 'Óleo Combustível / Diesel (Duto / Cabotagem)';

export interface ThermalSupplySpec {
  mode: ThermalSupplyMode;
  primarySource: string;
  interconnectionNote: string;
  logisticsPath?: LatLngPoint[];
  logisticsLabel?: string;
}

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

export interface InternationalTradeSpec {
  country: string;
  flowRole:
    | 'Origem Internacional'
    | 'Destino Internacional'
    | 'Origem & Destino Internacional';
  routesOrMarkets: string[];
}

export type CorridorId =
  | 'all'
  | 'offshore-bacias'
  | 'gasbol'
  | 'sudeste-nts'
  | 'nordeste-tag'
  | 'norte-amazonico'
  | 'oleo-exportacao'
  | 'internacional-cone-sul'
  | 'parque-termeletrico';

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
  operatorScope?: OperatorScope;
  regions: BrazilRegion[];
  states: string[];
  lengthKm: number;
  diameterInches: string;
  capacityLabel: string;
  status: 'Em Operação' | 'Implantação (SEAP)';
  corridorId: Exclude<CorridorId, 'all'>;
  description: string;
  internationalCorridor?: {
    origin: string;
    destination: string;
  };
  path: LatLngPoint[];
  connectedNodeIds: string[];
  /** Classe ANP/funcional do trecho; registros agregados podem ser 'misto'. */
  pipelineClass?: PipelineClass;
  classificationStatus?: ClassificationStatus;
  /** Denominação oficial ou agregado correspondente no cadastro. */
  officialIdentification?: string;
  /** Nota de conexão quando o vínculo não é conexão operacional confirmada. */
  connectionNote?: string;
  sourceId?: string;
  baseDate?: string;
  sourceUrl?: string;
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
  operatorScope?: OperatorScope;
  capacityLabel: string;
  fuelOrProduct: string;
  thermalFuel?: ThermalFuelType;
  thermalSupply?: ThermalSupplySpec;
  position: LatLngPoint;
  corridorIds: Exclude<CorridorId, 'all'>[];
  connectedPipelineIds: string[];
  connectedNodeIds: string[];
  description: string;
  /** Função específica quando difere da categoria geral do marcador. */
  functionLabel?: string;
  /** Situação operacional/regulatória conforme a fonte indicada. */
  status?: string;
  /** ID/autorização na fonte oficial, quando houver. */
  sourceId?: string;
  /** Data-base da situação/capacidade (ISO). */
  baseDate?: string;
  sourceUrl?: string;
  offshoreSpec?: OffshorePlatformSpec;
  internationalSpec?: InternationalTradeSpec;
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
  | 'capacidade'
  | 'materiais';
