import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { BookOpen, X } from 'lucide-react';

/**
 * Acesso e modal da "Nota metodológica e fontes".
 * O botão fica no cabeçalho (visível em todas as abas); o modal fecha
 * no X, no clique fora e com a tecla Esc.
 */
export const MethodologicalNote: React.FC = () => {
  const [open, setOpen] = useState(false);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open ]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1.5 px-2 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
        aria-label="Abrir a nota metodológica e fontes"
      >
        <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
        <span className="hidden sm:inline">Nota metodológica e fontes</span>
        <span className="sm:hidden">Fontes</span>
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-900/50 p-4"
            onClick={() => setOpen(false)}
          >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="nota-metodologica-titulo"
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-white rounded-xl shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="sticky top-0 flex items-start justify-between gap-4 bg-white border-b border-slate-200 px-6 py-4">
              <h2
                id="nota-metodologica-titulo"
                className="text-base font-semibold text-slate-900"
              >
                Nota metodológica e fontes
              </h2>
              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900"
                aria-label="Fechar a nota metodológica e fontes"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="px-6 py-5 space-y-4 text-sm leading-relaxed text-slate-600">
              <p>
                A Malha Energética Brasil é uma visualização educacional, em
                plano geral, da malha de dutos e da infraestrutura energética
                do Brasil e de suas conexões internacionais. As posições, os
                traçados, as capacidades e o modelo 3D são ilustrativos, em
                plano geral, e não substituem
                dados operacionais, cadastros oficiais ou projetos de
                engenharia.
              </p>

              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Referências técnicas do setor
                </h3>
                <p className="mt-1">
                  A representação considera, como referências técnicas do
                  setor, informações públicas associadas à ANP, à EPE, ao ONS
                  e às transportadoras TAG, NTS e TBG. Isso não significa que
                  os dados exibidos tenham sido extraídos diretamente dessas
                  fontes: os valores e trajetos aqui são uma síntese
                  educacional em plano geral, sem caráter oficial ou
                  operacional.
                </p>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Em operação e em implantação
                </h3>
                <p className="mt-1">
                  O atlas distingue ativos em operação de projetos em
                  implantação. Em especial, o SEAP I e o SEAP II
                  (Sergipe Águas Profundas) são projetos em implantação, não
                  unidades em operação; a sua presença no mapa serve para
                  situar a expansão futura da malha, e não para indicar
                  produção ou escoamento atuais.
                </p>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Cartografia e autoria
                </h3>
                <p className="mt-1">
                  Os contornos do Brasil e das unidades da federação são do
                  IBGE (dados abertos). Autoria de Vitor Pereira Xavier, em
                  consultoria independente. Não há conexão operacional com
                  nenhuma instalação representada.
                </p>
              </div>
            </div>
          </div>
          </div>,
          document.body
        )}
    </>
  );
};
