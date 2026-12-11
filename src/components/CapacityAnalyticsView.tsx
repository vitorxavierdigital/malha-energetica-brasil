import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, BarChart3, Layers, MapPin, RotateCcw } from 'lucide-react';
import {
  BRAZIL_REGIONS,
  FACILITY_TYPE_META,
  resolveOperatorScope,
} from '../data/brazilEnergyNetwork';
import {
  BrazilRegion,
  InfrastructureNode,
  PipelineSegment,
} from '../types/network';
import { FacilityGlyph } from './FacilityGlyph';

type GroupByMode = 'region' | 'state';
type CapacityMetric = 'oil' | 'gas' | 'power';

interface CapacityAnalyticsViewProps {
  nodes: InfrastructureNode[];
  pipelines: PipelineSegment[];
  selectedRegion: BrazilRegion | 'Todas';
  onSelectRegion: (region: BrazilRegion | 'Todas') => void;
  onLocateNode: (node: InfrastructureNode) => void;
  onResetFilters: () => void;
}

interface ParsedCapacity {
  oilKbpd: number;
  gasMmm3d: number;
  powerMw: number;
}

function parsePtBrNumber(raw: string): number {
  const normalized = raw.replace(/\./g, '').replace(',', '.');
  const val = Number.parseFloat(normalized);
  return Number.isFinite(val) ? val : 0;
}

export function parseCapacityMetrics(capacityLabel: string): ParsedCapacity {
  const oilMatch = capacityLabel.match(/(\d[\d.,]*)\+?\s*kbpd/i);
  const gasMatch = capacityLabel.match(/(\d[\d.,]*)\+?\s*MMm³\/dia/i);
  const mwMatch = capacityLabel.match(/(\d[\d.,]*)\+?\s*MW/i);

  return {
    oilKbpd: oilMatch ? parsePtBrNumber(oilMatch[1]) : 0,
    gasMmm3d: gasMatch ? parsePtBrNumber(gasMatch[1]) : 0,
    powerMw: mwMatch ? parsePtBrNumber(mwMatch[1]) : 0,
  };
}

interface AggregatedRow {
  key: string;
  label: string;
  regionHint: string;
  nodeCount: number;
  pipelineCount: number;
  pipelineKm: number;
  // Oil (kbpd)
  oilRefino: number;
  oilTerminaisEscoamento: number;
  oilOffshore: number;
  oilTotal: number;
  // Gas (MMm³/dia)
  gasProcessamentoEntrega: number;
  gasTerminaisCompressao: number;
  gasOffshore: number;
  gasTotal: number;
  // Power (MW)
  powerGasGnl: number;
  powerCarvao: number;
  powerOleoDiesel: number;
  powerOutros: number;
  powerTotal: number;
}

const METRIC_META: Record<
  CapacityMetric,
  {
    label: string;
    shortLabel: string;
    unit: string;
    subtitle: string;
    series: { key: keyof AggregatedRow; name: string; color: string }[];
  }
> = {
  oil: {
    label: 'Petróleo, Refino & Escoamento',
    shortLabel: 'Óleo & Refino (kbpd)',
    unit: 'kbpd',
    subtitle:
      'Capacidade nominal de processamento em refinarias, produção offshore e movimentação em terminais/bombeio (mil barris/dia).',
    series: [
      { key: 'oilRefino', name: 'Refino', color: '#B45309' },
      {
        key: 'oilTerminaisEscoamento',
        name: 'Terminais & Bombeio',
        color: '#059669',
      },
      { key: 'oilOffshore', name: 'Produção Offshore', color: '#0F766E' },
    ],
  },
  gas: {
    label: 'Gás Natural, UPGNs & GNL',
    shortLabel: 'Gás & GNL (MMm³/dia)',
    unit: 'MMm³/dia',
    subtitle:
      'Capacidade de processamento (UPGNs), pontos de entrega, regaseificação de GNL, compressão e oferta offshore.',
    series: [
      {
        key: 'gasProcessamentoEntrega',
        name: 'UPGNs & Pontos de Entrega',
        color: '#0284C7',
      },
      {
        key: 'gasTerminaisCompressao',
        name: 'Terminais GNL & Compressão',
        color: '#7C3AED',
      },
      { key: 'gasOffshore', name: 'Produção Offshore', color: '#0F766E' },
    ],
  },
  power: {
    label: 'Geração Termelétrica Instalada',
    shortLabel: 'Termelétricas (MW)',
    unit: 'MW',
    subtitle:
      'Potência instalada das usinas termelétricas segmentada por matriz energética (Gás/GNL, Carvão Mineral e Óleo/Diesel).',
    series: [
      { key: 'powerGasGnl', name: 'Gás Natural / GNL', color: '#DC2626' },
      { key: 'powerCarvao', name: 'Carvão Mineral', color: '#1E293B' },
      {
        key: 'powerOleoDiesel',
        name: 'Óleo Combustível / Diesel',
        color: '#D97706',
      },
      { key: 'powerOutros', name: 'Cogeração / ECOM', color: '#64748B' },
    ],
  },
};

