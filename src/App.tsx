import React, {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Download, Home, Link2, SlidersHorizontal, X } from 'lucide-react';
import { AssetInspector } from './components/AssetInspector';
import { BrazilPipelineMap, CameraTarget } from './components/BrazilPipelineMap';
import { MaterialsView } from './components/MaterialsView';
import { MethodologicalNote } from './components/MethodologicalNote';
import { QuickQuestions, QuickPresetId } from './components/QuickQuestions';
import {
  AssetTableView,
  CorridorsOverview,
} from './components/NetworkDirectoryViews';
import { NetworkSidebar } from './components/NetworkSidebar';
// O visualizador 3D (Three.js) é carregado sob demanda, só ao abrir a
// aba Plataformas 3D — fora do bundle inicial do Mapa Geral.
const Platform3DViewer = lazy(() =>
  import('./components/Platform3DViewer').then((m) => ({
    default: m.Platform3DViewer,
  }))
);
// A vista de Capacidade (recharts) também é carregada sob demanda, só
// ao abrir a aba — fora do bundle inicial do Mapa Geral.
const CapacityAnalyticsView = lazy(() =>
  import('./components/CapacityAnalyticsView').then((m) => ({
    default: m.CapacityAnalyticsView,
  }))
);
import {
  BRAZIL_REGIONS,
  CORRIDOR_DEFINITIONS,
  INFRASTRUCTURE_NODES,
  PIPELINES,
  REGION_BOUNDS,
  resolveOperatorScope,
} from './data/brazilEnergyNetwork';
import {
  BrazilRegion,
  CorridorId,
  FacilityType,
  InfrastructureNode,
  OperatorFilter,
  PipelineClass,
  PipelineClassFilter,
  PipelineKind,
  PipelineSegment,
  ThermalFuelFilter,
  ThermalFuelType,
  WorkspaceView,
} from './types/network';

const DEFAULT_FACILITY_TYPES: Record<FacilityType, boolean> = {
  refinaria: true,
  ponto_entrega: true,
  processamento_gas: true,
  termeletrica: true,
  estacao_compressao: true,
  terminal_exportacao: true,
  plataforma_offshore: true,
  ponto_internacional: true,
};

const DEFAULT_PIPELINE_KINDS: Record<PipelineKind, boolean> = {
  gasoduto: true,
  oleoduto: true,
};

// Busca de instalações: além de nome/município/operadora, casa as unidades
// nomeadas na ficha offshore (ex.: "Anna Nery", "P-48") e ignora hífen e
// espaço na sigla (ex.: "p48" encontra "P-48").
function nodeMatchesSearch(n: InfrastructureNode, q: string): boolean {
  const compact = (s: string) => s.toLowerCase().replace(/[\s-]/g, '');
  const qc = compact(q);
  return (
    n.name.toLowerCase().includes(q) ||
    n.shortName.toLowerCase().includes(q) ||
    n.municipality.toLowerCase().includes(q) ||
    n.state.toLowerCase().includes(q) ||
    n.operator.toLowerCase().includes(q) ||
    n.fuelOrProduct.toLowerCase().includes(q) ||
    compact(n.name).includes(qc) ||
    compact(n.shortName).includes(qc) ||
    Boolean(
      n.offshoreSpec?.platforms.some(
        (p) => p.toLowerCase().includes(q) || compact(p).includes(qc)
      )
    ) ||
    Boolean(
      n.thermalSupply &&
        (n.thermalSupply.primarySource.toLowerCase().includes(q) ||
          n.thermalSupply.mode.toLowerCase().includes(q))
    )
  );
}

// ---------------------------------------------------------------------------
// Links compartilháveis: o estado selecionado é refletido nos parâmetros da
// URL (ex.: ?regiao=Nordeste&ativo=ute-termoacu), para compartilhar um
// recorte específico já aberto. Parâmetros: aba, regiao, corredor,
// operador, combustivel, classe e ativo. Valores inválidos são ignorados e o
// estado padrão mantém a URL limpa, sem parâmetros.
// ---------------------------------------------------------------------------

const VALID_VIEWS: WorkspaceView[] = [
  'mapa',
  'plataformas3d',
  'tabela',
  'corredores',
  'capacidade',
  'materiais',
];

const VALID_OPERATOR_FILTERS: OperatorFilter[] = [
  'Todos',
  'Petrobras',
  'NaoPetrobras',
  'Internacional',
];

const VALID_PIPELINE_CLASSES: PipelineClass[] = [
  'transporte',
  'escoamento',
  'transferencia',
  'misto',
  'ilustrativa',
];

// Slugs estáveis para o parâmetro "combustivel" (os rótulos têm acentos,
// espaços e barras).
const THERMAL_FUEL_SLUGS: Record<ThermalFuelType, string> = {
  'Gás Natural / GNL': 'gas-natural-gnl',
  'Carvão Mineral': 'carvao-mineral',
  'Óleo Combustível / Diesel': 'oleo-combustivel-diesel',
};

interface InitialUrlState {
  view: WorkspaceView;
  region: BrazilRegion | 'Todas';
  corridor: CorridorId;
  operator: OperatorFilter;
  thermalFuel: ThermalFuelFilter;
  pipelineClass: PipelineClassFilter;
  nodeId: string | null;
  pipelineId: string | null;
  node3dId: string;
  cameraTarget: CameraTarget | null;
}

