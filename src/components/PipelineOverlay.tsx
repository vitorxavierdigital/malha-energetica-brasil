import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { PIPELINE_KIND_META } from '../data/brazilEnergyNetwork';
import { InfrastructureNode, PipelineSegment } from '../types/network';

interface PipelineOverlayProps {
  /** Instância do mapa Leaflet criada por BrazilPipelineMap (null até montar). */
  map: L.Map | null;
  pipelines: PipelineSegment[];
  /** Nós filtrados — usados para as rotas de suprimento térmico. */
  nodes: InfrastructureNode[];
  selectedPipelineId: string | null;
  hoveredPipelineId: string | null;
  selectedNodeId: string | null;
  hoveredNodeId: string | null;
  connectedPipelineIds: Set<string>;
  isolateConnected: boolean;
  onSelectPipeline: (pipeline: PipelineSegment) => void;
  onHoverPipeline: (id: string | null) => void;
  onSelectNode: (node: InfrastructureNode) => void;
  onHoverNode: (id: string | null) => void;
}

interface PipelineLayers {
  pipelineId: string;
  layers: L.Polyline[];
}

/**
 * Desenha os trajetos do cadastro como polilinhas Leaflet selecionáveis.
 *
 * Traço por tipo (ver legenda em BrazilPipelineMap):
 * - gasoduto: linha azul com tracejado branco por cima;
 * - conexões internacionais/GNL: linha índigo com tracejado claro;
 * - gasoduto em "Implantação (SEAP)": linha verde-água com tracejado amarelo;
 * - oleoduto: linha âmbar contínua;
 * - suprimento térmico (carvão/óleo/GNL): tracejado colorido clicável.
 *
 * Leaflet usa [latitude, longitude]; os dados do cadastro já estão nesse
 * formato (LatLngPoint), ao contrário do GeoJSON, que usa [lng, lat].
 */