const STATE_DISPLAY_NAMES: Record<string, string> = {
  SP: 'São Paulo',
  RJ: 'Rio de Janeiro',
  MG: 'Minas Gerais',
  ES: 'Espírito Santo',
  BA: 'Bahia',
  SE: 'Sergipe',
  AL: 'Alagoas',
  PE: 'Pernambuco',
  PB: 'Paraíba',
  RN: 'Rio Grande do Norte',
  CE: 'Ceará',
  MA: 'Maranhão',
  PR: 'Paraná',
  SC: 'Santa Catarina',
  RS: 'Rio Grande do Sul',
  MS: 'Mato Grosso do Sul',
  MT: 'Mato Grosso',
  GO: 'Goiás',
  DF: 'Distrito Federal',
  AM: 'Amazonas',
  PA: 'Pará',
  RR: 'Roraima',
  RO: 'Rondônia',
  AP: 'Amapá',
  BO: 'Bolívia (Fronteira)',
  AR: 'Argentina (Fronteira)',
  INTL: 'Rotas Oceânicas',
};

function formatValue(val: number): string {
  return val.toLocaleString('pt-BR', {
    maximumFractionDigits: val >= 100 ? 0 : 1,
  });
}

export const CapacityAnalyticsView: React.FC<CapacityAnalyticsViewProps> = ({
  nodes,
  pipelines,
  selectedRegion,
  onSelectRegion,
  onLocateNode,
  onResetFilters,
}) => {
  const [groupBy, setGroupBy] = useState<GroupByMode>('region');
  const [metric, setMetric] = useState<CapacityMetric>('oil');

  const parsedNodes = useMemo(
    () =>
      nodes.map((node) => ({
        node,
        parsed: parseCapacityMetrics(node.capacityLabel),
      })),
    [nodes]
  );

  // Totals across active filtered nodes
  const kpiTotals = useMemo(() => {
    let refiningKbpd = 0;
    let totalOilKbpd = 0;
    let totalGasMmm3d = 0;
    let totalPowerMw = 0;
    let petrobrasUnits = 0;
    let nonPetrobrasUnits = 0;
    let internacionalUnits = 0;

    parsedNodes.forEach(({ node, parsed }) => {
      totalOilKbpd += parsed.oilKbpd;
      if (node.type === 'refinaria') {
        refiningKbpd += parsed.oilKbpd;
      }
      totalGasMmm3d += parsed.gasMmm3d;
      totalPowerMw += parsed.powerMw;

      const scope = resolveOperatorScope(
        node.operator,
        node.operatorScope,
        node.region
      );
      if (scope === 'Petrobras') petrobrasUnits += 1;
      else if (scope === 'Internacional') internacionalUnits += 1;
      else nonPetrobrasUnits += 1;
    });

    const totalPipelineKm = pipelines.reduce((acc, p) => acc + p.lengthKm, 0);

    return {
      refiningKbpd,
      totalOilKbpd,
      totalGasMmm3d,
      totalPowerMw,
      petrobrasUnits,
      nonPetrobrasUnits,
      internacionalUnits,
      totalPipelineKm,
    };
  }, [parsedNodes, pipelines]);

  // Aggregate by Region or State
  const aggregatedRows = useMemo<AggregatedRow[]>(() => {
    const map = new Map<string, AggregatedRow>();

    const ensureRow = (key: string, label: string, regionHint: string) => {
      const existing = map.get(key);
      if (existing) return existing;
      const fresh: AggregatedRow = {
        key,
        label,
        regionHint,
        nodeCount: 0,
        pipelineCount: 0,
        pipelineKm: 0,
        oilRefino: 0,
        oilTerminaisEscoamento: 0,
        oilOffshore: 0,
        oilTotal: 0,
        gasProcessamentoEntrega: 0,
        gasTerminaisCompressao: 0,
        gasOffshore: 0,
        gasTotal: 0,
        powerGasGnl: 0,
        powerCarvao: 0,
        powerOleoDiesel: 0,
        powerOutros: 0,
        powerTotal: 0,
      };
      map.set(key, fresh);
      return fresh;
    };

    parsedNodes.forEach(({ node, parsed }) => {
      const key = groupBy === 'region' ? node.region : node.state;
      const label =
        groupBy === 'region'
          ? node.region
          : STATE_DISPLAY_NAMES[node.state]
            ? `${node.state}`
            : node.state;
      const row = ensureRow(key, label, node.region);
      row.nodeCount += 1;

      // Oil allocation
      if (parsed.oilKbpd > 0) {
        if (node.type === 'refinaria') {
          row.oilRefino += parsed.oilKbpd;
        } else if (node.type === 'plataforma_offshore') {
          row.oilOffshore += parsed.oilKbpd;
        } else {
          row.oilTerminaisEscoamento += parsed.oilKbpd;
        }
        row.oilTotal += parsed.oilKbpd;
      }

      // Gas allocation
      if (parsed.gasMmm3d > 0) {
        if (node.type === 'plataforma_offshore') {
          row.gasOffshore += parsed.gasMmm3d;
        } else if (
          node.type === 'terminal_exportacao' ||
          node.type === 'estacao_compressao'
        ) {
          row.gasTerminaisCompressao += parsed.gasMmm3d;
        } else {
          row.gasProcessamentoEntrega += parsed.gasMmm3d;
        }
        row.gasTotal += parsed.gasMmm3d;
      }

      // Thermal power allocation
      if (parsed.powerMw > 0) {
        if (node.type === 'termeletrica') {
          if (node.thermalFuel === 'Carvão Mineral') {
            row.powerCarvao += parsed.powerMw;
          } else if (node.thermalFuel === 'Óleo Combustível / Diesel') {
            row.powerOleoDiesel += parsed.powerMw;
          } else {
            row.powerGasGnl += parsed.powerMw;
          }
        } else {
          row.powerOutros += parsed.powerMw;
        }
        row.powerTotal += parsed.powerMw;
      }
    });

    // Cross-reference active pipelines per Region or State
    pipelines.forEach((p) => {
      const keys = groupBy === 'region' ? p.regions : p.states;
      keys.forEach((k) => {
        const existing = map.get(k);
        if (existing) {
          existing.pipelineCount += 1;
          existing.pipelineKm += p.lengthKm;
        }
      });
    });

    const rows = Array.from(map.values()).map((r) => ({
      ...r,
      oilRefino: Math.round(r.oilRefino * 10) / 10,
      oilTerminaisEscoamento: Math.round(r.oilTerminaisEscoamento * 10) / 10,
      oilOffshore: Math.round(r.oilOffshore * 10) / 10,
      oilTotal: Math.round(r.oilTotal * 10) / 10,
      gasProcessamentoEntrega: Math.round(r.gasProcessamentoEntrega * 10) / 10,
      gasTerminaisCompressao: Math.round(r.gasTerminaisCompressao * 10) / 10,
      gasOffshore: Math.round(r.gasOffshore * 10) / 10,
      gasTotal: Math.round(r.gasTotal * 10) / 10,
      powerGasGnl: Math.round(r.powerGasGnl),
      powerCarvao: Math.round(r.powerCarvao),
      powerOleoDiesel: Math.round(r.powerOleoDiesel),
      powerOutros: Math.round(r.powerOutros),
      powerTotal: Math.round(r.powerTotal),
    }));

    const sortKey: keyof AggregatedRow =
      metric === 'oil'
        ? 'oilTotal'
        : metric === 'gas'
          ? 'gasTotal'
          : 'powerTotal';

    return rows.sort((a, b) => Number(b[sortKey]) - Number(a[sortKey]));
  }, [parsedNodes, pipelines, groupBy, metric]);

  const activeMetricTotalKey: keyof AggregatedRow =
    metric === 'oil'
      ? 'oilTotal'
      : metric === 'gas'
        ? 'gasTotal'
        : 'powerTotal';

  const chartData = useMemo(
    () =>
      aggregatedRows.filter((row) => Number(row[activeMetricTotalKey]) > 0),
    [aggregatedRows, activeMetricTotalKey]
  );

  // Top individual facilities for the selected metric
  const topFacilities = useMemo(() => {
    const items = parsedNodes
      .map(({ node, parsed }) => {
        const value =
          metric === 'oil'
            ? parsed.oilKbpd
            : metric === 'gas'
              ? parsed.gasMmm3d
              : parsed.powerMw;
        return { node, value };
      })
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, 8);

    return items.map((item) => ({
      id: item.node.id,
      name: `${item.node.shortName} (${item.node.state})`,
      fullName: item.node.name,
      state: item.node.state,
      region: item.node.region,
      operator: item.node.operator,
      value: item.value,
      color:
        item.node.type === 'termeletrica' &&
        item.node.thermalFuel === 'Carvão Mineral'
          ? '#1E293B'
          : FACILITY_TYPE_META[item.node.type].color,
      node: item.node,
    }));
  }, [parsedNodes, metric]);

  // Operator ownership split for active metric
  const operatorSplit = useMemo(() => {
    let petrobras = 0;
    let naoPetrobras = 0;
    let internacional = 0;

    parsedNodes.forEach(({ node, parsed }) => {
      const value =
        metric === 'oil'
          ? parsed.oilKbpd
          : metric === 'gas'
            ? parsed.gasMmm3d
            : parsed.powerMw;
      if (value <= 0) return;

      const scope = resolveOperatorScope(
        node.operator,
        node.operatorScope,
        node.region
      );
      if (scope === 'Petrobras') petrobras += value;
      else if (scope === 'Internacional') internacional += value;
      else naoPetrobras += value;
    });

    const total = petrobras + naoPetrobras + internacional;
    return [
      {
        name: 'Sistema Petrobras',
        value: Math.round(petrobras * 10) / 10,
        pct: total > 0 ? Math.round((petrobras / total) * 100) : 0,
        color: '#0F766E',
      },
      {
        name: 'Operadoras Privadas / Não-Petrobras',
        value: Math.round(naoPetrobras * 10) / 10,
        pct: total > 0 ? Math.round((naoPetrobras / total) * 100) : 0,
        color: '#0284C7',
      },
      {
        name: 'Internacional / Fronteiras',
        value: Math.round(internacional * 10) / 10,
        pct: total > 0 ? Math.round((internacional / total) * 100) : 0,
        color: '#4F46E5',
      },
    ].filter((x) => x.value > 0);
  }, [parsedNodes, metric]);

  const activeMetricMeta = METRIC_META[metric];

  return (
    <div className="h-full w-full overflow-y-auto gis-scroll bg-slate-50 p-4 md:p-6">
      <div className="max-w-7xl mx-auto space-y-5">
        {/* Header + Controls */}
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-slate-900">
              Capacidade de Processamento por Estado e Região
            </h1>
            <p className="text-sm text-slate-600 mt-0.5">
              Indicadores consolidados a partir dos {nodes.length} ativos e{' '}
              {pipelines.length} dutos filtrados na malha atual.
            </p>
          </div>

          {/* Interactive Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Group By Selector */}
            <div
              className="inline-flex items-center gap-1 p-1 bg-slate-200/80 rounded-lg"
              role="group"
              aria-label="Agrupamento geográfico"
            >
              <button
                type="button"
                onClick={() => setGroupBy('region')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  groupBy === 'region'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Por Região
              </button>
              <button
                type="button"
                onClick={() => setGroupBy('state')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  groupBy === 'state'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Por Estado (UF)
              </button>
            </div>

            {/* Metric Selector */}
            <div
              className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-200/80 rounded-lg"
              role="group"
              aria-label="Métrica de capacidade"
            >
              {(['oil', 'gas', 'power'] as CapacityMetric[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMetric(m)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    metric === m
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-700 hover:text-slate-900 hover:bg-white/60'
                  }`}
                >
                  {METRIC_META[m].shortLabel}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500">
              Capacidade de Refino (Terrestre)
            </div>
            <div className="mt-1 text-2xl font-semibold font-mono text-slate-900 tabular-nums">
              {formatValue(kpiTotals.refiningKbpd)}{' '}
              <span className="text-xs font-normal text-slate-500">kbpd</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
              Total c/ offshore &amp; terminais: {formatValue(kpiTotals.totalOilKbpd)} kbpd
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500">
              Gás Natural, UPGNs &amp; GNL
            </div>
            <div className="mt-1 text-2xl font-semibold font-mono text-slate-900 tabular-nums">
              {formatValue(kpiTotals.totalGasMmm3d)}{' '}
              <span className="text-xs font-normal text-slate-500">MMm³/dia</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
              {kpiTotals.totalPipelineKm.toLocaleString('pt-BR')} km em{' '}
              {pipelines.length} dutos ativos
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500">
              Parque Termelétrico Filtrado
            </div>
            <div className="mt-1 text-2xl font-semibold font-mono text-slate-900 tabular-nums">
              {formatValue(kpiTotals.totalPowerMw)}{' '}
              <span className="text-xs font-normal text-slate-500">MW</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
              Gás natural, carvão mineral e óleo combustível
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500">
              Distribuição de Controle (Malha)
            </div>
            <div className="mt-1 text-2xl font-semibold font-mono text-slate-900 tabular-nums">
              {nodes.length}{' '}
              <span className="text-xs font-normal text-slate-500">unidades</span>
            </div>
            <div className="mt-1 text-[11px] text-slate-500 font-mono tabular-nums">
              {kpiTotals.petrobrasUnits} Petrobras · {kpiTotals.nonPetrobrasUnits}{' '}
              Não-Petrobras · {kpiTotals.internacionalUnits} Internacional
            </div>
          </div>
        </div>

        {/* Main Charts Section */}
        {chartData.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
            <BarChart3 className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="mt-3 text-sm font-medium text-slate-800">
              Nenhuma unidade com capacidade em {activeMetricMeta.unit} para os
              filtros atuais.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Alterne entre as métricas acima ou restaure os filtros da barra
              lateral para visualizar a distribuição completa.
            </p>
            <div className="mt-4 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restaurar filtros</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            {/* Primary Chart: Stacked BarChart by Region or State */}
            <section className="xl:col-span-8 bg-white border border-slate-200 rounded-lg p-4 md:p-5 flex flex-col">
              <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    {activeMetricMeta.label} —{' '}
                    {groupBy === 'region' ? 'Por Região' : 'Por Estado (UF)'}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {activeMetricMeta.subtitle}
                  </p>
                </div>
                {groupBy === 'region' && selectedRegion !== 'Todas' && (
                  <button
                    type="button"
                    onClick={() => onSelectRegion('Todas')}
                    className="text-xs font-medium text-sky-700 hover:text-sky-900 whitespace-nowrap shrink-0"
                  >
                    Ver todas regiões
                  </button>
                )}
              </div>

              <div className="mt-4 h-[350px] w-full min-w-0">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
                    onClick={(state) => {
                      if (
                        groupBy === 'region' &&
                        state &&
                        typeof state.activeLabel === 'string'
                      ) {
                        const matchRegion = BRAZIL_REGIONS.find(
                          (r) => r === state.activeLabel
                        );
                        if (matchRegion) {
                          onSelectRegion(
                            selectedRegion === matchRegion
                              ? 'Todas'
                              : matchRegion
                          );
                        }
                      }
                    }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#E2E8F0"
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#475569' }}
                      axisLine={{ stroke: '#CBD5E1' }}
                      tickLine={false}
                      interval={0}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#475569' }}
                      axisLine={false}
                      tickLine={false}
                      width={58}
                      tickFormatter={(v: number) => formatValue(v)}
                    />
                    <Tooltip
                      cursor={{ fill: '#F1F5F9' }}
                      content={({ active, payload, label }) => {
                        if (!active || !payload || payload.length === 0) {
                          return null;
                        }
                        const row = payload[0].payload as AggregatedRow;
                        const totalVal = Number(row[activeMetricTotalKey]);
                        const titleLabel =
                          groupBy === 'state' && STATE_DISPLAY_NAMES[row.key]
                            ? `${row.key} — ${STATE_DISPLAY_NAMES[row.key]}`
                            : String(label);

                        return (
                          <div className="bg-white border border-slate-200 rounded-lg shadow-sm p-3 text-xs min-w-[210px]">
                            <div className="font-semibold text-slate-900">
                              {titleLabel}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {row.nodeCount} unidade(s) · {row.pipelineCount}{' '}
                              duto(s)
                            </div>
                            <div className="mt-2 pt-2 border-t border-slate-100 space-y-1">
                              {payload.map((entry) => (
                                <div
                                  key={String(entry.dataKey)}
                                  className="flex items-center justify-between gap-4"
                                >
                                  <span className="flex items-center gap-1.5 text-slate-600">
                                    <span
                                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                                      style={{
                                        backgroundColor: String(entry.color),
                                      }}
                                    />
                                    <span>{entry.name}</span>
                                  </span>
                                  <span className="font-mono font-medium text-slate-900 tabular-nums">
                                    {formatValue(Number(entry.value ?? 0))}{' '}
                                    {activeMetricMeta.unit}
                                  </span>
                                </div>
                              ))}
                              <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 font-semibold text-slate-900">
                                <span>Total</span>
                                <span className="font-mono tabular-nums">
                                  {formatValue(totalVal)}{' '}
                                  {activeMetricMeta.unit}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }}
                    />
                    {activeMetricMeta.series.map((s, idx) => (
                      <Bar
                        key={String(s.key)}
                        dataKey={String(s.key)}
                        name={s.name}
                        stackId="capacity"
                        fill={s.color}
                        radius={
                          idx === activeMetricMeta.series.length - 1
                            ? [4, 4, 0, 0]
                            : [0, 0, 0, 0]
                        }
                        maxBarSize={52}
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>
              {groupBy === 'region' && (
                <p className="mt-2 text-[11px] text-slate-500">
                  Dica: clique em uma barra regional para filtrar a malha e o
                  mapa para aquela região.
                </p>
              )}
            </section>

            {/* Secondary Column: Top Facilities BarChart + Operator Split */}
            <div className="xl:col-span-4 flex flex-col gap-4">
              {/* Top Facilities Horizontal BarChart */}
              <section className="bg-white border border-slate-200 rounded-lg p-4 flex-1 flex flex-col">
                <div className="pb-2.5 border-b border-slate-100">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Maiores Unidades ({activeMetricMeta.unit})
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Ranking das principais instalações nos filtros ativos.
                  </p>
                </div>

                <div className="mt-3 h-[250px] w-full min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={topFacilities}
                      layout="vertical"
                      margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                      onClick={(state) => {
                        const rawIdx = state?.activeTooltipIndex;
                        const idx =
                          typeof rawIdx === 'number'
                            ? rawIdx
                            : typeof rawIdx === 'string' && rawIdx !== ''
                              ? Number(rawIdx)
                              : -1;
                        if (Number.isInteger(idx) && idx >= 0 && topFacilities[idx]) {
                          onLocateNode(topFacilities[idx].node);
                        }
                      }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        horizontal={false}
                        stroke="#E2E8F0"
                      />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 10, fill: '#64748B' }}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(v: number) => formatValue(v)}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={128}
                        tick={{ fontSize: 10.5, fill: '#334155' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: '#F1F5F9' }}
                        content={({ active, payload }) => {
                          if (!active || !payload || payload.length === 0) {
                            return null;
                          }
                          const item = payload[0].payload as (typeof topFacilities)[number];
                          return (
                            <div className="bg-white border border-slate-200 rounded-lg shadow-sm p-2.5 text-xs max-w-[230px]">
                              <div className="font-semibold text-slate-900 leading-snug">
                                {item.fullName}
                              </div>
                              <div className="text-[11px] text-slate-500 mt-0.5">
                                {item.operator} · {item.region}
                              </div>
                              <div className="mt-1.5 font-mono font-semibold text-slate-900 tabular-nums">
                                {formatValue(item.value)} {activeMetricMeta.unit}
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="value"
                        radius={[0, 4, 4, 0]}
                        maxBarSize={18}
                        className="cursor-pointer"
                      >
                        {topFacilities.map((entry) => (
                          <Cell key={entry.id} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                {/* Operator Ownership Breakdown */}
                <div className="mt-3 pt-3 border-t border-slate-100 space-y-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Layers className="w-3.5 h-3.5 text-slate-500" />
                    <span>Participação por Controle ({activeMetricMeta.unit})</span>
                  </div>
                  <div className="space-y-1.5">
                    {operatorSplit.map((item) => (
                      <div key={item.name} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-600 truncate pr-2">
                            {item.name}
                          </span>
                          <span className="font-mono font-medium text-slate-900 tabular-nums shrink-0">
                            {formatValue(item.value)} ({item.pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.max(item.pct, 2)}%`,
                              backgroundColor: item.color,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* Consolidated Geographic Table + Direct Map Jump */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Matriz Consolidada{' '}
                {groupBy === 'region' ? 'por Região' : 'por Estado (UF)'}
              </h2>
              <p className="text-xs text-slate-500">
                Valores agregados diretamente dos ativos filtrados no painel
                lateral.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums">
              {aggregatedRows.length}{' '}
              {groupBy === 'region' ? 'regiões' : 'unidades federativas / eixos'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">
                    {groupBy === 'region' ? 'Região' : 'UF / Eixo'}
                  </th>
                  <th className="py-2.5 px-4 text-right">Unidades</th>
                  <th className="py-2.5 px-4 text-right">Dutos / Extensão</th>
                  <th className="py-2.5 px-4 text-right">Refino (kbpd)</th>
                  <th className="py-2.5 px-4 text-right">
                    Óleo Total (kbpd)
                  </th>
                  <th className="py-2.5 px-4 text-right">
                    Gás &amp; GNL (MMm³/dia)
                  </th>
                  <th className="py-2.5 px-4 text-right">Térmicas (MW)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {aggregatedRows.map((row) => (
                  <tr
                    key={row.key}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    <td className="py-2.5 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {groupBy === 'state' && STATE_DISPLAY_NAMES[row.key] ? (
                        <span>
                          <span className="font-mono font-semibold">
                            {row.key}
                          </span>{' '}
                          <span className="text-slate-500 font-normal">
                            · {STATE_DISPLAY_NAMES[row.key]}
                          </span>
                        </span>
                      ) : (
                        row.label
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-700 tabular-nums">
                      {row.nodeCount}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-600 tabular-nums whitespace-nowrap">
                      {row.pipelineCount}d ·{' '}
                      {row.pipelineKm.toLocaleString('pt-BR')} km
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-amber-800 font-medium tabular-nums">
                      {row.oilRefino > 0 ? formatValue(row.oilRefino) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-800 tabular-nums">
                      {row.oilTotal > 0 ? formatValue(row.oilTotal) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-sky-800 font-medium tabular-nums">
                      {row.gasTotal > 0 ? formatValue(row.gasTotal) : '—'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-red-700 font-medium tabular-nums">
                      {row.powerTotal > 0 ? formatValue(row.powerTotal) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Quick Top Facilities Action Strip */}
        {topFacilities.length > 0 && (
          <section className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs font-semibold text-slate-800 mb-2.5">
              Atalho para inspeção no mapa ({activeMetricMeta.shortLabel})
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {topFacilities.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onLocateNode(item.node)}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-left bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-5 h-5 rounded flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: item.color }}
                    >
                      <FacilityGlyph type={item.node.type} size={11} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 truncate">
                        {item.node.shortName}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {item.state} · {formatValue(item.value)}{' '}
                        {activeMetricMeta.unit}
                      </div>
                    </div>
                  </div>
                  <span className="inline-flex items-center text-sky-700 shrink-0">
                    <MapPin className="w-3.5 h-3.5" />
                    <ArrowUpRight className="w-3 h-3 -ml-0.5" />
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
