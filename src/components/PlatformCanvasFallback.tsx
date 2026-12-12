import React, { useEffect, useRef, useState } from 'react';
import { InfrastructureNode } from '../types/network';

/**
 * Nível 2 da renderização adaptativa (orientação Taref AIMAN, 12/12/2026):
 * projeção tridimensional interativa em Canvas 2D, sem WebGL.
 *
 * Não é um cartão de texto nem um "3D simplificado" descartável: usa os
 * mesmos dados do polo (arquétipo, escoamento, lâmina d'água), a mesma
 * interface (cabeçalho, dock, presets, vista explodida, mar visível) e a
 * mesma paleta do nível 1 (WebGL2). Arrastar orbita, scroll/pinça aproxima,
 * clique duplo volta ao enquadramento do preset ativo.
 *
 * Nível 3: se nem o Canvas 2D estiver disponível, cai para um esquemático
 * SVG técnico com os mesmos componentes identificados.
 */

export type CanvasPresetId = 'geral' | 'topsides' | 'subsea' | 'heliponto';

interface PlatformCanvasFallbackProps {
  node: InfrastructureNode;
  explodedRatio: number;
  showOcean: boolean;
  presetId: CanvasPresetId;
  /** Incrementa a cada clique em preset/reset, mesmo repetindo o preset. */
  presetNonce: number;
}

type Vec3 = [number, number, number];

interface ViewState {
  azimuth: number; // rad
  elevation: number; // rad
  zoom: number;
  targetY: number;
  targetX: number;
}

const PRESET_VIEWS: Record<CanvasPresetId, ViewState> = {
  geral: { azimuth: 0.72, elevation: 0.42, zoom: 0.92, targetY: -2.8, targetX: 2.5 },
  topsides: { azimuth: 0.85, elevation: 0.38, zoom: 1.8, targetY: 2.6, targetX: 0 },
  subsea: { azimuth: 0.72, elevation: 0.2, zoom: 1.08, targetY: -7.6, targetX: 3 },
  heliponto: { azimuth: -0.55, elevation: 0.45, zoom: 1.75, targetY: 2.2, targetX: 4.5 },
};

interface Face {
  points: Vec3[];
  fill: string;
  stroke?: string;
  depth: number;
}

interface Label {
  at: Vec3;
  text: string;
  dx: number;
  dy: number;
  anchor: 'left' | 'right';
}

const COLORS = {
  sky: '#0d2138',
  sea: 'rgba(14, 90, 120, 0.55)',
  seaEdge: 'rgba(56, 189, 248, 0.35)',
  seabed: 'rgba(51, 65, 85, 0.85)',
  hullTop: '#475569',
  hullSide: '#334155',
  hullFront: '#1e293b',
  moduleTop: '#e2e8f0',
  moduleSide: '#94a3b8',
  moduleFront: '#64748b',
  moduleAltTop: '#7dd3fc',
  moduleAltSide: '#0284c7',
  moduleAltFront: '#075985',
  flare: '#f97316',
  heli: '#0f766e',
  riser: '#2dd4bf',
  mooring: 'rgba(148, 163, 184, 0.65)',
  pipeline: '#facc15',
  tankerTop: '#7f1d1d',
  tankerSide: '#991b1b',
  tankerFront: '#450a0a',
  jacket: '#cbd5e1',
  label: '#e2e8f0',
  labelLine: 'rgba(148, 163, 184, 0.7)',
};

function boxFaces(
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number,
  top: string,
  side: string,
  front: string
): Omit<Face, 'depth'>[] {
  const x0 = cx - sx / 2;
  const x1 = cx + sx / 2;
  const y0 = cy - sy / 2;
  const y1 = cy + sy / 2;
  const z0 = cz - sz / 2;
  const z1 = cz + sz / 2;
  return [
    { points: [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], fill: top },
    { points: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], fill: side },
    { points: [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], fill: front },
    { points: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], fill: front },
    { points: [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], fill: side },
  ];
}

