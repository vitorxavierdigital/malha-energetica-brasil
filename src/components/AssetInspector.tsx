import React from 'react';
import {
  ArrowUpRight,
  Box,
  GitFork,
  MapPin,
  Network,
  X,
} from 'lucide-react';
import {
  FACILITY_TYPE_META,
  PIPELINE_KIND_META,
  resolveOperatorScope,
} from '../data/brazilEnergyNetwork';
import { InfrastructureNode, PipelineSegment } from '../types/network';
import { FacilityGlyph } from './FacilityGlyph';

interface AssetInspectorProps {
  selectedNode: InfrastructureNode | null;
  selectedPipeline: PipelineSegment | null;
  allNodes: InfrastructureNode[];
  allPipelines: PipelineSegment[];
  isolateConnected: boolean;
  onToggleIsolate: () => void;
  onSelectNode: (node: InfrastructureNode) => void;
  onSelectPipeline: (pipeline: PipelineSegment) => void;
  onOpen3D?: (node: InfrastructureNode) => void;
  onClose: () => void;
}

export const AssetInspector: React.FC<AssetInspectorProps> = ({
  selectedNode,
  selectedPipeline,
  allNodes,
  allPipelines,
  isolateConnected,
  onToggleIsolate,
  onSelectNode,
  onSelectPipeline,
  onOpen3D,
  onClose,
}) => {
  if (!selectedNode && !selectedPipeline) return null;

  if (selectedNode) {
    const meta = FACILITY_TYPE_META[selectedNode.type];
    const scope = resolveOperatorScope(
      selectedNode.operator,
      selectedNode.operatorScope,
      selectedNode.region
    );
    const scopeLabel =
      scope === 'NaoPetrobras'
        ? 'Operação Não-Petrobras'
        : scope === 'Internacional'
          ? 'Sistema Internacional'
          : 'Sistema Petrobras';
    const connectedPipelines = allPipelines.filter((p) =>
      selectedNode.connectedPipelineIds.includes(p.id)
    );
    const connectedNodes = allNodes.filter((n) =>
      selectedNode.connectedNodeIds.includes(n.id)
    );

    return (
      <aside className="w-full sm:w-[360px] shrink-0 h-full bg-white border-l border-slate-200 flex flex-col overflow-hidden">
        <div className="px-4 py-3.5 border-b border-slate-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span
                className="inline-flex items-center justify-center w-5 h-5 rounded text-white shrink-0"
                style={{ backgroundColor: meta.color }}
              >
                <FacilityGlyph type={selectedNode.type} size={12} />
              </span>
              <span className="truncate font-medium text-slate-700">
                {meta.label}
              </span>
              <span aria-hidden="true">·</span>
              <span>{selectedNode.region}</span>
            </div>
            <h2 className="mt-1.5 text-base font-semibold text-slate-900 leading-snug">
              {selectedNode.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors shrink-0"
            aria-label="Fechar painel de detalhes"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto gis-scroll p-4 space-y-5">
          {/* Topology Isolation CTA */}
          <button
            type="button"
            onClick={onToggleIsolate}
            className={`w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
              isolateConnected
                ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
                : 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100'
            }`}
          >
            <Network className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {isolateConnected
                ? 'Mostrando apenas infraestrutura conectada'
                : 'Isolar infraestrutura conectada no mapa'}
            </span>
          </button>

          {selectedNode.type === 'plataforma_offshore' && onOpen3D && (
            <button
              type="button"
              onClick={() => onOpen3D(selectedNode)}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 text-xs font-semibold rounded-lg bg-teal-700 text-white hover:bg-teal-800 transition-colors"
            >
              <Box className="w-4 h-4" aria-hidden="true" />
              <span>Inspecionar Plataforma em 3D</span>
            </button>
          )}

          {/* Key Specs */}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 py-3 border-y border-slate-100 text-xs">
            <div>
              <dt className="text-slate-500">Município / UF</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {selectedNode.municipality}, {selectedNode.state}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Operadora</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {selectedNode.operator}
              </dd>
              <dd className="text-[11px] text-slate-500">{scopeLabel}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Capacidade Nominal</dt>
              <dd className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                {selectedNode.capacityLabel}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Produto / Matriz</dt>
              <dd className="mt-0.5 font-medium text-slate-900">
                {selectedNode.fuelOrProduct}
              </dd>
              {selectedNode.thermalFuel && (
                <dd className="text-[11px] text-slate-500">
                  Fonte: {selectedNode.thermalFuel}
                </dd>
              )}
            </div>
            <div className="col-span-2">
              <dt className="text-slate-500">Coordenadas aproximadas</dt>
              <dd className="mt-0.5 font-mono text-slate-700 tabular-nums">
                {selectedNode.position.lat.toFixed(3)},{' '}
                {selectedNode.position.lng.toFixed(3)}
              </dd>
            </div>
          </dl>

          {(selectedNode.functionLabel || selectedNode.status || selectedNode.sourceId) && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1.5 text-[11px]">
              <div className="font-semibold text-slate-800 text-xs">Categoria, situação e fonte</div>
              <div><span className="text-slate-500">Categoria: </span><span className="font-medium text-slate-900">{meta.label}</span></div>
              {selectedNode.functionLabel && <div><span className="text-slate-500">Função: </span><span className="text-slate-800">{selectedNode.functionLabel}</span></div>}
              {selectedNode.status && <div><span className="text-slate-500">Situação: </span><span className="font-medium text-slate-900">{selectedNode.status}</span></div>}
              {selectedNode.sourceId && <div><span className="text-slate-500">ID/autorização: </span><span className="text-slate-800">{selectedNode.sourceId}</span></div>}
              {selectedNode.baseDate && <div><span className="text-slate-500">Data-base: </span><span className="text-slate-800">{selectedNode.baseDate}</span></div>}
              {selectedNode.sourceUrl && (
                <a href={selectedNode.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-sky-700 hover:text-sky-900">
                  Fonte oficial <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                </a>
              )}
            </div>
          )}

          {selectedNode.offshoreSpec && (
            <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2 text-xs">
              <div className="font-semibold text-slate-800">
                Engenharia Offshore & Submarina
              </div>
              <div className="grid grid-cols-1 gap-1.5 text-[11px]">
                <div>
                  <span className="text-slate-500">Bacia / Lâmina d&apos;água: </span>
                  <span className="font-medium text-slate-900">
                    {selectedNode.offshoreSpec.basin} ·{' '}
                    {selectedNode.offshoreSpec.waterDepthM}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Escoamento: </span>
                  <span className="font-medium text-teal-800">
                    {selectedNode.offshoreSpec.offloadingMethod}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500">Unidades: </span>
                  <span className="text-slate-800">
                    {selectedNode.offshoreSpec.platforms.join(', ')}
                  </span>
                </div>
                <div className="text-slate-600 leading-relaxed pt-1 border-t border-slate-200">
                  {selectedNode.offshoreSpec.subseaDetails}
                </div>
                {selectedNode.type === 'plataforma_offshore' && (
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Neste atlas, as plataformas aparecem como agrupamentos de
                    escoamento ligados aos dutos. O cadastro completo de
                    unidades — 79 em operação na lista da ANP (nov/2026),
                    incluindo outras operadoras — está no Atlântico Offshore.
                  </p>
                )}
                <a
                  href="https://atlantico-offshore.pages.dev/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-teal-800 hover:text-teal-950 pt-1"
                >
                  Fichas individuais no Atlântico Offshore
                  <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                </a>
              </div>
            </div>
          )}

          {selectedNode.internationalSpec && (
            <div className="bg-indigo-50/70 border border-indigo-200 rounded-lg p-3 space-y-2 text-xs">
              <div className="font-semibold text-indigo-950">
                {selectedNode.internationalSpec.flowRole}
              </div>
              <div className="text-[11px] text-indigo-900 font-medium">
                {selectedNode.internationalSpec.country}
              </div>
              <ul className="space-y-1 text-[11px] text-slate-700 pt-1 border-t border-indigo-200/70">
                {selectedNode.internationalSpec.routesOrMarkets.map(
                  (route) => (
                    <li key={route}>· {route}</li>
                  )
                )}
              </ul>
            </div>
          )}

          {selectedNode.thermalSupply && (
            <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-3 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-amber-950">
                  Forma de Alimentação & Suprimento
                </span>
              </div>
              <div className="space-y-1.5 text-[11px]">
                <div>
                  <span className="text-slate-600">Modal: </span>
                  <span className="font-semibold text-slate-900">
                    {selectedNode.thermalSupply.mode}
                  </span>
                </div>
                <div>
                  <span className="text-slate-600">Origem / Malha: </span>
                  <span className="font-medium text-sky-900">
                    {selectedNode.thermalSupply.primarySource}
                  </span>
                </div>
                {selectedNode.thermalSupply.logisticsLabel && (
                  <div>
                    <span className="text-slate-600">Rota no mapa: </span>
                    <span className="font-medium text-slate-800">
                      {selectedNode.thermalSupply.logisticsLabel}
                    </span>
                  </div>
                )}
                <div className="text-slate-700 leading-relaxed pt-1 border-t border-amber-200/70">
                  {selectedNode.thermalSupply.interconnectionNote}
                </div>
              </div>
            </div>
          )}

          <p className="text-xs text-slate-600 leading-relaxed">
            {selectedNode.description}
          </p>

          {/* Connected Pipelines */}
          <div>
            <h3 className="text-xs font-semibold text-slate-800 mb-2 flex items-center gap-1.5">
              <GitFork className="w-3.5 h-3.5 text-slate-500" />
              <span>Dutos Conectados ({connectedPipelines.length})</span>
            </h3>
            <div className="space-y-1.5">
              {connectedPipelines.length === 0 && selectedNode.thermalSupply && (
                <div className="px-3 py-2 text-[11px] text-slate-600 bg-slate-50 border border-slate-200 rounded-lg">
                  Usina sem ligação direta a gasodutos — alimentação realizada via{' '}
                  <span className="font-medium text-slate-800">
                    {selectedNode.thermalSupply.mode}
                  </span>
                  .
                </div>
              )}
              {connectedPipelines.map((p) => {
                const pMeta = PIPELINE_KIND_META[p.kind];
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectPipeline(p)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: pMeta.color }}
                        />
                        <span>{pMeta.label}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{p.lengthKm} km</span>
                      </div>
                      <div className="text-xs font-medium text-slate-900 truncate mt-0.5">
                        {p.name}
                      </div>
                    </div>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Connected Nodes */}
          <div>
            <h3 className="text-xs font-semibold text-slate-800 mb-2 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-slate-500" />
              <span>Unidades Interligadas ({connectedNodes.length})</span>
            </h3>
            <div className="space-y-1.5">
              {connectedNodes.map((n) => {
                const nMeta = FACILITY_TYPE_META[n.type];
                return (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => onSelectNode(n)}
                    className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-5 h-5 rounded flex items-center justify-center text-white shrink-0"
                        style={{ backgroundColor: nMeta.color }}
                      >
                        <FacilityGlyph type={n.type} size={11} />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-slate-900 truncate">
                          {n.shortName}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {nMeta.label} · {n.state}
                        </div>
                      </div>
                    </div>
                    <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </aside>
    );
  }

  // Pipeline Inspector
  if (!selectedPipeline) return null;
  const pMeta = PIPELINE_KIND_META[selectedPipeline.kind];
  const connectedNodes = allNodes.filter((n) =>
    selectedPipeline.connectedNodeIds.includes(n.id)
  );

  return (
    <aside className="w-full sm:w-[360px] shrink-0 h-full bg-white border-l border-slate-200 flex flex-col overflow-hidden">
      <div className="px-4 py-3.5 border-b border-slate-200 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span
              className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: pMeta.color }}
            />
            <span className="font-medium text-slate-700">{pMeta.label}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{selectedPipeline.code}</span>
            <span aria-hidden="true">·</span>
            <span>{selectedPipeline.status}</span>
          </div>
          <h2 className="mt-1.5 text-base font-semibold text-slate-900 leading-snug">
            {selectedPipeline.name}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors shrink-0"
          aria-label="Fechar painel de detalhes"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto gis-scroll p-4 space-y-5">
        <button
          type="button"
          onClick={onToggleIsolate}
          className={`w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
            isolateConnected
              ? 'bg-slate-900 text-white border-slate-900 hover:bg-slate-800'
              : 'bg-sky-50 text-sky-900 border-sky-200 hover:bg-sky-100'
          }`}
        >
          <Network className="w-3.5 h-3.5" aria-hidden="true" />
          <span>
            {isolateConnected
              ? 'Mostrando apenas unidades deste duto'
              : 'Isolar infraestrutura conectada ao duto'}
          </span>
        </button>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 py-3 border-y border-slate-100 text-xs">
          <div>
            <dt className="text-slate-500">Operadora</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {selectedPipeline.operator}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Extensão</dt>
            <dd className="mt-0.5 font-mono font-medium text-slate-900">
              {selectedPipeline.lengthKm.toLocaleString('pt-BR')} km
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Diâmetro</dt>
            <dd className="mt-0.5 font-mono font-medium text-slate-900">
              {selectedPipeline.diameterInches}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Capacidade</dt>
            <dd className="mt-0.5 font-mono font-medium text-slate-900">
              {selectedPipeline.capacityLabel}
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-slate-500">Regiões & Estados</dt>
            <dd className="mt-0.5 font-medium text-slate-900">
              {selectedPipeline.regions.join(', ')} ·{' '}
              <span className="font-mono text-slate-700">
                {selectedPipeline.states.join(' / ')}
              </span>
            </dd>
          </div>
        </dl>

        {selectedPipeline.internationalCorridor && (
          <div className="bg-indigo-50/70 border border-indigo-200 rounded-lg p-3 space-y-1.5 text-xs">
            <div className="font-semibold text-indigo-950">
              Corredor Transfronteiriço / Internacional
            </div>
            <div className="text-[11px] text-slate-700">
              <span className="font-medium text-slate-900">Origem: </span>
              {selectedPipeline.internationalCorridor.origin}
            </div>
            <div className="text-[11px] text-slate-700">
              <span className="font-medium text-slate-900">Destino: </span>
              {selectedPipeline.internationalCorridor.destination}
            </div>
          </div>
        )}

        {(selectedPipeline.pipelineClass || selectedPipeline.connectionNote || selectedPipeline.sourceId) && (
          <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-3 space-y-1.5 text-[11px]">
            <div className="font-semibold text-amber-950 text-xs">Classe, conexão e fonte</div>
            {selectedPipeline.pipelineClass && (
              <div>
                <span className="text-slate-500">Classe: </span>
                <span className="font-medium text-slate-900">
                  {{
                    transporte: 'Transporte',
                    transferencia: 'Transferência',
                    escoamento: 'Escoamento',
                    ilustrativa: 'Ligação ilustrativa/conceitual',
                    misto: 'Misto (transporte/transferência)',
                  }[selectedPipeline.pipelineClass]}
                </span>
                {selectedPipeline.classificationStatus && (
                  <span className="text-slate-600">
                    {' '}· {{
                      confirmada: 'classificação confirmada',
                      parcial: 'classificação parcial/agregado',
                      nao_confirmada: 'classificação não confirmada',
                    }[selectedPipeline.classificationStatus]}
                  </span>
                )}
              </div>
            )}
            {selectedPipeline.officialIdentification && (
              <div><span className="text-slate-500">Identificação oficial: </span><span className="text-slate-800">{selectedPipeline.officialIdentification}</span></div>
            )}
            {selectedPipeline.connectionNote && <div className="text-slate-700 leading-relaxed">{selectedPipeline.connectionNote}</div>}
            {selectedPipeline.sourceId && <div><span className="text-slate-500">ID/autorização: </span><span className="text-slate-800">{selectedPipeline.sourceId}</span></div>}
            {selectedPipeline.baseDate && <div><span className="text-slate-500">Data-base: </span><span className="text-slate-800">{selectedPipeline.baseDate}</span></div>}
            {selectedPipeline.sourceUrl && (
              <a href={selectedPipeline.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-sky-700 hover:text-sky-900">
                Fonte oficial <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
              </a>
            )}
          </div>
        )}

        <p className="text-xs text-slate-600 leading-relaxed">
          {selectedPipeline.description}
        </p>

        <div>
          <h3 className="text-xs font-semibold text-slate-800 mb-2">
            Infraestrutura Integrada ao Duto ({connectedNodes.length})
          </h3>
          <div className="space-y-1.5">
            {connectedNodes.map((n) => {
              const nMeta = FACILITY_TYPE_META[n.type];
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => onSelectNode(n)}
                  className="w-full flex items-center justify-between gap-2 px-3 py-2 text-left bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-5 h-5 rounded flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: nMeta.color }}
                    >
                      <FacilityGlyph type={n.type} size={11} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 truncate">
                        {n.name}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {nMeta.label} · {n.municipality}/{n.state}
                      </div>
                    </div>
                  </div>
                  <ArrowUpRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};
