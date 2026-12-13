import React from 'react';
import { RotateCcw, Search, X } from 'lucide-react';
import {
  BRAZIL_REGIONS,
  CORRIDOR_DEFINITIONS,
  FACILITY_TYPE_META,
  PIPELINE_KIND_META,
} from '../data/brazilEnergyNetwork';
import {
  BrazilRegion,
  CorridorId,
  FacilityType,
  OperatorFilter,
  PipelineClassFilter,
  PipelineKind,
  ThermalFuelFilter,
} from '../types/network';
import { FacilityGlyph } from './FacilityGlyph';

interface NetworkSidebarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  selectedRegion: BrazilRegion | 'Todas';
  onRegionChange: (region: BrazilRegion | 'Todas') => void;
  activePipelineKinds: Record<PipelineKind, boolean>;
  onTogglePipelineKind: (kind: PipelineKind) => void;
  activeFacilityTypes: Record<FacilityType, boolean>;
  onToggleFacilityType: (type: FacilityType) => void;
  selectedCorridor: CorridorId;
  onCorridorChange: (corridor: CorridorId) => void;
  operatorFilter: OperatorFilter;
  onOperatorFilterChange: (filter: OperatorFilter) => void;
  thermalFuelFilter: ThermalFuelFilter;
  onThermalFuelFilterChange: (filter: ThermalFuelFilter) => void;
  pipelineClassFilter: PipelineClassFilter;
  onPipelineClassFilterChange: (filter: PipelineClassFilter) => void;
  filteredPipelineCount: number;
  filteredPipelineKm: number;
  filteredNodeCount: number;
  facilityCounts: Record<FacilityType, number>;
  pipelineKindKm: Record<PipelineKind, number>;
  onResetFilters: () => void;
}