export const PlatformCanvasFallback: React.FC<PlatformCanvasFallbackProps> = ({
  node,
  explodedRatio,
  showOcean,
  presetId,
  presetNonce,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<ViewState>({ ...PRESET_VIEWS[presetId] });
  const goalRef = useRef<ViewState | null>(null);
  const stateRef = useRef({ node, explodedRatio, showOcean });
  stateRef.current = { node, explodedRatio, showOcean };
  const [canvasUnavailable, setCanvasUnavailable] = useState(false);

  // Preset/reset: anima até o enquadramento do preset (mesmo comportamento
  // do nível WebGL2, onde o preset move a câmera suavemente).
  useEffect(() => {
    goalRef.current = { ...PRESET_VIEWS[presetId] };
  }, [presetId, presetNonce]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setCanvasUnavailable(true);
      return;
    }

    let raf = 0;
    let disposed = false;
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(wrap.clientWidth, 200);
      const h = Math.max(wrap.clientHeight, 200);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);

    const draw = (timeMs: number) => {
      if (disposed) return;
      const { node: currentNode, explodedRatio: exploded, showOcean: ocean } =
        stateRef.current;
      const spec = currentNode.offshoreSpec;
      const archetype = spec?.archetype ?? 'fpso';
      const seabedY = archetype === 'fixa_sem_fpso' ? -8.5 : -13.5;

      // Suaviza em direção ao preset alvo.
      const view = viewRef.current;
      if (goalRef.current) {
        const g = goalRef.current;
        const k = reducedMotion ? 1 : 0.09;
        view.azimuth += (g.azimuth - view.azimuth) * k;
        view.elevation += (g.elevation - view.elevation) * k;
        view.zoom += (g.zoom - view.zoom) * k;
        view.targetY += (g.targetY - view.targetY) * k;
        view.targetX += (g.targetX - view.targetX) * k;
        if (Math.abs(g.zoom - view.zoom) < 0.004) goalRef.current = null;
      }

      const W = canvas.width;
      const H = canvas.height;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const scale = (Math.min(W, H) / 41) * view.zoom;
      const cx = W / 2;
      const cy = H / 2;

      const cosA = Math.cos(view.azimuth);
      const sinA = Math.sin(view.azimuth);
      const cosE = Math.cos(view.elevation);
      const sinE = Math.sin(view.elevation);

      const project = (p: Vec3): [number, number, number] => {
        const x = p[0] - view.targetX;
        const y = p[1] - view.targetY;
        const z = p[2];
        const rx = x * cosA - z * sinA;
        const rz = x * sinA + z * cosA;
        const ry = y * cosE - rz * sinE;
        const depth = y * sinE + rz * cosE;
        return [cx + rx * scale, cy - ry * scale, depth];
      };

      // Fundo
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      grad.addColorStop(0, '#102a45');
      grad.addColorStop(0.55, COLORS.sky);
      grad.addColorStop(1, '#081426');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      const faces: Face[] = [];
      const lines: { points: Vec3[]; color: string; width: number; dash?: number[] }[] = [];
      const labels: Label[] = [];
      const topLift = exploded * 4.2;
      const subDrop = exploded * -3.8;

      const addBox = (
        bx: number, by: number, bz: number,
        sx: number, sy: number, sz: number,
        top: string, side: string, front: string
      ) => {
        for (const f of boxFaces(bx, by, bz, sx, sy, sz, top, side, front)) {
          const depth =
            f.points.reduce((acc, p) => acc + project(p)[2], 0) / f.points.length;
          faces.push({ ...f, depth, stroke: 'rgba(15, 23, 42, 0.45)' });
        }
      };

      // Leito marinho
      addBox(2, seabedY - 0.35, 0, 46, 0.7, 30, COLORS.seabed, '#1e293b', '#0f172a');

      const isFpso = archetype === 'fpso' || archetype === 'subsea_duto_direto';
      const deckY = 1.7 + topLift;

      if (isFpso) {
        // Casco do FPSO
        addBox(0, 0.45, 0, 17, 2.5, 4.6, COLORS.hullTop, COLORS.hullSide, COLORS.hullFront);
        // Proa afunilada (caixa rotacionada aproximada por cunha de faces)
        addBox(9.3, 0.45, 0, 2.2, 2.5, 3.2, COLORS.hullTop, COLORS.hullSide, COLORS.hullFront);
        addBox(0, 1.15, 0, 17.05, 0.32, 4.65, '#0e7490', '#155e75', '#164e63');
        labels.push({ at: [0, 0.4, 2.4], text: 'FPSO', dx: -8, dy: 18, anchor: 'right' });
      }

      if (archetype === 'semissubmersivel') {
        for (const [px, pz] of [[-5, -3.4], [5, -3.4], [-5, 3.4], [5, 3.4]] as const) {
          addBox(px, -1.6, pz, 2.2, 6.4, 2.2, COLORS.moduleTop, COLORS.moduleSide, COLORS.moduleFront);
        }
        addBox(0, -4.6, -3.4, 13, 1.8, 2.4, COLORS.hullTop, COLORS.hullSide, COLORS.hullFront);
        addBox(0, -4.6, 3.4, 13, 1.8, 2.4, COLORS.hullTop, COLORS.hullSide, COLORS.hullFront);
        addBox(0, deckY - 0.4, 0, 13.5, 0.8, 9.5, COLORS.hullTop, COLORS.hullSide, COLORS.hullFront);
        labels.push({ at: [5, -1.6, 3.4], text: 'Colunas e pontões', dx: 10, dy: 10, anchor: 'left' });
      }

      if (archetype === 'fixa_sem_fpso') {
        // Jaqueta: pernas inclinadas até o leito + contraventamentos
        const legTops: Vec3[] = [[-4.5, deckY - 0.6, -3], [4.5, deckY - 0.6, -3], [-4.5, deckY - 0.6, 3], [4.5, deckY - 0.6, 3]];
        const legFeet: Vec3[] = [[-6.5, seabedY, -4.4], [6.5, seabedY, -4.4], [-6.5, seabedY, 4.4], [6.5, seabedY, 4.4]];
        legTops.forEach((top, i) => {
          lines.push({ points: [top, legFeet[i]], color: COLORS.jacket, width: 3 });
        });
        for (const t of [0.35, 0.65]) {
          const ring = legTops.map((top, i): Vec3 => [
            top[0] + (legFeet[i][0] - top[0]) * t,
            top[1] + (legFeet[i][1] - top[1]) * t,
            top[2] + (legFeet[i][2] - top[2]) * t,
          ]);
          lines.push({ points: [ring[0], ring[1]], color: COLORS.jacket, width: 1.6 });
          lines.push({ points: [ring[2], ring[3]], color: COLORS.jacket, width: 1.6 });
          lines.push({ points: [ring[0], ring[3]], color: 'rgba(203,213,225,0.55)', width: 1.2 });
          lines.push({ points: [ring[1], ring[2]], color: 'rgba(203,213,225,0.55)', width: 1.2 });
        }
        addBox(0, deckY - 0.3, 0, 11, 0.7, 8, COLORS.hullTop, COLORS.hullSide, COLORS.hullFront);
        labels.push({ at: [6.5, -4, 4.4], text: 'Jaqueta fixa', dx: 10, dy: 24, anchor: 'left' });
      }

      // Topsides: módulos de processo sobre o convés
      const moduleXs = isFpso ? [-4.6, -1.4, 1.8, 4.9] : [-3.6, -0.6, 2.4];
      moduleXs.forEach((mx, i) => {
        const alt = i % 2 === 1;
        addBox(
          mx, deckY + 1.15, 0, 2.7, 2.3, 3.6,
          alt ? COLORS.moduleAltTop : COLORS.moduleTop,
          alt ? COLORS.moduleAltSide : COLORS.moduleSide,
          alt ? COLORS.moduleAltFront : COLORS.moduleFront
        );
      });
      labels.push({
        at: [moduleXs[1], deckY + 2.4, 0],
        text: 'Topsides · planta de processo',
        dx: -10, dy: -14, anchor: 'right',
      });

      // Torre de flare (popa) com chama pulsante
      const flareX = isFpso ? -8.6 : -5.6;
      lines.push({
        points: [[flareX, deckY, 0], [flareX - 0.7, deckY + 6.4, 0]],
        color: '#e2e8f0', width: 2.6,
      });
      lines.push({
        points: [[flareX + 1.1, deckY, 1.2], [flareX - 0.7, deckY + 6.4, 0]],
        color: 'rgba(226,232,240,0.6)', width: 1.4,
      });
      lines.push({
        points: [[flareX + 1.1, deckY, -1.2], [flareX - 0.7, deckY + 6.4, 0]],
        color: 'rgba(226,232,240,0.6)', width: 1.4,
      });
      labels.push({ at: [flareX - 0.7, deckY + 6.4, 0], text: 'Flare', dx: -8, dy: -6, anchor: 'right' });

      // Heliponto (proa)
      const heliX = isFpso ? 7.6 : 4.6;
      addBox(heliX, deckY + 0.55, 0, 3.1, 0.28, 3.1, COLORS.heli, '#115e59', '#134e4a');
      labels.push({ at: [heliX, deckY + 0.8, 0], text: 'Heliponto', dx: 10, dy: -8, anchor: 'left' });

      // Risers em catenária até manifolds no leito
      const manifoldCount = archetype === 'subsea_duto_direto' ? 3 : 2;
      const manifolds: Vec3[] = [];
      for (let i = 0; i < manifoldCount; i++) {
        const mx = 3.5 + i * 4.6;
        const mz = i % 2 === 0 ? 4.2 : -4.6;
        const my = seabedY + 0.55 + subDrop;
        manifolds.push([mx, my, mz]);
        addBox(mx, my, mz, 2.6, 1.1, 1.9, '#134e4a', '#0f766e', '#042f2e');
        const riserTop: Vec3 = [isFpso ? 2.2 : 0, 0.2, 0];
        const pts: Vec3[] = [];
        for (let s = 0; s <= 16; s++) {
          const t = s / 16;
          const sag = Math.sin(t * Math.PI) * 1.6;
          pts.push([
            riserTop[0] + (mx - riserTop[0]) * t,
            riserTop[1] + (my + 0.6 - riserTop[1]) * (t * t * 0.55 + t * 0.45) - sag * 0.35,
            riserTop[2] + (mz - riserTop[2]) * t,
          ]);
        }
        lines.push({ points: pts, color: COLORS.riser, width: 2 });
      }
      labels.push({
        at: manifolds[0],
        text: manifoldCount > 1 ? 'Manifolds submarinos' : 'Manifold submarino',
        dx: 10, dy: 14, anchor: 'left',
      });
      labels.push({ at: [6.2, seabedY / 2, 4.6], text: 'Risers', dx: 10, dy: -16, anchor: 'left' });

      // Linhas de ancoragem (FPSO/semissubmersível)
      if (archetype !== 'fixa_sem_fpso') {
        for (const [ax, az] of [[-15, -9], [15, -9], [-15, 9], [16, 9]] as const) {
          const pts: Vec3[] = [];
          for (let s = 0; s <= 14; s++) {
            const t = s / 14;
            pts.push([
              (ax > 0 ? 7.5 : -7.5) + (ax - (ax > 0 ? 7.5 : -7.5)) * t,
              0.1 + (seabedY - 0.1) * (t * t),
              (az > 0 ? 2 : -2) + (az - (az > 0 ? 2 : -2)) * t,
            ]);
          }
          lines.push({ points: pts, color: COLORS.mooring, width: 1.2, dash: [5, 4] });
        }
      }

      // Escoamento: navio aliviador (offloading) e/ou gasoduto de exportação
      const offloading = spec?.offloadingMethod ?? '';
      const hasTanker = /aliviador/i.test(offloading);
      const hasPipeline = spec?.hasDirectPipelineToShore || /gasoduto|duto/i.test(offloading);
      if (hasTanker && isFpso) {
        const tx = 19;
        const tz = 12;
        addBox(tx, 0.35, tz, 11, 2.1, 3.4, COLORS.tankerTop, COLORS.tankerSide, COLORS.tankerFront);
        addBox(tx - 4.2, 2.1, tz, 1.8, 1.6, 2.6, COLORS.moduleTop, COLORS.moduleSide, COLORS.moduleFront);
        const hose: Vec3[] = [];
        for (let s = 0; s <= 14; s++) {
          const t = s / 14;
          hose.push([
            10.2 + (tx - 5.5 - 10.2) * t,
            1.1 - Math.sin(t * Math.PI) * 1.5,
            1.2 + (tz - 1.2) * t,
          ]);
        }
        lines.push({ points: hose, color: '#fb923c', width: 2.2 });
        labels.push({ at: [tx, 1.6, tz], text: 'Navio aliviador (óleo)', dx: 8, dy: -10, anchor: 'left' });
      }
      if (hasPipeline) {
        const start = manifolds[manifolds.length - 1];
        const pts: Vec3[] = [
          start,
          [start[0] + 7, seabedY + 0.25 + subDrop, start[2] - 3.5],
          [start[0] + 15, seabedY + 0.25 + subDrop, start[2] - 6.5],
          [start[0] + 23, seabedY + 0.25 + subDrop, start[2] - 9],
        ];
        lines.push({ points: pts, color: COLORS.pipeline, width: 3 });
        labels.push({
          at: pts[1],
          text: 'Gasoduto de exportação',
          dx: 6, dy: 16, anchor: 'left',
        });
      }

      // Mar (plano translúcido) — some na vista Subsea, como no nível 1.
      // É desenhado entre as faces submersas e as acima da linha d'água,
      // para não tingir topsides/heliponto (painter's algorithm em camadas).
      const seaCorners: Vec3[] = [[-22, 0, -14], [28, 0, -14], [28, 0, 15], [-22, 0, 15]];

      faces.sort((a, b) => a.depth - b.depth);
      const avgY = (f: Face) =>
        f.points.reduce((acc, p) => acc + p[1], 0) / f.points.length;
      const submerged = faces.filter((f) => avgY(f) <= 0.3);
      const emerged = faces.filter((f) => avgY(f) > 0.3);
      const drawFace = (face: Face) => {
        ctx.beginPath();
        face.points.forEach((p, i) => {
          const [sx, sy] = project(p);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.closePath();
        ctx.fillStyle = face.fill;
        ctx.fill();
        if (face.stroke) {
          ctx.strokeStyle = face.stroke;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      };
      submerged.forEach(drawFace);
      if (ocean) {
        drawFace({ points: seaCorners, fill: COLORS.sea, stroke: COLORS.seaEdge, depth: 0 });
      }
      emerged.forEach(drawFace);

      // Linhas (risers, ancoragem, jaqueta, duto, mangote)
      ctx.lineCap = 'round';
      for (const line of lines) {
        ctx.beginPath();
        line.points.forEach((p, i) => {
          const [sx, sy] = project(p);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.strokeStyle = line.color;
        ctx.lineWidth = line.width * dpr * 0.8;
        ctx.setLineDash(line.dash ? line.dash.map((d) => d * dpr * 0.7) : []);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Chama do flare
      const pulse = reducedMotion ? 1 : 0.9 + Math.sin(timeMs / 130) * 0.18;
      const [fx, fy] = project([flareX - 0.7, deckY + 6.4, 0]);
      const flameR = 7 * dpr * pulse * Math.min(view.zoom, 1.4);
      const flame = ctx.createRadialGradient(fx, fy - flameR * 0.6, 0, fx, fy - flameR * 0.6, flameR * 1.7);
      flame.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
      flame.addColorStop(0.45, 'rgba(249, 115, 22, 0.75)');
      flame.addColorStop(1, 'rgba(249, 115, 22, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.ellipse(fx, fy - flameR * 0.7, flameR * 0.62, flameR * 1.25, 0, 0, Math.PI * 2);
      ctx.fill();

      // "H" do heliponto
      const [hx, hy] = project([heliX, deckY + 0.72, 0]);
      ctx.fillStyle = 'rgba(240, 253, 250, 0.92)';
      ctx.font = `700 ${13 * dpr * Math.min(view.zoom, 1.3)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('H', hx, hy);

      // Rótulos técnicos com linha-guia
      ctx.font = `500 ${11.5 * dpr}px system-ui, sans-serif`;
      for (const label of labels) {
        const [lx, ly] = project(label.at);
        const tx = lx + label.dx * dpr;
        const ty = ly + label.dy * dpr;
        ctx.strokeStyle = COLORS.labelLine;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.fillStyle = COLORS.label;
        ctx.textAlign = label.anchor === 'left' ? 'left' : 'right';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(2, 6, 23, 0.9)';
        ctx.shadowBlur = 4 * dpr;
        ctx.fillText(label.text, tx + (label.anchor === 'left' ? 3 : -3) * dpr, ty);
        ctx.shadowBlur = 0;
      }

      // Lâmina d'água (cota lateral)
      if (spec?.waterDepthM) {
        const [dx0, dy0] = project([-19, 0, -8]);
        const [, dy1] = project([-19, seabedY, -8]);
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(dx0, dy0);
        ctx.lineTo(dx0, dy1);
        ctx.moveTo(dx0 - 5 * dpr, dy0);
        ctx.lineTo(dx0 + 5 * dpr, dy0);
        ctx.moveTo(dx0 - 5 * dpr, dy1);
        ctx.lineTo(dx0 + 5 * dpr, dy1);
        ctx.stroke();
        ctx.fillStyle = '#7dd3fc';
        ctx.font = `500 ${11 * dpr}px system-ui, sans-serif`;
        ctx.textAlign = 'right';
        ctx.save();
        ctx.translate(dx0 - 9 * dpr, (dy0 + dy1) / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText(`Lâmina d'água ${spec.waterDepthM}`, 0, 0);
        ctx.restore();
      }

      if (!document.hidden) {
        raf = requestAnimationFrame(draw);
      } else {
        raf = window.setTimeout(() => draw(performance.now()), 400) as unknown as number;
      }
    };
    raf = requestAnimationFrame(draw);

    // Interação: arrastar orbita; roda/pinça aproxima; duplo clique reseta.
    const pointers = new Map<number, [number, number]>();
    let lastPinch = 0;
    const onPointerDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      canvas.setPointerCapture(e.pointerId);
      goalRef.current = null;
    };
    const onPointerMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      pointers.set(e.pointerId, [e.clientX, e.clientY]);
      if (pointers.size === 1) {
        const view = viewRef.current;
        view.azimuth += (e.clientX - prev[0]) * 0.008;
        view.elevation = Math.max(
          -0.15,
          Math.min(1.25, view.elevation + (e.clientY - prev[1]) * 0.006)
        );
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const dist = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (lastPinch > 0) {
          const view = viewRef.current;
          view.zoom = Math.max(0.55, Math.min(3.2, view.zoom * (dist / lastPinch)));
        }
        lastPinch = dist;
      }
    };
    const onPointerUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) lastPinch = 0;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      goalRef.current = null;
      const view = viewRef.current;
      view.zoom = Math.max(
        0.55,
        Math.min(3.2, view.zoom * (e.deltaY < 0 ? 1.1 : 0.91))
      );
    };
    const onDblClick = () => {
      goalRef.current = { ...PRESET_VIEWS.geral };
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    canvas.addEventListener('dblclick', onDblClick);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      clearTimeout(raf);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('dblclick', onDblClick);
    };
  }, []);

  if (canvasUnavailable) {
    // Nível 3: esquemático SVG técnico (sem WebGL e sem Canvas 2D).
    const spec = node.offshoreSpec;
    return (
      <div className="absolute inset-0 bg-[#0d2138] flex items-center justify-center p-6">
        <svg viewBox="0 0 720 420" className="w-full max-w-3xl" role="img"
          aria-label={`Esquemático técnico de ${node.shortName}`}>
          <rect x="0" y="0" width="720" height="420" fill="#0d2138" />
          <line x1="20" y1="150" x2="700" y2="150" stroke="#38bdf8" strokeWidth="2" />
          <text x="24" y="140" fill="#7dd3fc" fontSize="13">Superfície do mar</text>
          <rect x="180" y="118" width="300" height="34" rx="6" fill="#334155" stroke="#94a3b8" />
          <text x="330" y="140" fill="#e2e8f0" fontSize="14" textAnchor="middle">FPSO / unidade de produção</text>
          <rect x="230" y="82" width="70" height="36" fill="#94a3b8" />
          <rect x="315" y="82" width="70" height="36" fill="#f59e0b" />
          <text x="307" y="72" fill="#e2e8f0" fontSize="13" textAnchor="middle">Topsides</text>
          <line x1="185" y1="118" x2="165" y2="30" stroke="#e2e8f0" strokeWidth="3" />
          <circle cx="163" cy="24" r="9" fill="#f97316" />
          <text x="150" y="48" fill="#e2e8f0" fontSize="13" textAnchor="end">Flare</text>
          <rect x="428" y="96" width="46" height="10" fill="#0f766e" />
          <text x="451" y="88" fill="#e2e8f0" fontSize="13" textAnchor="middle">Heliponto</text>
          <path d="M330 152 C 360 240, 420 300, 470 352" fill="none" stroke="#2dd4bf" strokeWidth="3" />
          <path d="M300 152 C 320 250, 380 310, 440 352" fill="none" stroke="#2dd4bf" strokeWidth="2" />
          <text x="405" y="255" fill="#5eead4" fontSize="13">Risers</text>
          <rect x="425" y="350" width="90" height="22" rx="4" fill="#0f766e" />
          <text x="470" y="392" fill="#e2e8f0" fontSize="13" textAnchor="middle">Manifold submarino</text>
          <line x1="20" y1="374" x2="700" y2="374" stroke="#475569" strokeWidth="6" />
          <text x="24" y="398" fill="#94a3b8" fontSize="13">
            Leito marinho{spec?.waterDepthM ? ` · lâmina d'água ${spec.waterDepthM}` : ''}
          </text>
          {spec?.hasDirectPipelineToShore && (
            <>
              <line x1="515" y1="362" x2="695" y2="362" stroke="#facc15" strokeWidth="4" />
              <text x="605" y="348" fill="#fde68a" fontSize="13" textAnchor="middle">Gasoduto de exportação</text>
            </>
          )}
          {/aliviador/i.test(spec?.offloadingMethod ?? '') && (
            <>
              <rect x="545" y="124" width="130" height="28" rx="5" fill="#991b1b" />
              <text x="610" y="114" fill="#fecaca" fontSize="13" textAnchor="middle">Navio aliviador (óleo)</text>
              <path d="M480 140 C 510 165, 525 150, 548 140" fill="none" stroke="#fb923c" strokeWidth="3" />
            </>
          )}
        </svg>
      </div>
    );
  }

  return (
    <div ref={wrapRef} className="absolute inset-0">
      <canvas
        ref={canvasRef}
        className="block w-full h-full cursor-grab active:cursor-grabbing touch-none"
        role="img"
        aria-label={`Visualização projetada interativa de ${node.shortName} (modo compatível sem WebGL2). Arraste para orbitar e use a roda do mouse para aproximar.`}
      />
    </div>
  );
};
