import React, { useState } from 'react';
import { ArrowUpRight, Box, MapPin } from 'lucide-react';
import {
  CORRIDOR_DEFINITIONS,
  FACILITY_TYPE_META,
  PIPELINE_KIND_META,
  resolveOperatorScope,
} from '../data/brazilEnergyNetwork';
import {
  CorridorId,
  FacilityType,
  InfrastructureNode,
  PipelineSegment,
} from '../types/network';
import { FacilityGlyph } from './FacilityGlyph';

interface AssetTableViewProps {
  pipelines: PipelineSegment[];
  nodes: InfrastructureNode[];
  onLocateNode: (node: InfrastructureNode) => void;
  onLocatePipeline: (pipeline: PipelineSegment) => void;
  onOpen3D?: (node: InfrastructureNode) => void;
  onResetFilters: () => void;
}

export const AssetTableView: React.FC<AssetTableViewProps> = ({
  pipelines,
  nodes,
  onLocateNode,
  onLocatePipeline,
  onOpen3D,
  onResetFilters,
}) => {
  const [tab, setTab] = useState<'nodes' | 'pipelines'>('nodes');

  return (
    <div className="h-full w-full overflow-y-auto gis-scroll bg-slate-50 p-6">
      <div className="max-w-6xl mx-auto space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">
              Diretório Técnico da Malha Nacional
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Inventário filtrado de dutos tronco e unidades integradas à rede
              brasileira. Clique em qualquer linha para ver o ativo no mapa.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
            <button
              type="button"
              onClick={() => setTab('nodes')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'nodes'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Infraestrutura ({nodes.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('pipelines')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'pipelines'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Dutos de Gás e Óleo ({pipelines.length})
            </button>
          </div>
        </div>

        {tab === 'nodes' ? (
          nodes.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
              <p className="text-sm font-medium text-slate-800">
                Nenhuma unidade encontrada para os filtros ativos.
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Ajuste os filtros regionais ou tipos de infraestrutura na barra
                lateral.
              </p>
              <button
                type="button"
                onClick={onResetFilters}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
              >
                Restaurar filtros
              </button>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                      <th className="py-2.5 px-4">Instalação</th>
                      <th className="py-2.5 px-4">Tipo</th>
                      <th className="py-2.5 px-4">Região / UF</th>
                      <th className="py-2.5 px-4">Operadora</th>
                      <th className="py-2.5 px-4 text-right">Capacidade</th>
                      <th className="py-2.5 px-4 text-right">Conexões</th>
                      <th className="py-2.5 px-4 text-right sticky right-0 bg-slate-50 shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.25)]">Mapa</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {nodes.map((node) => {
                      const meta = FACILITY_TYPE_META[node.type];
                      return (
                        <tr
                          key={node.id}
                          onClick={() => onLocateNode(node)}
                          className="hover:bg-sky-50 cursor-pointer transition-colors"
                          title={`Ver ${node.name} no mapa`}
                        >
                          <td className="py-2.5 px-4 font-medium text-slate-900">
                            <div className="text-sky-800 underline decoration-sky-300 underline-offset-2">{node.name}</div>
                            <div className="text-[11px] text-slate-500 font-normal">
                              {node.municipality}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className="w-4 h-4 rounded inline-flex items-center justify-center text-white shrink-0"
                                style={{
                                  backgroundColor:
                                    node.type === 'termeletrica' &&
                                    node.thermalFuel === 'Carvão Mineral'
                                      ? '#1E293B'
                                      : meta.color,
                                }}
                              >
                                <FacilityGlyph type={node.type} size={10} />
                              </span>
                              <span>{meta.label}</span>
                            </span>
                            {node.thermalFuel && (
                              <div className="text-[11px] text-slate-500 pl-6">
                                {node.thermalFuel}
                              </div>
                            )}
                            {node.thermalSupply && (
                              <div className="text-[11px] text-sky-800 pl-6 max-w-[240px] truncate" title={node.thermalSupply.primarySource}>
                                {node.thermalSupply.primarySource}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-slate-700 whitespace-nowrap">
                            {node.region} ·{' '}
                            <span className="font-mono">{node.state}</span>
                          </td>
                          <td className="py-2.5 px-4 text-slate-600">
                            <div>{node.operator}</div>
                            <div className="text-[11px] text-slate-400">
                              {resolveOperatorScope(
                                node.operator,
                                node.operatorScope,
                                node.region
                              ) === 'NaoPetrobras'
                                ? 'Não-Petrobras'
                                : resolveOperatorScope(
                                      node.operator,
                                      node.operatorScope,
                                      node.region
                                    ) === 'Internacional'
                                  ? 'Internacional'
                                  : 'Petrobras'}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-slate-800 whitespace-nowrap">
                            {node.capacityLabel}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono text-slate-600 whitespace-nowrap">
                            {node.connectedPipelineIds.length}d /{' '}
                            {node.connectedNodeIds.length}n
                          </td>
                          <td className="py-2.5 px-4 text-right whitespace-nowrap sticky right-0 bg-white shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.25)]">
                            <div className="inline-flex items-center gap-3">
                              {node.type === 'plataforma_offshore' && onOpen3D && (
                                <button
                                  type="button"
                                  onClick={(e) => { e.stopPropagation(); onOpen3D(node); }}
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900"
                                >
                                  <Box className="w-3.5 h-3.5" />
                                  <span>3D</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onLocateNode(node)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:text-sky-900"
                              >
                                <MapPin className="w-3.5 h-3.5" />
                                <span>Ver no mapa</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )
        ) : pipelines.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
            <p className="text-sm font-medium text-slate-800">
              Nenhum duto encontrado para os filtros ativos.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
            >
              Restaurar filtros
            </button>
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                    <th className="py-2.5 px-4">Duto / Tronco</th>
                    <th className="py-2.5 px-4">Modal</th>
                    <th className="py-2.5 px-4">Regiões / UFs</th>
                    <th className="py-2.5 px-4">Operadora</th>
                    <th className="py-2.5 px-4 text-right">Extensão</th>
                    <th className="py-2.5 px-4 text-right">Diâmetro</th>
                    <th className="py-2.5 px-4 text-right">Capacidade</th>
                    <th className="py-2.5 px-4 text-right sticky right-0 bg-slate-50 shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.25)]">Mapa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {pipelines.map((p) => {
                    const meta = PIPELINE_KIND_META[p.kind];
                    return (
                      <tr
                        key={p.id}
                        onClick={() => onLocatePipeline(p)}
                        className="hover:bg-sky-50 cursor-pointer transition-colors"
                        title={`Traçar ${p.name} no mapa`}
                      >
                        <td className="py-2.5 px-4 font-medium text-slate-900">
                          <div className="text-sky-800 underline decoration-sky-300 underline-offset-2">{p.name}</div>
                          <div className="text-[11px] font-mono text-slate-500">
                            {p.code}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 whitespace-nowrap text-slate-700">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: meta.color }}
                            />
                            <span>{meta.label}</span>
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-700">
                          {p.regions.join(', ')} ·{' '}
                          <span className="font-mono text-slate-600">
                            {p.states.join('/')}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-slate-600">
                          {p.operator}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-slate-900 whitespace-nowrap">
                          {p.lengthKm.toLocaleString('pt-BR')} km
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-slate-700 whitespace-nowrap">
                          {p.diameterInches}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-slate-800 whitespace-nowrap">
                          {p.capacityLabel}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap sticky right-0 bg-white shadow-[-8px_0_8px_-8px_rgba(15,23,42,0.25)]">
                          <button
                            type="button"
                            onClick={() => onLocatePipeline(p)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-sky-700 hover:text-sky-900"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            <span>Traçar</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface CorridorsOverviewProps {
  allPipelines: PipelineSegment[];
  allNodes: InfrastructureNode[];
  onSelectCorridorOnMap: (corridorId: CorridorId) => void;
}

export const CorridorsOverview: React.FC<CorridorsOverviewProps> = ({
  allPipelines,
  allNodes,
  onSelectCorridorOnMap,
}) => {
  const corridors = CORRIDOR_DEFINITIONS.filter((c) => c.id !== 'all');

  return (
    <div className="h-full w-full overflow-y-auto gis-scroll bg-slate-50 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">
            Corredores e Sistemas Integrados do Brasil
          </h1>
          <p className="text-sm text-slate-600 mt-0.5 max-w-3xl">
            Estrutura topológica dos grandes eixos que conectam produção,
            refino, compressão, geração termelétrica e terminais portuários.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {corridors.map((corridor) => {
            const cNodes = allNodes.filter((n) =>
              n.corridorIds.includes(corridor.id as Exclude<CorridorId, 'all'>)
            );
            const cPipelines =
              corridor.id === 'parque-termeletrico'
                ? (() => {
                    const pipeIds = new Set(
                      cNodes.flatMap((n) => n.connectedPipelineIds)
                    );
                    return allPipelines.filter((p) => pipeIds.has(p.id));
                  })()
                : allPipelines.filter((p) => p.corridorId === corridor.id);
            const totalKm = cPipelines.reduce((acc, p) => acc + p.lengthKm, 0);

            const typeBreakdown = (
              Object.keys(FACILITY_TYPE_META) as FacilityType[]
            )
              .map((type) => ({
                type,
                label: FACILITY_TYPE_META[type].pluralLabel,
                count: cNodes.filter((n) => n.type === type).length,
              }))
              .filter((x) => x.count > 0);

            return (
              <div
                key={corridor.id}
                className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
                    <span>{corridor.regions.join(' · ')}</span>
                    <span className="font-mono font-medium text-slate-700">
                      {totalKm.toLocaleString('pt-BR')} km
                    </span>
                  </div>
                  <h2 className="mt-1 text-base font-semibold text-slate-900">
                    {corridor.label}
                  </h2>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                    {corridor.description}
                  </p>

                  <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-xs">
                    {typeBreakdown.map((item) => (
                      <div
                        key={item.type}
                        className="flex items-center justify-between text-slate-700 pr-2"
                      >
                        <span className="truncate">{item.label}</span>
                        <span className="font-mono font-semibold text-slate-900 ml-2">
                          {item.count}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                  <span className="text-xs text-slate-500 font-mono">
                    {cPipelines.length} dutos · {cNodes.length} unidades
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectCorridorOnMap(corridor.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors"
                  >
                    <span>Visualizar no Mapa</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