export const NetworkSidebar: React.FC<NetworkSidebarProps> = ({
  searchQuery,
  onSearchChange,
  selectedRegion,
  onRegionChange,
  activePipelineKinds,
  onTogglePipelineKind,
  activeFacilityTypes,
  onToggleFacilityType,
  selectedCorridor,
  onCorridorChange,
  operatorFilter,
  onOperatorFilterChange,
  thermalFuelFilter,
  onThermalFuelFilterChange,
  pipelineClassFilter,
  onPipelineClassFilterChange,
  filteredPipelineCount,
  filteredPipelineKm,
  filteredNodeCount,
  facilityCounts,
  pipelineKindKm,
  onResetFilters,
}) => {
  const hasCustomFilter =
    searchQuery.trim() !== '' ||
    selectedRegion !== 'Todas' ||
    selectedCorridor !== 'all' ||
    operatorFilter !== 'Todos' ||
    thermalFuelFilter !== 'Todos' ||
    pipelineClassFilter !== 'Todas' ||
    !activePipelineKinds.gasoduto ||
    !activePipelineKinds.oleoduto ||
    Object.values(activeFacilityTypes).some((v) => !v);

  return (
    <aside className="w-full lg:w-[340px] shrink-0 h-full bg-white border-r border-slate-200 flex flex-col overflow-hidden">
      {/* Summary Metric Strip */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70">
        <div className="grid grid-cols-3 divide-x divide-slate-200 text-center">
          <div className="pr-2">
            <div className="text-[11px] text-slate-500">Dutos</div>
            <div className="text-base font-semibold font-mono text-slate-900">
              {filteredPipelineCount}
            </div>
          </div>
          <div className="px-2">
            <div className="text-[11px] text-slate-500">Extensão</div>
            <div className="text-base font-semibold font-mono text-slate-900">
              {filteredPipelineKm.toLocaleString('pt-BR')} km
            </div>
          </div>
          <div className="pl-2">
            <div className="text-[11px] text-slate-500">Unidades</div>
            <div className="text-base font-semibold font-mono text-slate-900">
              {filteredNodeCount}
            </div>
          </div>
        </div>
      </div>

      {/* Corredor ativo: chip visível no topo, para o recorte não passar
          despercebido quando região/operadora estão em "Todas" */}
      {selectedCorridor !== 'all' && (
        <div className="px-4 py-2.5 border-b border-sky-200 bg-sky-50 flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-sky-900 leading-snug">
            Corredor ativo:{' '}
            <span className="font-semibold">
              {
                CORRIDOR_DEFINITIONS.find((c) => c.id === selectedCorridor)
                  ?.label
              }
            </span>
          </span>
          <button
            type="button"
            onClick={() => onCorridorChange('all')}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-sky-800 bg-white border border-sky-300 rounded-md hover:bg-sky-100 transition-colors shrink-0"
            aria-label="Limpar filtro de corredor"
          >
            <X className="w-3 h-3" aria-hidden="true" />
            Limpar
          </button>
        </div>
      )}

      {/* Scrollable Filter Controls */}
      <div className="flex-1 overflow-y-auto gis-scroll p-4 space-y-5">
        {/* Search */}
        <div>
          <label
            htmlFor="network-search"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Buscar ativo ou município
          </label>
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="network-search"
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Ex.: GASBOL, REPLAN, Suape, AM..."
              className="w-full pl-9 pr-8 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                aria-label="Limpar busca"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Region Filter */}
        <div className="pt-4 border-t border-slate-100">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-700">
              Região & Conexões Internacionais
            </span>
            {selectedRegion !== 'Todas' && (
              <button
                type="button"
                onClick={() => onRegionChange('Todas')}
                className="text-[11px] font-medium text-sky-700 hover:text-sky-900"
              >
                Todas
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onRegionChange('Todas')}
              className={`col-span-2 px-3 py-2 text-xs font-medium rounded-md border text-left transition-colors whitespace-nowrap ${
                selectedRegion === 'Todas'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Todas as Regiões (Brasil + Internacional)
            </button>
            {BRAZIL_REGIONS.map((region) => (
              <button
                key={region}
                type="button"
                onClick={() => onRegionChange(region)}
                className={`px-3 py-2 text-xs font-medium rounded-md border text-left transition-colors whitespace-nowrap ${
                  selectedRegion === region
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {region}
              </button>
            ))}
          </div>
        </div>

        {/* Operator Scope Filter (Petrobras vs Non-Petrobras vs International) */}
        <div className="pt-4 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-700 mb-2">
            Operadora / Controle
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'Todos', label: 'Todas Operadoras' },
                { id: 'NaoPetrobras', label: 'Não-Petrobras' },
                { id: 'Petrobras', label: 'Petrobras' },
                { id: 'Internacional', label: 'Internacional' },
              ] as { id: OperatorFilter; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onOperatorFilterChange(opt.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md border text-left transition-colors whitespace-nowrap ${
                  operatorFilter === opt.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Thermal Fuel Filter (Coal, Gas, Oil) */}
        <div className="pt-4 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-700 mb-2">
            Matriz das Termelétricas
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'Todos', label: 'Todas Térmicas' },
                { id: 'Carvão Mineral', label: 'Carvão Mineral' },
                { id: 'Gás Natural / GNL', label: 'Gás Natural / GNL' },
                { id: 'Óleo Combustível / Diesel', label: 'Óleo / Diesel' },
              ] as { id: ThermalFuelFilter; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onThermalFuelFilterChange(opt.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md border text-left transition-colors whitespace-nowrap ${
                  thermalFuelFilter === opt.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Pipeline Class Filter (ANP/functional class, incl. illustrative links) */}
        <div className="pt-4 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-700 mb-2">
            Classe do Duto
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'Todas', label: 'Todas as Classes' },
                { id: 'transporte', label: 'Transporte' },
                { id: 'escoamento', label: 'Escoamento' },
                { id: 'transferencia', label: 'Transferência' },
                { id: 'misto', label: 'Misto' },
                { id: 'ilustrativa', label: 'Ilustrativa / Conceitual' },
              ] as { id: PipelineClassFilter; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onPipelineClassFilterChange(opt.id)}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md border text-left transition-colors whitespace-nowrap ${
                  pipelineClassFilter === opt.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
            Classe regulatória/funcional do cadastro; a ficha de cada duto
            indica se a classificação é confirmada, parcial ou não confirmada.
          </p>
        </div>

        {/* Pipeline Modal Filter */}
        <div className="pt-4 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-700 mb-2">
            Tipo de Duto
          </div>
          <div className="space-y-1.5">
            {(['gasoduto', 'oleoduto'] as PipelineKind[]).map((kind) => {
              const meta = PIPELINE_KIND_META[kind];
              const active = activePipelineKinds[kind];
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => onTogglePipelineKind(kind)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition-colors ${
                    active
                      ? 'bg-slate-50 border-slate-300 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-400 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-sm shrink-0 border border-black/10"
                      style={{
                        backgroundColor: active ? meta.color : '#CBD5E1',
                      }}
                    />
                    <span className="text-xs font-medium truncate">
                      {meta.pluralLabel}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono text-slate-500 ml-2 shrink-0">
                    {pipelineKindKm[kind].toLocaleString('pt-BR')} km
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Connected Infrastructure Filter (5 Types) */}
        <div className="pt-4 border-t border-slate-100">
          <div className="text-xs font-semibold text-slate-700 mb-2">
            Infraestrutura Conectada
          </div>
          <div className="space-y-1.5">
            {(Object.keys(FACILITY_TYPE_META) as FacilityType[]).map((type) => {
              const meta = FACILITY_TYPE_META[type];
              const active = activeFacilityTypes[type];
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => onToggleFacilityType(type)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg border text-left transition-colors ${
                    active
                      ? 'bg-slate-50 border-slate-300 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-400 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-5 h-5 rounded flex items-center justify-center text-white shrink-0"
                      style={{
                        backgroundColor: active ? meta.color : '#CBD5E1',
                      }}
                    >
                      <FacilityGlyph type={type} size={12} />
                    </span>
                    <span className="text-xs font-medium truncate">
                      {meta.pluralLabel}
                    </span>
                  </div>
                  <span className="text-xs font-mono text-slate-600 ml-2 shrink-0">
                    {facilityCounts[type]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Integrated Corridor Filter */}
        <div className="pt-4 border-t border-slate-100">
          <label
            htmlFor="corridor-select"
            className="block text-xs font-semibold text-slate-700 mb-1.5"
          >
            Corredor / Sub-rede Integrada
          </label>
          <select
            id="corridor-select"
            value={selectedCorridor}
            onChange={(e) => onCorridorChange(e.target.value as CorridorId)}
            className="w-full px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:border-sky-600 focus:ring-2 focus:ring-sky-600/15"
          >
            {CORRIDOR_DEFINITIONS.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[11px] text-slate-500 leading-relaxed">
            {
              CORRIDOR_DEFINITIONS.find((c) => c.id === selectedCorridor)
                ?.description
            }
          </p>
        </div>
      </div>

      {/* Footer Reset Action */}
      {hasCustomFilter && (
        <div className="p-3 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={onResetFilters}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Limpar todos os filtros</span>
          </button>
        </div>
      )}
    </aside>
  );
};
