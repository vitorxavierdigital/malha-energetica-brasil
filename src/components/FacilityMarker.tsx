import { renderToStaticMarkup } from 'react-dom/server';
import L from 'leaflet';
import { FACILITY_TYPE_META } from '../data/brazilEnergyNetwork';
import { InfrastructureNode } from '../types/network';
import { FacilityGlyph } from './FacilityGlyph';

export interface FacilityMarkerState {
  isSelected: boolean;
  isHovered: boolean;
  isConnected: boolean;
  isDimmed: boolean;
  showLabel: boolean;
}

export interface FacilityMarkerCallbacks {
  onSelect: (node: InfrastructureNode) => void;
  onHover: (id: string | null) => void;
}

/**
 * Marcador Leaflet (L.divIcon) que reaproveita o FacilityGlyph.
 *
 * O HTML do ícone é gerado com renderToStaticMarkup a partir do mesmo
 * componente SVG usado no restante da interface, mantendo forma, cor e
 * rótulo por tipo de instalação. Os estados (selecionado / hover /
 * conectado / esmaecido) são classes CSS definidas em src/index.css.
 *
 * Leaflet usa [latitude, longitude] — o cadastro já está nesse formato.
 */
export function createFacilityMarker(
  node: InfrastructureNode,
  state: FacilityMarkerState,
  callbacks: FacilityMarkerCallbacks
): L.Marker {
  const meta = FACILITY_TYPE_META[node.type];
  const isCoalThermal =
    node.type === 'termeletrica' && node.thermalFuel === 'Carvão Mineral';
  const { isSelected, isHovered, isConnected, isDimmed, showLabel } = state;

  const glyphHtml = renderToStaticMarkup(
    <FacilityGlyph type={node.type} size={14} />
  );

  const stateClasses = [
    isSelected ? 'facility-marker--selected' : '',
    isHovered ? 'facility-marker--hovered' : '',
    isConnected ? 'facility-marker--connected' : '',
    isDimmed ? 'facility-marker--dimmed' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const showTextLabel =
    (showLabel || isSelected || isHovered || isConnected) && !isDimmed;

  const html = `
    <div class="facility-marker ${stateClasses}">
      <div class="facility-marker__icon facility-marker__icon--${node.type}" style="background-color: ${isCoalThermal ? '#1E293B' : meta.color};${isCoalThermal ? ' border-color: #f87171;' : ''}">${glyphHtml}</div>
      ${
        showTextLabel
          ? `<div class="facility-marker__label">${node.shortName}</div>`
          : ''
      }
    </div>
  `;

  const zIndexOffset = isSelected
    ? 1200
    : isHovered
      ? 1100
      : isConnected
        ? 850
        : 100;

  const marker = L.marker([node.position.lat, node.position.lng], {
    icon: L.divIcon({
      html,
      className: 'facility-div-icon',
      iconSize: [28, 44],
      iconAnchor: [14, 14],
    }),
    title: `${node.name} (${meta.label})`,
    zIndexOffset,
    keyboard: true,
    riseOnHover: true,
  });

  marker.on('click', () => callbacks.onSelect(node));
  marker.on('mouseover', () => callbacks.onHover(node.id));
  marker.on('mouseout', () => callbacks.onHover(null));

  return marker;
}
