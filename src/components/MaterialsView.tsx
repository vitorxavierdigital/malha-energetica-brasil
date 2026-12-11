import React, { useEffect, useState } from 'react';
import { BookOpen, ExternalLink, FileText, Link2 } from 'lucide-react';
import {
  AUTOR_MATERIAIS,
  AVISO_EDUCACIONAL,
  MATERIAIS,
  MaterialEstudo,
} from '../data/materiais';

function formatDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  if (!year || !month || !day) return iso;
  return new Date(year, month - 1, day).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

const MaterialCard: React.FC<{ material: MaterialEstudo }> = ({ material }) => {
  // Links locais só aparecem quando o arquivo existe de fato no site.
  const [localDisponivel, setLocalDisponivel] = useState<boolean | null>(
    material.tipo === 'pdf-local' ? null : true
  );

  useEffect(() => {
    if (material.tipo !== 'pdf-local' || !material.caminho) return;
    let cancelled = false;
    fetch(material.caminho, { method: 'HEAD' })
      .then((res) => {
        if (!cancelled) setLocalDisponivel(res.ok);
      })
      .catch(() => {
        if (!cancelled) setLocalDisponivel(false);
      });
    return () => {
      cancelled = true;
    };
  }, [material]);

  const href =
    material.tipo === 'doi' ? material.doi : material.caminho;
  const linkDisponivel =
    material.tipo === 'doi' ? Boolean(material.doi) : localDisponivel === true;

  return (
    <article className="bg-white border border-slate-200 rounded-lg p-5 shadow-xs flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-sky-50 text-sky-700 shrink-0">
          {material.tipo === 'doi' ? (
            <Link2 className="w-5 h-5" aria-hidden="true" />
          ) : (
            <FileText className="w-5 h-5" aria-hidden="true" />
          )}
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900 leading-snug">
            {material.titulo}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {material.tema} · {formatDate(material.data)} · {material.idioma}
          </p>
        </div>
      </div>

      <p className="text-sm text-slate-600 leading-relaxed">
        {material.descricao}
      </p>

      <div className="mt-auto pt-2 border-t border-slate-100">
        {linkDisponivel && href ? (
          <a
            href={href}
            target={material.tipo === 'doi' ? '_blank' : undefined}
            rel={material.tipo === 'doi' ? 'noopener noreferrer' : undefined}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-sky-700 hover:text-sky-900"
          >
            {material.tipo === 'doi' ? 'Abrir pelo DOI' : 'Abrir PDF'}
            {material.tipo === 'doi' && (
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </a>
        ) : (
          <span className="text-xs text-amber-700">
            {localDisponivel === null
              ? 'Verificando disponibilidade do arquivo…'
              : 'Arquivo ainda não publicado neste site.'}
          </span>
        )}
      </div>
    </article>
  );
};

export const MaterialsView: React.FC = () => {
  return (
    <div className="h-full w-full overflow-y-auto gis-scroll bg-slate-50 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <header>
          <h1 className="text-xl font-semibold text-slate-900">
            Estudos e materiais
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Estudos e materiais de autoria de {AUTOR_MATERIAIS} sobre a malha
            energética brasileira — dutos, infraestrutura, logística e
            geopolítica da energia.
          </p>
          <div className="mt-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-xs leading-relaxed text-amber-900">
            {AVISO_EDUCACIONAL}
          </div>
        </header>

        {MATERIAIS.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-6 text-center">
            <BookOpen
              className="w-8 h-8 mx-auto text-slate-400"
              aria-hidden="true"
            />
            <h2 className="mt-3 text-base font-semibold text-slate-900">
              Nenhum estudo publicado ainda
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 leading-relaxed max-w-xl mx-auto">
              Esta seção vai reunir os estudos do autor sobre a malha de
              dutos e a infraestrutura energética do Brasil. O primeiro
              estudo ainda não foi publicado aqui.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {MATERIAIS.map((material) => (
              <MaterialCard key={material.id} material={material} />
            ))}
          </div>
        )}

        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <h2 className="text-sm font-semibold text-slate-900">
            Como publicar o próximo estudo
          </h2>
          <ol className="mt-2 space-y-1.5 text-sm text-slate-600 leading-relaxed list-decimal list-inside">
            <li>
              <strong className="text-slate-800">PDF:</strong> coloque o
              arquivo em <code className="font-mono bg-slate-100 px-1 py-0.5 rounded text-xs">public/materiais/</code> e
              adicione uma entrada em{' '}
              <code className="font-mono bg-slate-100 px-1 py-0.5 rounded text-xs">src/data/materiais.ts</code> com
              o caminho <code className="font-mono bg-slate-100 px-1 py-0.5 rounded text-xs">/materiais/arquivo.pdf</code>.
            </li>
            <li>
              <strong className="text-slate-800">Zenodo:</strong> adicione
              uma entrada com o DOI completo — o link abre em nova aba e
              exige internet.
            </li>
            <li>
              Envie o commit para a branch de produção; a publicação é
              refeita automaticamente.
            </li>
          </ol>
        </section>
      </div>
    </div>
  );
};