function parseInitialUrlState(): InitialUrlState {
  const fallback: InitialUrlState = {
    view: 'mapa',
    region: 'Todas',
    corridor: 'all',
    operator: 'Todos',
    thermalFuel: 'Todos',
    pipelineClass: 'Todas',
    nodeId: null,
    pipelineId: null,
    node3dId: 'off-buzios',
    cameraTarget: null,
  };
  if (typeof window === 'undefined') return fallback;

  const params = new URLSearchParams(window.location.search);

  const aba = params.get('aba');
  const view: WorkspaceView =
    aba && VALID_VIEWS.includes(aba as WorkspaceView)
      ? (aba as WorkspaceView)
      : 'mapa';

  const regiao = params.get('regiao');
  const region: BrazilRegion | 'Todas' =
    regiao && BRAZIL_REGIONS.includes(regiao as BrazilRegion)
      ? (regiao as BrazilRegion)
      : 'Todas';

  const corredor = params.get('corredor');
  const corridor: CorridorId =
    corredor &&
    CORRIDOR_DEFINITIONS.some((definition) => definition.id === corredor)
      ? (corredor as CorridorId)
      : 'all';

  const operador = params.get('operador');
  const operator: OperatorFilter =
    operador && VALID_OPERATOR_FILTERS.includes(operador as OperatorFilter)
      ? (operador as OperatorFilter)
      : 'Todos';

  const combustivel = params.get('combustivel');
  const thermalFuelEntry = (
    Object.entries(THERMAL_FUEL_SLUGS) as [ThermalFuelType, string][]
  ).find(([, slug]) => slug === combustivel);
  const thermalFuel: ThermalFuelFilter = thermalFuelEntry
    ? thermalFuelEntry[0]
    : 'Todos';

  const classe = params.get('classe');
  const pipelineClass: PipelineClassFilter =
    classe && VALID_PIPELINE_CLASSES.includes(classe as PipelineClass)
      ? (classe as PipelineClass)
      : 'Todas';

  const ativo = params.get('ativo');
  const node = ativo
    ? (INFRASTRUCTURE_NODES.find((n) => n.id === ativo) ?? null)
    : null;
  const pipeline =
    !node && ativo
      ? (PIPELINES.find((p) => p.id === ativo) ?? null)
      : null;

  // Enquadramento inicial: o ativo selecionado tem prioridade; depois o
  // corredor; depois a região. Sem nenhum deles, o mapa abre na visão geral.
  let cameraTarget: CameraTarget | null = null;
  if (node) {
    cameraTarget = { center: node.position, zoom: 7, nonce: 1 };
  } else if (pipeline) {
    cameraTarget = {
      center: pipeline.path[0],
      zoom: 6,
      boundsPoints: pipeline.path,
      nonce: 1,
    };
  } else if (corridor !== 'all') {
    const thermalConnectedIds = new Set<string>();
    INFRASTRUCTURE_NODES.forEach((n) => {
      if (n.type === 'termeletrica') {
        n.connectedPipelineIds.forEach((pid) => thermalConnectedIds.add(pid));
      }
    });
    const corridorPipes =
      corridor === 'parque-termeletrico'
        ? PIPELINES.filter((p) => thermalConnectedIds.has(p.id))
        : PIPELINES.filter((p) => p.corridorId === corridor);
    const corridorNodes = INFRASTRUCTURE_NODES.filter((n) =>
      n.corridorIds.includes(corridor)
    );
    const pts = [
      ...corridorPipes.flatMap((p) => p.path),
      ...corridorNodes.map((n) => n.position),
    ];
    if (pts.length > 1) {
      cameraTarget = {
        center: REGION_BOUNDS.Todas.center,
        zoom: 5,
        boundsPoints: pts,
        nonce: 1,
      };
    }
  } else if (region !== 'Todas') {
    const target = REGION_BOUNDS[region];
    cameraTarget = { center: target.center, zoom: target.zoom, nonce: 1 };
  }

  return {
    view,
    region,
    corridor,
    operator,
    thermalFuel,
    pipelineClass,
    nodeId: node?.id ?? null,
    pipelineId: pipeline?.id ?? null,
    node3dId:
      node && node.type === 'plataforma_offshore' ? node.id : 'off-buzios',
    cameraTarget,
  };
}

