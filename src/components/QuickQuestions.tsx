import React from 'react';
import { HelpCircle } from 'lucide-react';

export type QuickPresetId =
  | 'gas-centros'
  | 'gasodutos-transporte'
  | 'oleodutos-refinarias'
  | 'terminais'
  | 'sudeste'
  | 'offshore'
  | 'nordeste'
  | 'arco-norte';

const QUESTIONS: { id: QuickPresetId; label: string }[] = [
  { id: 'gas-centros', label: 'Como o gás chega aos grandes centros?' },
  { id: 'gasodutos-transporte', label: 'Onde estão os gasodutos de transporte?' },
  { id: 'oleodutos-refinarias', label: 'Quais oleodutos servem às refinarias?' },
  { id: 'terminais', label: 'Quais terminais atendem ao abastecimento?' },
  { id: 'sudeste', label: 'Como é a infraestrutura do Sudeste?' },
  { id: 'offshore', label: 'Quais são as interfaces offshore?' },
  { id: 'nordeste', label: 'Como funciona a integração do Nordeste?' },
  { id: 'arco-norte', label: 'O que há no Arco Norte?' },
];

/** Perguntas de infraestrutura em um clique: cada atalho configura os
 *  filtros existentes e enquadra o mapa, sem inferir fluxo ou capacidade. */
export const QuickQuestions: React.FC<{
  onPreset: (id: QuickPresetId) => void;
}> = ({ onPreset }) => (
  <div
    className="flex items-center gap-2 overflow-x-auto px-4 py-2 bg-sky-50 border-b border-sky-100 shrink-0"
    aria-label="Perguntas rápidas de infraestrutura"
  >
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-900 whitespace-nowrap shrink-0">
      <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
      Pergunte ao mapa
    </span>
    {QUESTIONS.map((q) => (
      <button
        key={q.id}
        type="button"
        onClick={() => onPreset(q.id)}
        className="px-3 py-1 text-xs font-medium text-sky-900 bg-white border border-sky-200 rounded-full whitespace-nowrap shrink-0 hover:bg-sky-100 transition-colors"
      >
        {q.label}
      </button>
    ))}
  </div>
);
