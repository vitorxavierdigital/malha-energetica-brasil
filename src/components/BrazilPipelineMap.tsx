import React, { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { Compass, Maximize2, Minimize2, Tag } from 'lucide-react';
import {
  FACILITY_TYPE_META,
  PIPELINE_KIND_META,
} from '../data/brazilEnergyNetwork';
import {
  FacilityType,
  InfrastructureNode,
  LatLngPoint,
  PipelineSegment,
} from '../types/network';
import { FacilityGlyph } from './FacilityGlyph';
import { createFacilityMarker } from './FacilityMarker';
import { PipelineOverlay } from './PipelineOverlay';

export interface CameraTarget {
  center: LatLngPoint;
  zoom: number;
  boundsPoints?: LatLngPoint[];
  nonce: number;
}

interface BrazilPipelineMapProps {
  pipelines: PipelineSegment[];
  nodes: InfrastructureNode[];
  selectedNodeId: string | null;
  selectedPipelineId: string | null;
  connectedNodeIds: Set<string>;
  connectedPipelineIds: Set<string>;
  isolateConnected: boolean;
  cameraTarget: CameraTarget | null;
  onSelectNode: (node: InfrastructureNode) => void;
  onSelectPipeline: (pipeline: PipelineSegment) => void;
  onClearSelection: () => void;
  onResetView: () => void;
  onToggleIsolate: () => void;
  onOpen3D?: (node: InfrastructureNode) => void;
}

/**
 * Enquadramento geral: Brasil + faixa marítima com os ativos offshore
 * (Búzios, Campos, Santos, Camamu e SEAP) e os pontos internacionais
 * (Bolívia, Argentina, rotas atlânticas de GNL/exportação), que ficam
 * sobre o fundo além do contorno do IBGE. O leste vai até -31,5 para
 * incluir Fernando de Noronha e a rota de GNL; o oeste até -66,5 cobre
 * o Acre e o gasoduto Urucu–Manaus.
 */
const OVERVIEW_BOUNDS: L.LatLngBoundsExpression = [
  [-33.8, -66.5],
  [5.6, -31.5],
];

const COUNTRY_STYLE: L.PathOptions = {
  color: '#64748b',
  weight: 2,
  fillColor: '#eef2f5',
  fillOpacity: 1,
};

const STATE_STYLE: L.PathOptions = {
  color: '#94a3b8',
  weight: 0.6,
  fillColor: '#f8fafc',
  fillOpacity: 1,
};

export const BrazilPipelineMap: React.FC<BrazilPipelineMapProps> = ({
  pipelines,
  nodes,
  selectedNodeId,
  selectedPipelineId,
  connectedNodeIds,
  connectedPipelineIds,
  isolateConnected,
  cameraTarget,
  onSelectNode,
  onSelectPipeline,
  onClearSelection,
  onResetView,
  onToggleIsolate,
  onOpen3D,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const countryLayerRef = useRef<L.GeoJSON | null>(null);
  const statesLayerRef = useRef<L.GeoJSON | null>(null);
  const popupNodeIdRef = useRef<string | null>(null);

  const [map, setMap] = useState<L.Map | null>(null);
  const [currentZoom, setCurrentZoom] = useState<number>(4);
  const [showLabelsOverride, setShowLabelsOverride] = useState<boolean>(false);
  const [showUfBorders, setShowUfBorders] = useState<boolean>(true);
  const [legendExpanded, setLegendExpanded] = useState<boolean>(true);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [hoveredPipelineId, setHoveredPipelineId] = useState<string | null>(
    null
  );

  // Referências estáveis para os callbacks usados dentro do popup Leaflet.
  const onToggleIsolateRef = useRef(onToggleIsolate);
  const onOpen3DRef = useRef(onOpen3D);
  const isolateConnectedRef = useRef(isolateConnected);
  useEffect(() => {
    onToggleIsolateRef.current = onToggleIsolate;
  }, [onToggleIsolate]);
  useEffect(() => {
    onOpen3DRef.current = onOpen3D;
  }, [onOpen3D]);
  useEffect(() => {
    isolateConnectedRef.current = isolateConnected;
  }, [isolateConnected]);

  // Ordena os nós por latitude decrescente para os marcadores do sul
  // ficarem por cima dos do norte quando houver sobreposição.
  const sortedNodes = useMemo(
    () => [...nodes].sort((a, b) => b.position.lat - a.position.lat),
    [nodes]
  );

  // --- Criação do mapa (uma vez) -------------------------------------
  useEffect(() => {
    const el = mapContainerRef.current;
    if (!el || mapRef.current) return;

    const leafletMap = L.map(el, {
      zoomControl: false,
      attributionControl: true,
      minZoom: 3,
      maxZoom: 15,
      zoomSnap: 0.5,
      zoomDelta: 0.5,
      scrollWheelZoom: true,
    });
    leafletMap.attributionControl.setPrefix(false);
    leafletMap.attributionControl.addAttribution(
      'Contornos: IBGE (dados abertos) · Leaflet'
    );
    L.control.zoom({ position: 'bottomright' }).addTo(leafletMap);
    leafletMap.fitBounds(OVERVIEW_BOUNDS, { padding: [20, 20] });
    leafletMap.on('zoomend', () => setCurrentZoom(leafletMap.getZoom()));
    leafletMap.on('click', () => {
      popupNodeIdRef.current = null;
    });

    markersLayerRef.current = L.layerGroup().addTo(leafletMap);
    mapRef.current = leafletMap;
    setMap(leafletMap);

    return () => {
      leafletMap.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      countryLayerRef.current = null;
      statesLayerRef.current = null;
    };
  }, []);

  // --- Contornos do Brasil e das UFs (GeoJSON local, sem rede externa) -
  useEffect(() => {
    if (!map) return;
    let cancelled = false;

    fetch('/cartografia/brasil-ufs.geojson')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<GeoJSON.FeatureCollection>;
      })
      .then((data) => {
        if (cancelled || !mapRef.current) return;
        const country = L.geoJSON(data, {
          filter: (f) => f.properties?.codarea === 'BR',
          style: COUNTRY_STYLE,
          interactive: false,
        });
        const states = L.geoJSON(data, {
          filter: (f) => f.properties?.codarea !== 'BR',
          style: STATE_STYLE,
          interactive: false,
        });
        country.addTo(mapRef.current);
        states.addTo(mapRef.current);
        country.bringToBack();
        countryLayerRef.current = country;
        statesLayerRef.current = states;
        if (!showUfBorders) {
          states.remove();
        }
      })
      .catch((err: unknown) => {
        // O mapa continua funcional sem os contornos; os dutos e
        // marcadores são desenhados a partir dos dados locais.
        console.error('Não foi possível carregar os contornos do IBGE:', err);
      });

    return () => {
      cancelled = true;
    };
    // Carrega uma vez, quando o mapa monta. O toggle de UFs é tratado
    // no efeito abaixo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);

  // --- Liga/desliga as divisas das UFs ---------------------------------
  useEffect(() => {
    const states = statesLayerRef.current;
    const leafletMap = mapRef.current;
    if (!states || !leafletMap) return;
    if (showUfBorders) {
      states.addTo(leafletMap);
    } else {
      states.remove();
    }
  }, [showUfBorders]);

  // --- Câmera (região, corredor, seleção, restauração da vista) -------
  useEffect(() => {
    const leafletMap = mapRef.current;
    if (!leafletMap || !cameraTarget) return;

    if (cameraTarget.boundsPoints && cameraTarget.boundsPoints.length > 1) {
      const bounds = L.latLngBounds(
        cameraTarget.boundsPoints.map(
          (pt) => [pt.lat, pt.lng] as L.LatLngTuple
        )
      );
      leafletMap.fitBounds(bounds, {
        padding: [56, 56],
        maxZoom: 9,
        animate: true,
      });
      return;
    }

    leafletMap.setView(
      [cameraTarget.center.lat, cameraTarget.center.lng],
      cameraTarget.zoom,
      { animate: true }
    );
  }, [cameraTarget]);

  // --- Popup com a ficha resumida da instalação -----------------------
  const buildPopupContent = (node: InfrastructureNode): HTMLElement => {
    const meta = FACILITY_TYPE_META[node.type];
    const el = document.createElement('div');
    el.innerHTML = `
      <div style="font-size:11px;font-weight:500;color:#64748b;">${meta.label} · ${node.state}</div>
      <div style="margin-top:2px;font-size:14px;font-weight:600;color:#0f172a;line-height:1.3;">${node.name}</div>
      <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:4px 8px;font-size:12px;color:#475569;">
        <span style="font-family:ui-monospace,monospace;font-weight:500;color:#1e293b;">${node.capacityLabel}</span>
        <span aria-hidden="true">·</span>
        <span>${node.operator}</span>
      </div>
      ${
        node.thermalSupply
          ? `<div style="margin-top:6px;padding:4px 8px;border-radius:4px;background:#f1f5f9;font-size:11px;color:#334155;line-height:1.4;"><span style="font-weight:600;color:#0f172a;">Alimentação:</span> ${node.thermalSupply.primarySource}</div>`
          : ''
      }
      ${
        node.internationalSpec
          ? `<div style="margin-top:6px;padding:4px 8px;border-radius:4px;background:#eef2ff;font-size:11px;color:#3730a3;line-height:1.4;"><span style="font-weight:600;">${node.internationalSpec.flowRole}:</span> ${node.internationalSpec.country}</div>`
          : ''
      }
      <div style="margin-top:10px;padding-top:8px;border-top:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;gap:8px;">
        <span style="font-size:11px;color:#64748b;font-family:ui-monospace,monospace;">${node.connectedPipelineIds.length} duto(s) · ${node.connectedNodeIds.length} conexões</span>
        <span style="display:flex;gap:12px;">
          ${
            node.type === 'plataforma_offshore'
              ? '<button type="button" data-action="3d" style="font-size:12px;font-weight:600;color:#0f766e;background:none;border:none;padding:0;cursor:pointer;white-space:nowrap;">Modelo 3D</button>'
              : ''
          }
          <button type="button" data-action="isolate" style="font-size:12px;font-weight:500;color:#0369a1;background:none;border:none;padding:0;cursor:pointer;white-space:nowrap;">${
            isolateConnectedRef.current ? 'Mostrar rede' : 'Isolar conexões'
          }</button>
        </span>
      </div>
    `;
    el.querySelector('[data-action="isolate"]')?.addEventListener(
      'click',
      () => onToggleIsolateRef.current()
    );
    el.querySelector('[data-action="3d"]')?.addEventListener('click', () => {
      onOpen3DRef.current?.(node);
    });
    return el;
  };

  const handleMarkerClick = (node: InfrastructureNode, marker: L.Marker) => {
    onSelectNode(node);
    popupNodeIdRef.current = node.id;
    marker
      .bindPopup(
        L.popup({ className: 'facility-popup', maxWidth: 280 }).setContent(
          buildPopupContent(node)
        )
      )
      .openPopup();
  };

  // Fecha o popup quando a seleção é limpa ou o nó sai do filtro.
  useEffect(() => {
    const leafletMap = mapRef.current;
    if (!leafletMap) return;
    if (
      !selectedNodeId ||
      !nodes.some((n) => n.id === selectedNodeId)
    ) {
      leafletMap.closePopup();
      popupNodeIdRef.current = null;
    }
  }, [selectedNodeId, nodes]);

  // --- Marcadores das instalações --------------------------------------
  useEffect(() => {
    const layerGroup = markersLayerRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    const hasActiveIsolation =
      isolateConnected &&
      (connectedNodeIds.size > 0 || connectedPipelineIds.size > 0);
    const showLabels = showLabelsOverride || currentZoom >= 6;

    sortedNodes.forEach((node) => {
      const isSelected = node.id === selectedNodeId;
      const isHovered = node.id === hoveredNodeId;
      const isConnected = connectedNodeIds.has(node.id);
      const isDimmed = hasActiveIsolation && !isSelected && !isConnected;

      const marker = createFacilityMarker(
        node,
        {
          isSelected,
          isHovered,
          isConnected,
          isDimmed,
          showLabel: showLabels,
        },
        {
          onSelect: (n) => handleMarkerClick(n, marker),
          onHover: setHoveredNodeId,
        }
      );
      marker.addTo(layerGroup);
    });
    // handleMarkerClick é estável por depender só de onSelectNode (useCallback
    // no App) e de refs; incluí-lo nas dependências recriaria os marcadores
    // a cada render sem necessidade.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    map,
    sortedNodes,
    selectedNodeId,
    hoveredNodeId,
    connectedNodeIds,
    connectedPipelineIds,
    isolateConnected,
    showLabelsOverride,
    currentZoom,
  ]);

  const hasActiveIsolation =
    isolateConnected &&
    (connectedNodeIds.size > 0 || connectedPipelineIds.size > 0);

  return (
    <div className="relative w-full h-full bg-[#d7e5ee]">
      <div ref={mapContainerRef} className="absolute inset-0" />

      <PipelineOverlay
        map={map}
        pipelines={pipelines}
        nodes={nodes}
        selectedPipelineId={selectedPipelineId}
        hoveredPipelineId={hoveredPipelineId}
        selectedNodeId={selectedNodeId}
        hoveredNodeId={hoveredNodeId}
        connectedPipelineIds={connectedPipelineIds}
        isolateConnected={isolateConnected}
        onSelectPipeline={(pipeline) => {
          popupNodeIdRef.current = null;
          map?.closePopup();
          onSelectPipeline(pipeline);
        }}
        onHoverPipeline={setHoveredPipelineId}
        onSelectNode={onSelectNode}
        onHoverNode={setHoveredNodeId}
      />

      {/* Top-right Controls */}
      <div className="absolute top-3 right-3 z-[500] flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setShowUfBorders((prev) => !prev)}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg border shadow-xs transition-colors whitespace-nowrap shrink-0 ${
            showUfBorders
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white/95 text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
          title="Alternar divisas das unidades da federação"
        >
          UFs
        </button>

        <button
          type="button"
          onClick={() => setShowLabelsOverride((prev) => !prev)}
          className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border shadow-xs transition-colors whitespace-nowrap shrink-0 ${
            showLabelsOverride || currentZoom >= 6
              ? 'bg-slate-900 text-white border-slate-900'
              : 'bg-white/95 text-slate-700 border-slate-200 hover:bg-slate-50'
          }`}
          title="Alternar rótulos das instalações no plano geral"
        >
          <Tag className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Rótulos</span>
        </button>

        <button
          type="button"
          onClick={onResetView}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-white/95 text-slate-700 border border-slate-200 hover:bg-slate-50 shadow-xs transition-colors whitespace-nowrap shrink-0"
          title="Centralizar plano geral do Brasil"
        >
          <Compass className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
          <span>Plano Geral</span>
        </button>
      </div>

      {/* Active Isolation Floating Notice */}
      {hasActiveIsolation && (
        <div className="absolute top-3 left-3 z-[500] flex items-center gap-3 bg-slate-900 text-white px-3.5 py-2 rounded-lg shadow-sm border border-slate-700 text-xs">
          <span>
            Sub-rede conectada isolada ({connectedPipelineIds.size} dutos ·{' '}
            {connectedNodeIds.size} nós)
          </span>
          <button
            type="button"
            onClick={onToggleIsolate}
            className="text-sky-300 hover:text-white font-medium underline underline-offset-2 whitespace-nowrap"
          >
            Exibir toda a malha
          </button>
          <button
            type="button"
            onClick={onClearSelection}
            className="text-slate-300 hover:text-white whitespace-nowrap"
          >
            Limpar
          </button>
        </div>
      )}

      {/* Bottom-left Cartographic Legend */}
      <div className="absolute bottom-4 left-3 z-[500] max-w-[290px] bg-white/95 backdrop-blur-xs border border-slate-200 rounded-lg shadow-xs">
        <button
          type="button"
          onClick={() => setLegendExpanded((prev) => !prev)}
          className="w-full flex items-center justify-between gap-4 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 rounded-lg transition-colors"
        >
          <span>Legenda da Rede</span>
          {legendExpanded ? (
            <Minimize2 className="w-3.5 h-3.5 text-slate-500" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5 text-slate-500" />
          )}
        </button>

        {legendExpanded && (
          <div className="px-3 pb-3 pt-1 border-t border-slate-100 space-y-2.5 text-xs">
            <div className="space-y-1.5">
              <div className="text-[11px] font-medium text-slate-500">
                Dutos Troncos
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <span
                  className="inline-block w-6 h-1 rounded-full shrink-0"
                  style={{
                    backgroundColor: PIPELINE_KIND_META.gasoduto.color,
                    backgroundImage:
                      'repeating-linear-gradient(90deg, transparent 0 6px, #fff 6px 9px)',
                  }}
                />
                <span>Gasodutos (Gás Natural)</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <span
                  className="inline-block w-6 h-1 rounded-full shrink-0"
                  style={{
                    backgroundColor: '#4F46E5',
                    backgroundImage:
                      'repeating-linear-gradient(90deg, transparent 0 6px, #E0E7FF 6px 9px)',
                  }}
                />
                <span>Conexões Internacionais & GNL</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <span
                  className="inline-block w-6 h-1 rounded-full shrink-0"
                  style={{
                    backgroundColor: '#0F766E',
                    backgroundImage:
                      'repeating-linear-gradient(90deg, transparent 0 5px, #FEF08A 5px 8px)',
                  }}
                />
                <span>Gasodutos SEAP (Implantação)</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <span
                  className="inline-block w-6 h-1 rounded-full shrink-0"
                  style={{ backgroundColor: PIPELINE_KIND_META.oleoduto.color }}
                />
                <span>Oleodutos (Óleo & Derivados)</span>
              </div>
              <div className="flex items-center gap-2 text-slate-700">
                <span
                  className="inline-block w-6 h-1 rounded-full shrink-0"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(90deg, #334155 0 4px, transparent 4px 7px)',
                  }}
                />
                <span>Suprimento Térmico (Carvão / Óleo / GNL)</span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 space-y-1.5">
              <div className="text-[11px] font-medium text-slate-500">
                Infraestrutura Conectada
              </div>
              {(
                Object.keys(FACILITY_TYPE_META) as FacilityType[]
              ).map((type) => {
                const meta = FACILITY_TYPE_META[type];
                return (
                  <div
                    key={type}
                    className="flex items-center gap-2 text-slate-700"
                  >
                    <span
                      className="inline-flex items-center justify-center w-5 h-5 rounded text-white shrink-0"
                      style={{ backgroundColor: meta.color }}
                    >
                      <FacilityGlyph type={type} size={11} />
                    </span>
                    <span className="truncate">{meta.label}</span>
                  </div>
                );
              })}
              <div className="flex items-center gap-2 text-slate-700">
                <span className="inline-flex items-center justify-center w-5 h-5 rounded bg-slate-800 border border-red-400 text-white shrink-0">
                  <FacilityGlyph type="termeletrica" size={11} />
                </span>
                <span className="truncate">Termelétrica a Carvão</span>
              </div>
            </div>

            <p className="pt-2 border-t border-slate-100 text-[11px] leading-relaxed text-slate-500">
              Contornos: IBGE (dados abertos). Mapa vetorial offline — sem
              tiles, satélite ou serviços externos.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