export default function App() {
  // Estado inicial vindo dos parâmetros da URL (links compartilháveis).
  const [initialUrlState] = useState<InitialUrlState>(parseInitialUrlState);
  const [activeView, setActiveView] = useState<WorkspaceView>(
    initialUrlState.view
  );
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRegion, setSelectedRegion] = useState<BrazilRegion | 'Todas'>(
    initialUrlState.region
  );
  const [activePipelineKinds, setActivePipelineKinds] = useState<
    Record<PipelineKind, boolean>
  >(DEFAULT_PIPELINE_KINDS);
  const [activeFacilityTypes, setActiveFacilityTypes] = useState<
    Record<FacilityType, boolean>
  >(DEFAULT_FACILITY_TYPES);
  const [selectedCorridor, setSelectedCorridor] = useState<CorridorId>(
    initialUrlState.corridor
  );
  const [operatorFilter, setOperatorFilter] = useState<OperatorFilter>(
    initialUrlState.operator
  );
  const [thermalFuelFilter, setThermalFuelFilter] =
    useState<ThermalFuelFilter>(initialUrlState.thermalFuel);
  const [pipelineClassFilter, setPipelineClassFilter] =
    useState<PipelineClassFilter>(initialUrlState.pipelineClass);

  // Selection & Topology isolation
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(
    initialUrlState.nodeId
  );
  const [selectedPipelineId, setSelectedPipelineId] = useState<string | null>(
    initialUrlState.pipelineId
  );
  const [selected3DNodeId, setSelected3DNodeId] = useState<string>(
    initialUrlState.node3dId
  );
  const [isolateConnected, setIsolateConnected] = useState<boolean>(false);

  // Camera state
  const [cameraTarget, setCameraTarget] = useState<CameraTarget | null>(
    initialUrlState.cameraTarget
  );

  // Reflete aba, filtros e ativo selecionado na URL, sem recarregar e
  // sem poluir o histórico. No estado padrão, a URL fica limpa.
  useEffect(() => {
    const params = new URLSearchParams();
    if (activeView !== 'mapa') params.set('aba', activeView);
    if (selectedRegion !== 'Todas') params.set('regiao', selectedRegion);
    if (selectedCorridor !== 'all') params.set('corredor', selectedCorridor);
    if (operatorFilter !== 'Todos') params.set('operador', operatorFilter);
    if (thermalFuelFilter !== 'Todos') {
      params.set('combustivel', THERMAL_FUEL_SLUGS[thermalFuelFilter]);
    }
    if (pipelineClassFilter !== 'Todas') {
      params.set('classe', pipelineClassFilter);
    }
    const ativo = selectedNodeId ?? selectedPipelineId;
    if (ativo) params.set('ativo', ativo);
    // Preserva o parâmetro de diagnóstico gráfico (?render=canvas2d|webgl2)
    // usado pela aba Plataformas 3D para teste/suporte de compatibilidade.
    const renderParam = new URLSearchParams(window.location.search).get('render');
    if (renderParam) params.set('render', renderParam);

    const query = params.toString();
    const nextUrl =
      window.location.pathname +
      (query ? `?${query}` : '') +
      window.location.hash;
    const currentUrl =
      window.location.pathname +
      window.location.search +
      window.location.hash;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  }, [
    activeView,
    selectedRegion,
    selectedCorridor,
    operatorFilter,
    thermalFuelFilter,
    pipelineClassFilter,
    selectedNodeId,
    selectedPipelineId,
  ]);

  const offshoreNodes = useMemo(
    () =>
      INFRASTRUCTURE_NODES.filter(
        (n) => n.type === 'plataforma_offshore'
      ),
    []
  );

  // Agrupamentos offshore dentro do recorte de região/corredor/operadora.
  // A seleção do 3D acompanha esse recorte: sem isso, abrir um link com
  // corredor ativo (ex.: ?corredor=nordeste-tag) mostrava no 3D um polo
  // de outra bacia, fora do filtro.
  const offshoreInFilter = useMemo(
    () =>
      offshoreNodes.filter((n) => {
        if (selectedRegion !== 'Todas' && n.region !== selectedRegion) {
          return false;
        }
        if (
          selectedCorridor !== 'all' &&
          !n.corridorIds.includes(selectedCorridor)
        ) {
          return false;
        }
        if (
          operatorFilter !== 'Todos' &&
          resolveOperatorScope(n.operator, n.operatorScope, n.region) !==
            operatorFilter
        ) {
          return false;
        }
        return true;
      }),
    [offshoreNodes, selectedRegion, selectedCorridor, operatorFilter]
  );

  const hasScopeFilter =
    selectedRegion !== 'Todas' ||
    selectedCorridor !== 'all' ||
    operatorFilter !== 'Todos';

  // Sincroniza a seleção do 3D quando o recorte muda (inclusive na
  // abertura por link compartilhável). Não roda quando o usuário escolhe
  // outro polo manualmente no seletor do 3D — a escolha dele prevalece.
  const lastScopeKeyRef = useRef<string | null>(null);
  useEffect(() => {
    const scopeKey = `${selectedRegion}|${selectedCorridor}|${operatorFilter}`;
    if (lastScopeKeyRef.current === scopeKey) return;
    lastScopeKeyRef.current = scopeKey;
    if (!hasScopeFilter) return;
    if (offshoreInFilter.some((n) => n.id === selected3DNodeId)) return;
    if (offshoreInFilter.length > 0) {
      setSelected3DNodeId(offshoreInFilter[0].id);
    }
  }, [
    selectedRegion,
    selectedCorridor,
    operatorFilter,
    hasScopeFilter,
    offshoreInFilter,
    selected3DNodeId,
  ]);

  // Recorte sem nenhum agrupamento offshore: mantém a seleção atual,
  // mas avisa no 3D que ela está fora do filtro.
  const platform3DFilterNotice =
    hasScopeFilter &&
    offshoreInFilter.length === 0 &&
    !offshoreInFilter.some((n) => n.id === selected3DNodeId)
      ? 'Nenhum agrupamento offshore está dentro do filtro atual (região/corredor/operadora). O polo exibido está fora do recorte — limpe o filtro na barra lateral para voltar à visão completa.'
      : null;

  // (O mapa Leaflet não usa provedor externo, chave de API ou quota —
  // ver BrazilPipelineMap.)

  const triggerCamera = useCallback(
    (
      center: { lat: number; lng: number },
      zoom: number,
      boundsPoints?: { lat: number; lng: number }[]
    ) => {
      setCameraTarget({
        center,
        zoom,
        boundsPoints,
        nonce: Date.now() + Math.random(),
      });
    },
    []
  );

  const thermalConnectedPipelineIds = useMemo(() => {
    const ids = new Set<string>();
    INFRASTRUCTURE_NODES.forEach((n) => {
      if (n.type === 'termeletrica') {
        n.connectedPipelineIds.forEach((pid) => ids.add(pid));
      }
    });
    return ids;
  }, []);

  // Filtered pipelines
  const filteredPipelines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return PIPELINES.filter((p) => {
      if (!activePipelineKinds[p.kind]) return false;
      if (
        pipelineClassFilter !== 'Todas' &&
        p.pipelineClass !== pipelineClassFilter
      ) {
        return false;
      }
      if (
        selectedRegion !== 'Todas' &&
        !p.regions.includes(selectedRegion)
      ) {
        return false;
      }
      if (selectedCorridor !== 'all') {
        if (selectedCorridor === 'parque-termeletrico') {
          if (!thermalConnectedPipelineIds.has(p.id)) return false;
        } else if (p.corridorId !== selectedCorridor) {
          return false;
        }
      }
      if (operatorFilter !== 'Todos') {
        const scope = resolveOperatorScope(
          p.operator,
          p.operatorScope,
          p.regions.includes('Internacional') ? 'Internacional' : undefined
        );
        if (scope !== operatorFilter) return false;
      }
      if (q) {
        const match =
          p.name.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.operator.toLowerCase().includes(q) ||
          p.states.some((s) => s.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
  }, [
    activePipelineKinds,
    pipelineClassFilter,
    selectedRegion,
    selectedCorridor,
    operatorFilter,
    searchQuery,
    thermalConnectedPipelineIds,
  ]);

  // Filtered nodes
  const filteredNodes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return INFRASTRUCTURE_NODES.filter((n) => {
      if (thermalFuelFilter !== 'Todos') {
        if (n.type !== 'termeletrica' || n.thermalFuel !== thermalFuelFilter) {
          return false;
        }
      }
      if (!activeFacilityTypes[n.type]) return false;
      if (selectedRegion !== 'Todas' && n.region !== selectedRegion) {
        return false;
      }
      if (
        selectedCorridor !== 'all' &&
        !n.corridorIds.includes(selectedCorridor)
      ) {
        return false;
      }
      if (operatorFilter !== 'Todos') {
        const scope = resolveOperatorScope(
          n.operator,
          n.operatorScope,
          n.region
        );
        if (scope !== operatorFilter) return false;
      }
      if (q && !nodeMatchesSearch(n, q)) return false;
      return true;
    });
  }, [
    activeFacilityTypes,
    selectedRegion,
    selectedCorridor,
    operatorFilter,
    thermalFuelFilter,
    searchQuery,
  ]);

  // Facility counts (for sidebar counters based on region/corridor/search, before facility type toggle)
  const facilityCounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const counts: Record<FacilityType, number> = {
      refinaria: 0,
      ponto_entrega: 0,
      processamento_gas: 0,
      termeletrica: 0,
      estacao_compressao: 0,
      terminal_exportacao: 0,
      plataforma_offshore: 0,
      ponto_internacional: 0,
    };
    INFRASTRUCTURE_NODES.forEach((n) => {
      if (selectedRegion !== 'Todas' && n.region !== selectedRegion) return;
      if (
        selectedCorridor !== 'all' &&
        !n.corridorIds.includes(selectedCorridor)
      ) {
        return;
      }
      if (operatorFilter !== 'Todos') {
        const scope = resolveOperatorScope(
          n.operator,
          n.operatorScope,
          n.region
        );
        if (scope !== operatorFilter) return;
      }
      if (q && !nodeMatchesSearch(n, q)) return;
      counts[n.type] += 1;
    });
    return counts;
  }, [selectedRegion, selectedCorridor, operatorFilter, searchQuery]);

  // Pipeline length by kind (for sidebar counters)
  const pipelineKindKm = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const totals: Record<PipelineKind, number> = {
      gasoduto: 0,
      oleoduto: 0,
    };
    PIPELINES.forEach((p) => {
      if (selectedRegion !== 'Todas' && !p.regions.includes(selectedRegion)) {
        return;
      }
      if (selectedCorridor !== 'all') {
        if (selectedCorridor === 'parque-termeletrico') {
          if (!thermalConnectedPipelineIds.has(p.id)) return;
        } else if (p.corridorId !== selectedCorridor) {
          return;
        }
      }
      if (operatorFilter !== 'Todos') {
        const scope = resolveOperatorScope(
          p.operator,
          p.operatorScope,
          p.regions.includes('Internacional') ? 'Internacional' : undefined
        );
        if (scope !== operatorFilter) return;
      }
      if (q) {
        const match =
          p.name.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.operator.toLowerCase().includes(q) ||
          p.states.some((s) => s.toLowerCase().includes(q));
        if (!match) return;
      }
      totals[p.kind] += p.lengthKm;
    });
    return totals;
  }, [
    selectedRegion,
    selectedCorridor,
    operatorFilter,
    searchQuery,
    thermalConnectedPipelineIds,
  ]);

  const filteredPipelineKm = useMemo(
    () => filteredPipelines.reduce((acc, p) => acc + p.lengthKm, 0),
    [filteredPipelines]
  );

  const selectedNode = useMemo(
    () => INFRASTRUCTURE_NODES.find((n) => n.id === selectedNodeId) ?? null,
    [selectedNodeId]
  );

  const selectedPipeline = useMemo(
    () => PIPELINES.find((p) => p.id === selectedPipelineId) ?? null,
    [selectedPipelineId]
  );

  // Connected topology sets for selected node or pipeline
  const { connectedNodeIds, connectedPipelineIds } = useMemo(() => {
    const nodesSet = new Set<string>();
    const pipesSet = new Set<string>();

    if (selectedNode) {
      nodesSet.add(selectedNode.id);
      selectedNode.connectedNodeIds.forEach((id) => nodesSet.add(id));
      selectedNode.connectedPipelineIds.forEach((id) => pipesSet.add(id));
    } else if (selectedPipeline) {
      pipesSet.add(selectedPipeline.id);
      selectedPipeline.connectedNodeIds.forEach((id) => nodesSet.add(id));
    }

    return {
      connectedNodeIds: nodesSet,
      connectedPipelineIds: pipesSet,
    };
  }, [selectedNode, selectedPipeline]);

  // Handlers
  const handleRegionChange = useCallback(
    (region: BrazilRegion | 'Todas') => {
      setSelectedRegion(region);
      const target = REGION_BOUNDS[region];
      triggerCamera(target.center, target.zoom);
    },
    [triggerCamera]
  );

  const handleCorridorChange = useCallback(
    (corridorId: CorridorId) => {
      setSelectedCorridor(corridorId);
      if (corridorId === 'all') {
        const br = REGION_BOUNDS.Todas;
        triggerCamera(br.center, br.zoom);
        return;
      }
      const corridorPipes =
        corridorId === 'parque-termeletrico'
          ? PIPELINES.filter((p) => thermalConnectedPipelineIds.has(p.id))
          : PIPELINES.filter((p) => p.corridorId === corridorId);
      const corridorNodes = INFRASTRUCTURE_NODES.filter((n) =>
        n.corridorIds.includes(corridorId)
      );
      const pts = [
        ...corridorPipes.flatMap((p) => p.path),
        ...corridorNodes.map((n) => n.position),
      ];
      if (pts.length > 1) {
        triggerCamera(REGION_BOUNDS.Todas.center, 5, pts);
      }
    },
    [triggerCamera, thermalConnectedPipelineIds]
  );

  const handleSelectNode = useCallback(
    (node: InfrastructureNode) => {
      setSelectedPipelineId(null);
      setSelectedNodeId(node.id);
      setActiveFacilityTypes((prev) => ({ ...prev, [node.type]: true }));
      triggerCamera(node.position, 7);
    },
    [triggerCamera]
  );

  const handleSelectPipeline = useCallback(
    (pipeline: PipelineSegment) => {
      setSelectedNodeId(null);
      setSelectedPipelineId(pipeline.id);
      setActivePipelineKinds((prev) => ({ ...prev, [pipeline.kind]: true }));
      triggerCamera(pipeline.path[0], 6, pipeline.path);
    },
    [triggerCamera]
  );

  const handleClearSelection = useCallback(() => {
    setSelectedNodeId(null);
    setSelectedPipelineId(null);
    setIsolateConnected(false);
  }, []);

  const handleResetFilters = useCallback(() => {
    setSearchQuery('');
    setSelectedRegion('Todas');
    setSelectedCorridor('all');
    setOperatorFilter('Todos');
    setThermalFuelFilter('Todos');
    setPipelineClassFilter('Todas');
    setActivePipelineKinds(DEFAULT_PIPELINE_KINDS);
    setActiveFacilityTypes(DEFAULT_FACILITY_TYPES);
    setSelectedNodeId(null);
    setSelectedPipelineId(null);
    setIsolateConnected(false);
    triggerCamera(REGION_BOUNDS.Todas.center, REGION_BOUNDS.Todas.zoom);
  }, [triggerCamera]);

  const handleResetViewOnly = useCallback(() => {
    triggerCamera(REGION_BOUNDS.Todas.center, REGION_BOUNDS.Todas.zoom);
  }, [triggerCamera]);

  const [linkCopied, setLinkCopied] = useState(false);
  const handleCopyLink = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      setLinkCopied(false);
    }
  }, []);

  const handleExportCsv = useCallback(() => {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      '# Malha Energética Brasil — Dutos e Infraestrutura',
      '# Autor e curador: Vitor Pereira Xavier (ORCID 0009-0005-5810-1845)',
      '# Endereço público: https://malha-energetica-brasil.pages.dev/',
      `# Data de extração: ${new Date().toISOString().slice(0, 10)}`,
      '# Fontes públicas: ANP, EPE, ONS, TAG, NTS, TBG. Posições e traçados esquemáticos, em plano geral.',
      `# Recorte exportado: ${filteredPipelines.length} dutos; ${filteredNodes.length} instalações (filtros ativos na interface).`,
      'tipo_registro;id;nome;categoria_ou_tipo;operadora;regioes_ou_regiao;ufs;extensao_km;capacidade;fonte',
      ...filteredPipelines.map((pl) =>
        ['duto', pl.id, pl.name, pl.pipelineClass ?? pl.kind, pl.operator, pl.regions.join(', '), pl.states.join('/'), pl.lengthKm, pl.capacityLabel, pl.sourceId].map(esc).join(';')
      ),
      ...filteredNodes.map((n) =>
        ['instalacao', n.id, n.name, n.type, n.operator, n.region, n.state, '', n.capacityLabel, n.sourceId ?? ''].map(esc).join(';')
      ),
    ];
    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'malha-energetica-brasil-recorte.csv';
    a.click();
    URL.revokeObjectURL(url);
  }, [filteredPipelines, filteredNodes]);

  const handleQuickPreset = useCallback(
    (preset: QuickPresetId) => {
      setActiveView('mapa');
      setSearchQuery('');
      setSelectedNodeId(null);
      setSelectedPipelineId(null);
      setIsolateConnected(false);
      setOperatorFilter('Todos');
      setThermalFuelFilter('Todos');
      setPipelineClassFilter('Todas');
      setActivePipelineKinds(DEFAULT_PIPELINE_KINDS);
      setActiveFacilityTypes(DEFAULT_FACILITY_TYPES);
      setSelectedRegion('Todas');
      setSelectedCorridor('all');
      switch (preset) {
        case 'gas-centros':
          handleCorridorChange('sudeste-nts');
          break;
        case 'gasodutos-transporte':
          setPipelineClassFilter('transporte');
          setActivePipelineKinds({ gasoduto: true, oleoduto: false });
          triggerCamera(REGION_BOUNDS.Todas.center, REGION_BOUNDS.Todas.zoom);
          break;
        case 'oleodutos-refinarias':
          setActivePipelineKinds({ gasoduto: false, oleoduto: true });
          setActiveFacilityTypes({ ...DEFAULT_FACILITY_TYPES, refinaria: true });
          triggerCamera(REGION_BOUNDS.Todas.center, REGION_BOUNDS.Todas.zoom);
          break;
        case 'terminais':
          setActiveFacilityTypes({
            refinaria: false, ponto_entrega: false, processamento_gas: false,
            termeletrica: false, estacao_compressao: false,
            terminal_exportacao: true, plataforma_offshore: false,
            ponto_internacional: true,
          });
          triggerCamera(REGION_BOUNDS.Todas.center, REGION_BOUNDS.Todas.zoom);
          break;
        case 'sudeste':
          handleRegionChange('Sudeste');
          break;
        case 'offshore':
          handleCorridorChange('offshore-bacias');
          break;
        case 'nordeste':
          handleCorridorChange('nordeste-tag');
          break;
        case 'arco-norte':
          handleRegionChange('Norte');
          break;
      }
    },
    [handleCorridorChange, handleRegionChange, triggerCamera]
  );

  const handleOpen3DPlatform = useCallback((node: InfrastructureNode) => {
    setSelected3DNodeId(node.id);
    setActiveView('plataformas3d');
  }, []);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-slate-50 text-slate-900">
      {/* Three-Zone Top Bar */}
      <header className="h-14 shrink-0 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4 xl:gap-8 z-30">
        {/* Zone 1: Single-line Brand Wordmark */}
        <div className="flex items-center gap-3 min-w-0 shrink">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md shrink-0"
            aria-label="Abrir filtros da rede"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveView('mapa');
              handleResetFilters();
            }}
            className="flex items-center gap-2 min-w-0 text-left rounded-md hover:text-sky-700 transition-colors"
            aria-label="Início — voltar à visão geral do Brasil"
            title="Início"
          >
            <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="text-base lg:text-lg font-bold tracking-tight whitespace-nowrap truncate font-display">
              Malha Energética Brasil
            </span>
          </button>
        </div>

        {/* Zone 2: Clean Text Navigation Links — só em telas largas; abaixo
            de xl as abas vão para a faixa rolável sob o cabeçalho, para a
            marca e as abas nunca se sobreporem (notebook ~1366px). */}
        <nav
          className="hidden xl:flex items-center gap-5 2xl:gap-6 text-sm font-medium min-w-0 overflow-x-auto"
          aria-label="Modos de visualização"
        >
          {(
            [
              { id: 'mapa', label: 'Mapa Geral' },
              { id: 'plataformas3d', label: 'Plataformas 3D' },
              { id: 'tabela', label: 'Tabela de Ativos' },
              { id: 'corredores', label: 'Corredores Integrados' },
              { id: 'capacidade', label: 'Capacidade' },
              { id: 'materiais', label: 'Estudos e materiais' },
            ] as { id: WorkspaceView; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveView(item.id)}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                activeView === item.id
                  ? 'border-sky-600 text-slate-900 font-semibold'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <MethodologicalNote />
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            title="Copiar link deste recorte"
          >
            <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">{linkCopied ? 'Link copiado' : 'Copiar link'}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            title="Exportar o recorte filtrado em CSV, com fontes e nota metodológica"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Exportar CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveView('mapa');
              handleResetFilters();
            }}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Visão Brasil
          </button>
        </div>
      </header>

      {/* Secondary View Switcher (abaixo de xl, onde a nav do cabeçalho
          não cabe sem sobrepor a marca) */}
      <div className="flex xl:hidden border-b border-slate-200 bg-white px-4 py-1.5 gap-4 overflow-x-auto text-xs font-medium shrink-0">
        {(
          [
            { id: 'mapa', label: 'Mapa Geral' },
            { id: 'plataformas3d', label: 'Plataformas 3D' },
            { id: 'tabela', label: 'Tabela de Ativos' },
            { id: 'corredores', label: 'Corredores Integrados' },
            { id: 'capacidade', label: 'Capacidade' },
            { id: 'materiais', label: 'Estudos e materiais' },
          ] as { id: WorkspaceView; label: string }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveView(item.id)}
            className={`py-1 whitespace-nowrap shrink-0 border-b-2 ${
              activeView === item.id
                ? 'border-sky-600 text-slate-900 font-semibold'
                : 'border-transparent text-slate-500'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {activeView === 'mapa' && <QuickQuestions onPreset={handleQuickPreset} />}

      {/* Main Split Workspace */}
      <div className="flex-1 flex min-h-0 relative">
        {/* Desktop Sidebar — oculta na página de Estudos e materiais */}
        {activeView !== 'materiais' && (
          <div className="hidden lg:flex h-full">
          <NetworkSidebar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            selectedRegion={selectedRegion}
            onRegionChange={handleRegionChange}
            activePipelineKinds={activePipelineKinds}
            onTogglePipelineKind={(kind) =>
              setActivePipelineKinds((prev) => ({
                ...prev,
                [kind]: !prev[kind],
              }))
            }
            activeFacilityTypes={activeFacilityTypes}
            onToggleFacilityType={(type) =>
              setActiveFacilityTypes((prev) => ({
                ...prev,
                [type]: !prev[type],
              }))
            }
            selectedCorridor={selectedCorridor}
            onCorridorChange={handleCorridorChange}
            operatorFilter={operatorFilter}
            onOperatorFilterChange={setOperatorFilter}
            thermalFuelFilter={thermalFuelFilter}
            pipelineClassFilter={pipelineClassFilter}
            onPipelineClassFilterChange={setPipelineClassFilter}
            onThermalFuelFilterChange={(fuel) => {
              setThermalFuelFilter(fuel);
              if (fuel !== 'Todos') {
                setActiveFacilityTypes((prev) => ({
                  ...prev,
                  termeletrica: true,
                }));
              }
            }}
            filteredPipelineCount={filteredPipelines.length}
            filteredPipelineKm={filteredPipelineKm}
            filteredNodeCount={filteredNodes.length}
            facilityCounts={facilityCounts}
            pipelineKindKm={pipelineKindKm}
            onResetFilters={handleResetFilters}
          />
          </div>
        )}

        {/* Mobile Filters Slide-Over */}
        {mobileFiltersOpen && (
          <div className="fixed inset-0 z-40 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/40"
              onClick={() => setMobileFiltersOpen(false)}
            />
            <div className="relative z-50 w-[310px] max-w-[85vw] h-full bg-white shadow-xl flex flex-col">
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
                <span className="text-sm font-semibold text-slate-900">
                  Filtros da Malha
                </span>
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(false)}
                  className="p-1 text-slate-500 hover:text-slate-900"
                  aria-label="Fechar filtros"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0">
                <NetworkSidebar
                  searchQuery={searchQuery}
                  onSearchChange={setSearchQuery}
                  selectedRegion={selectedRegion}
                  onRegionChange={(r) => {
                    handleRegionChange(r);
                    setMobileFiltersOpen(false);
                  }}
                  activePipelineKinds={activePipelineKinds}
                  onTogglePipelineKind={(kind) =>
                    setActivePipelineKinds((prev) => ({
                      ...prev,
                      [kind]: !prev[kind],
                    }))
                  }
                  activeFacilityTypes={activeFacilityTypes}
                  onToggleFacilityType={(type) =>
                    setActiveFacilityTypes((prev) => ({
                      ...prev,
                      [type]: !prev[type],
                    }))
                  }
                  selectedCorridor={selectedCorridor}
                  onCorridorChange={(c) => {
                    handleCorridorChange(c);
                    setMobileFiltersOpen(false);
                  }}
                  operatorFilter={operatorFilter}
                  onOperatorFilterChange={setOperatorFilter}
                  thermalFuelFilter={thermalFuelFilter}
                  pipelineClassFilter={pipelineClassFilter}
                  onPipelineClassFilterChange={setPipelineClassFilter}
                  onThermalFuelFilterChange={(fuel) => {
                    setThermalFuelFilter(fuel);
                    if (fuel !== 'Todos') {
                      setActiveFacilityTypes((prev) => ({
                        ...prev,
                        termeletrica: true,
                      }));
                    }
                  }}
                  filteredPipelineCount={filteredPipelines.length}
                  filteredPipelineKm={filteredPipelineKm}
                  filteredNodeCount={filteredNodes.length}
                  facilityCounts={facilityCounts}
                  pipelineKindKm={pipelineKindKm}
                  onResetFilters={handleResetFilters}
                />
              </div>
            </div>
          </div>
        )}

        {/* Primary Content Viewport */}
        <main className="flex-1 min-w-0 h-full relative flex">
          {activeView === 'mapa' && (
            <>
              <div className="flex-1 min-w-0 h-full">
                {/* Mapa Leaflet com GeoJSON local — sem provedor externo
                    nem chave de API. */}
                <BrazilPipelineMap
                  pipelines={filteredPipelines}
                  nodes={filteredNodes}
                  selectedNodeId={selectedNodeId}
                  selectedPipelineId={selectedPipelineId}
                  connectedNodeIds={connectedNodeIds}
                  connectedPipelineIds={connectedPipelineIds}
                  isolateConnected={isolateConnected}
                  cameraTarget={cameraTarget}
                  onSelectNode={handleSelectNode}
                  onSelectPipeline={handleSelectPipeline}
                  onClearSelection={handleClearSelection}
                  onResetView={handleResetViewOnly}
                  onToggleIsolate={() =>
                    setIsolateConnected((prev) => !prev)
                  }
                  onOpen3D={handleOpen3DPlatform}
                />
              </div>

              {(selectedNode || selectedPipeline) && (
                <div className="hidden sm:flex h-full">
                  <AssetInspector
                    selectedNode={selectedNode}
                    selectedPipeline={selectedPipeline}
                    allNodes={INFRASTRUCTURE_NODES}
                    allPipelines={PIPELINES}
                    isolateConnected={isolateConnected}
                    onToggleIsolate={() => setIsolateConnected((prev) => !prev)}
                    onSelectNode={handleSelectNode}
                    onSelectPipeline={handleSelectPipeline}
                    onOpen3D={handleOpen3DPlatform}
                    onClose={handleClearSelection}
                  />
                </div>
              )}

              {/* Mobile Inspector Drawer */}
              {(selectedNode || selectedPipeline) && (
                <div className="sm:hidden fixed inset-x-0 bottom-0 z-30 h-[55vh] bg-white border-t border-slate-200 shadow-2xl">
                  <AssetInspector
                    selectedNode={selectedNode}
                    selectedPipeline={selectedPipeline}
                    allNodes={INFRASTRUCTURE_NODES}
                    allPipelines={PIPELINES}
                    isolateConnected={isolateConnected}
                    onToggleIsolate={() => setIsolateConnected((prev) => !prev)}
                    onSelectNode={handleSelectNode}
                    onSelectPipeline={handleSelectPipeline}
                    onOpen3D={handleOpen3DPlatform}
                    onClose={handleClearSelection}
                  />
                </div>
              )}
            </>
          )}

          {activeView === 'plataformas3d' && (
            <Suspense
              fallback={
                <div className="flex-1 flex items-center justify-center bg-slate-50">
                  <p className="text-sm text-slate-500">
                    Carregando visualização 3D…
                  </p>
                </div>
              }
            >
              <Platform3DViewer
                offshoreNodes={offshoreNodes}
                selectedNodeId={selected3DNodeId}
                onSelectNodeId={setSelected3DNodeId}
                filterNotice={platform3DFilterNotice}
                onLocateOnMap={(node) => {
                  setActiveView('mapa');
                  handleSelectNode(node);
                }}
              />
            </Suspense>
          )}

          {activeView === 'tabela' && (
            <AssetTableView
              pipelines={filteredPipelines}
              nodes={filteredNodes}
              onLocateNode={(node) => {
                setActiveView('mapa');
                handleSelectNode(node);
              }}
              onLocatePipeline={(pipeline) => {
                setActiveView('mapa');
                handleSelectPipeline(pipeline);
              }}
              onOpen3D={handleOpen3DPlatform}
              onResetFilters={handleResetFilters}
            />
          )}

          {activeView === 'corredores' && (
            <CorridorsOverview
              allPipelines={PIPELINES}
              allNodes={INFRASTRUCTURE_NODES}
              onSelectCorridorOnMap={(corridorId) => {
                setActiveView('mapa');
                handleCorridorChange(corridorId);
              }}
            />
          )}

          {activeView === 'capacidade' && (
            <Suspense
              fallback={
                <div className="flex-1 flex items-center justify-center bg-slate-50">
                  <p className="text-sm text-slate-500">
                    Carregando análise de capacidade…
                  </p>
                </div>
              }
            >
              <CapacityAnalyticsView
                nodes={filteredNodes}
                pipelines={filteredPipelines}
                selectedRegion={selectedRegion}
                onSelectRegion={handleRegionChange}
                onLocateNode={(node) => {
                  setActiveView('mapa');
                  handleSelectNode(node);
                }}
                onResetFilters={handleResetFilters}
              />
            </Suspense>
          )}

          {activeView === 'materiais' && <MaterialsView />}
        </main>
      </div>
    </div>
  );
}
