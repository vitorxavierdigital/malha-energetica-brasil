import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { PIPELINE_KIND_META } from '../data/brazilEnergyNetwork';
import { PipelineSegment } from '../types/network';

interface PipelineOverlayProps {
  /** Instância do mapa Leaflet criada por BrazilPipelineMap (null até montar). */
  map: L.Map | null;
  pipelines: PipelineSegment[];
  selectedPipelineId: string | null;
  hoveredPipelineId: string | null;
  connectedPipelineIds: Set<string>;
  isolateConnected: boolean;
  onSelectPipeline: (pipeline: PipelineSegment) => void;
  onHoverPipeline: (id: string | null) => void;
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
 * - gasoduto em "Implantação (SEAP)": linha verde-água com tracejado amarelo;
 * - oleoduto: linha âmbar contínua.
 *
 * Leaflet usa [latitude, longitude]; os dados do cadastro já estão nesse
 * formato (LatLngPoint), ao contrário do GeoJSON, que usa [lng, lat].
 */
export const PipelineOverlay: React.FC<PipelineOverlayProps> = ({
  map,
  pipelines,
  selectedPipelineId,
  hoveredPipelineId,
  connectedPipelineIds,
  isolateConnected,
  onSelectPipeline,
  onHoverPipeline,
}) => {
  const layersRef = useRef<PipelineLayers[]>([]);

  const onSelectRef = useRef(onSelectPipeline);
  const onHoverRef = useRef(onHoverPipeline);

  useEffect(() => {
    onSelectRef.current = onSelectPipeline;
  }, [onSelectPipeline]);

  useEffect(() => {
    onHoverRef.current = onHoverPipeline;
  }, [onHoverPipeline]);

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
          color: isImplantacao ? '#FEF08A' : '#FFFFFF',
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
    selectedPipelineId,
    hoveredPipelineId,
    connectedPipelineIds,
    isolateConnected,
  ]);

  return null;
};