export const PipelineOverlay: React.FC<PipelineOverlayProps> = ({
  map,
  pipelines,
  nodes,
  selectedPipelineId,
  hoveredPipelineId,
  selectedNodeId,
  hoveredNodeId,
  connectedPipelineIds,
  isolateConnected,
  onSelectPipeline,
  onHoverPipeline,
  onSelectNode,
  onHoverNode,
}) => {
  const layersRef = useRef<PipelineLayers[]>([]);

  const onSelectRef = useRef(onSelectPipeline);
  const onHoverRef = useRef(onHoverPipeline);
  const onSelectNodeRef = useRef(onSelectNode);
  const onHoverNodeRef = useRef(onHoverNode);

  useEffect(() => {
    onSelectRef.current = onSelectPipeline;
  }, [onSelectPipeline]);

  useEffect(() => {
    onHoverRef.current = onHoverPipeline;
  }, [onHoverPipeline]);

  useEffect(() => {
    onSelectNodeRef.current = onSelectNode;
  }, [onSelectNode]);

  useEffect(() => {
    onHoverNodeRef.current = onHoverNode;
  }, [onHoverNode]);

  useEffect(() => {
    if (!map) return;

    // Limpa as polilinhas anteriores antes de redesenhar.
    layersRef.current.forEach((entry) => {
      entry.layers.forEach((layer) => layer.remove());
    });
    layersRef.current = [];

    const hasActiveConnectionFilter =
      isolateConnected && connectedPipelineIds.size > 0;

    const created: PipelineLayers[] = pipelines.map((pipeline) => {
      const meta = PIPELINE_KIND_META[pipeline.kind];
      const isSelected = pipeline.id === selectedPipelineId;
      const isHovered = pipeline.id === hoveredPipelineId;
      const isConnected = connectedPipelineIds.has(pipeline.id);
      const isDimmed =
        hasActiveConnectionFilter && !isSelected && !isConnected;

      const baseWeight = 3.5;
      const strokeWeight = isSelected ? 6 : isHovered ? 5 : baseWeight;
      const strokeOpacity = isDimmed ? 0.16 : isSelected || isHovered ? 1 : 0.88;
      const isImplantacao = pipeline.status === 'Implantação (SEAP)';
      const isInternational =
        pipeline.corridorId === 'internacional-cone-sul';

      const latLngs: L.LatLngExpression[] = pipeline.path.map((pt) => [
        pt.lat,
        pt.lng,
      ]);

      const layers: L.Polyline[] = [];

      // Casing branco por baixo, para legibilidade sobre o fundo vetorial.
      const casing = L.polyline(latLngs, {
        color: isSelected ? '#0F172A' : '#FFFFFF',
        weight: strokeWeight + (isSelected ? 4 : 2.5),
        opacity: isDimmed ? 0.08 : isSelected ? 0.65 : 0.72,
        interactive: false,
      });
      layers.push(casing);

      // Linha principal.
      const line = L.polyline(latLngs, {
        color: isSelected
          ? meta.highlightColor
          : isImplantacao
            ? '#0F766E'
            : isInternational
              ? '#4F46E5'
              : meta.color,
        weight: strokeWeight,
        opacity: strokeOpacity,
        interactive: true,
      });
      line.on('click', () => onSelectRef.current(pipeline));
      line.on('mouseover', () => onHoverRef.current(pipeline.id));
      line.on('mouseout', () => onHoverRef.current(null));
      layers.push(line);

      // Tracejado decorativo por cima, só para gasodutos (oleoduto é contínuo).
      if (pipeline.kind === 'gasoduto') {
        const dash = L.polyline(latLngs, {
          color: isImplantacao ? '#FEF08A' : isInternational ? '#E0E7FF' : '#FFFFFF',
          weight: 2,
          opacity: isDimmed ? 0.2 : 0.9,
          dashArray: isImplantacao ? '7 8' : '6 9',
          interactive: false,
        });
        layers.push(dash);
      }

      layers.forEach((layer) => layer.addTo(map));
      // A linha principal fica acima do casing e do tracejado.
      line.bringToFront();

      return { pipelineId: pipeline.id, layers };
    });

    // Rotas de suprimento térmico multimodal (correia/ferrovia de carvão,
    // duto/cabotagem de óleo, GNL criogênico rodoviário).
    nodes.forEach((node) => {
      const path = node.thermalSupply?.logisticsPath;
      if (!path || path.length < 2) return;

      const isSelected = node.id === selectedNodeId;
      const isHovered = node.id === hoveredNodeId;
      const isDimmed = hasActiveConnectionFilter && !isSelected;

      const isCoal = node.thermalFuel === 'Carvão Mineral';
      const isCryoLng =
        node.thermalSupply?.mode === 'GNL Criogênico Rodoviário';
      const supplyColor = isCoal
        ? '#334155'
        : isCryoLng
          ? '#7C3AED'
          : '#B45309';

      const latLngs: L.LatLngExpression[] = path.map((pt) => [pt.lat, pt.lng]);
      const weight = isSelected ? 4.5 : isHovered ? 4 : 2.75;

      const casing = L.polyline(latLngs, {
        color: '#FFFFFF',
        weight: weight + 2,
        opacity: isDimmed ? 0.05 : isSelected ? 0.9 : 0.65,
        interactive: false,
      });
      const line = L.polyline(latLngs, {
        color: supplyColor,
        weight,
        opacity: isDimmed ? 0.14 : isSelected || isHovered ? 1 : 0.8,
        dashArray: '2 7',
        interactive: true,
      });
      line.on('click', () => onSelectNodeRef.current(node));
      line.on('mouseover', () => onHoverNodeRef.current(node.id));
      line.on('mouseout', () => onHoverNodeRef.current(null));
      casing.addTo(map);
      line.addTo(map);
      created.push({
        pipelineId: `supply-${node.id}`,
        layers: [casing, line],
      });
    });

    layersRef.current = created;

    return () => {
      layersRef.current.forEach((entry) => {
        entry.layers.forEach((layer) => layer.remove());
      });
      layersRef.current = [];
    };
  }, [
    map,
    pipelines,
    nodes,
    selectedPipelineId,
    hoveredPipelineId,
    selectedNodeId,
    hoveredNodeId,
    connectedPipelineIds,
    isolateConnected,
  ]);

  return null;
};
