import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Layers,
  MapPin,
  RotateCcw,
  Waves,
} from 'lucide-react';
import { buildPlatformRig, PlatformSceneRig } from '../three/platformBuilder';
import { InfrastructureNode, Platform3DArchetype } from '../types/network';
import { PlatformCanvasFallback } from './PlatformCanvasFallback';

interface Platform3DViewerProps {
  offshoreNodes: InfrastructureNode[];
  selectedNodeId: string;
  onSelectNodeId: (id: string) => void;
  onLocateOnMap: (node: InfrastructureNode) => void;
  // Aviso quando o filtro (região/corredor/operadora) não contém nenhum
  // agrupamento offshore e o polo exibido está fora do recorte.
  filterNotice?: string | null;
}

type CameraPresetId = 'geral' | 'topsides' | 'subsea' | 'heliponto';

interface CameraPreset {
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

const CAMERA_PRESETS: CameraPreset[] = [
  {
    id: 'geral',
    label: 'Vista Geral',
    // Levemente mais aberta e deslocada para a popa, para o navio
    // aliviador em tandem entrar inteiro no quadro.
    position: [27, 15, 27],
    target: [-2, 0, 2],
  },
  {
    id: 'topsides',
    label: 'Topsides & Flare',
    position: [13, 8.5, 11],
    target: [0.5, 2.2, 0],
  },
  {
    id: 'subsea',
    label: 'Subsea & Dutos',
    position: [19, -5.5, 19],
    target: [1.5, -8.5, 0],
  },
  {
    id: 'heliponto',
    label: 'Heliponto & Popa',
    position: [-15.5, 8.2, 9.5],
    target: [-6.5, 3.2, 0],
  },
];

const ARCHETYPE_LABEL: Record<Platform3DArchetype, string> = {
  fpso: 'FPSO (Unidade Flutuante de Produção e Armazenamento)',
  fixa_sem_fpso: 'Plataforma Fixa de Jaqueta (Sem FPSO · Duto Direto à Terra)',
  semissubmersivel: 'Plataforma Semissubmersível (Colunas e Pontões)',
  subsea_duto_direto: 'Polo Ultraprofundo (FPSO + Coleta Subsea & Duto Direto à Costa)',
};

/**
 * Renderização adaptativa em níveis (orientação Taref AIMAN, 12/12/2026),
 * na mesma interface e com os mesmos dados:
 *  nível 1 — WebGL2 (3D completo);
 *  nível 2 — Canvas 2D com projeção tridimensional interativa;
 *  nível 3 — SVG técnico (dentro do PlatformCanvasFallback).
 * A decisão é por capacidade real (criação efetiva do contexto), nunca
 * pelo nome do navegador. `?render=canvas2d` força o nível 2 para teste e
 * suporte; `?render=webgl2` força a tentativa do nível 1.
 */
type RenderTier = 'webgl2' | 'canvas2d';

interface WebGLProbe {
  supported: boolean;
  isSoftwareGl: boolean;
  rendererName: string;
  error: string | null;
}

// A sondagem roda uma única vez por sessão (não a cada troca de polo):
// criar contextos de teste repetidamente só consome recursos da GPU.
let probeCache: WebGLProbe | null = null;

function probeWebGL2(force = false): WebGLProbe {
  if (probeCache && !force) return probeCache;
  let creationError: string | null = null;
  try {
    const testCanvas = document.createElement('canvas');
    testCanvas.addEventListener('webglcontextcreationerror', (ev) => {
      creationError =
        (ev as WebGLContextEvent).statusMessage || 'erro de criação do contexto';
    });
    const gl = testCanvas.getContext('webgl2', {
      failIfMajorPerformanceCaveat: false,
    }) as WebGL2RenderingContext | null;
    if (!gl) {
      probeCache = {
        supported: false,
        isSoftwareGl: false,
        rendererName: '',
        error: creationError,
      };
      return probeCache;
    }
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
      : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(
      rendererName
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    probeCache = { supported: true, isSoftwareGl, rendererName, error: null };
    return probeCache;
  } catch (err) {
    probeCache = {
      supported: false,
      isSoftwareGl: false,
      rendererName: '',
      error: err instanceof Error ? err.message : creationError,
    };
    return probeCache;
  }
}

function forcedTierFromUrl(): RenderTier | null {
  try {
    const param = new URLSearchParams(window.location.search).get('render');
    if (param === 'canvas2d' || param === 'compat') return 'canvas2d';
    if (param === 'webgl2') return 'webgl2';
  } catch {
    /* sem window (SSR/teste): segue a detecção automática */
  }
  return null;
}

export const Platform3DViewer: React.FC<Platform3DViewerProps> = ({
  offshoreNodes,
  selectedNodeId,
  onSelectNodeId,
  onLocateOnMap,
  filterNotice,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rigRef = useRef<PlatformSceneRig | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const cameraGoalPos = useRef<THREE.Vector3 | null>(null);
  const cameraGoalTarget = useRef<THREE.Vector3 | null>(null);
  // Cena/renderizador vivem uma vez por montagem; trocar de polo troca só
  // o rig (antes, cada troca criava um novo contexto WebGL).
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const isSoftwareGlRef = useRef<boolean>(false);

  const [explodedRatio, setExplodedRatio] = useState<number>(0);
  const [showOcean, setShowOcean] = useState<boolean>(true);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('geral');
  const [presetNonce, setPresetNonce] = useState<number>(0);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [tier, setTier] = useState<RenderTier>(() =>
    forcedTierFromUrl() === 'canvas2d' ? 'canvas2d' : 'webgl2'
  );
  const [tierReason, setTierReason] = useState<string | null>(() =>
    forcedTierFromUrl() === 'canvas2d'
      ? 'Ativado pelo parâmetro ?render=canvas2d (teste/suporte).'
      : null
  );
  const [retryNonce, setRetryNonce] = useState<number>(0);
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [badgeDismissed, setBadgeDismissed] = useState<boolean>(false);

  const explodedRef = useRef<number>(0);
  const showOceanRef = useRef<boolean>(true);

  useEffect(() => {
    explodedRef.current = explodedRatio;
  }, [explodedRatio]);

  useEffect(() => {
    showOceanRef.current = showOcean;
  }, [showOcean]);

  const currentNode = useMemo(
    () =>
      offshoreNodes.find((n) => n.id === selectedNodeId) ?? offshoreNodes[0],
    [offshoreNodes, selectedNodeId]
  );

  // Apply camera preset transition smoothly
  const applyPreset = (presetId: CameraPresetId) => {
    setActivePreset(presetId);
    setPresetNonce((n) => n + 1);
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    cameraGoalPos.current = new THREE.Vector3(...preset.position);
    cameraGoalTarget.current = new THREE.Vector3(...preset.target);
    // Só a vista Subsea esconde o mar (para ver risers/manifold sem o plano
    // da água na frente). Ao sair dela para qualquer outra vista, o mar
    // volta — sem isso ele ficava desligado até o "Resetar Câmera".
    // O botão manual Mar Visível/Subsea Livre continua valendo depois.
    setShowOcean(presetId !== 'subsea');
  };

  // Nível 1 (WebGL2): renderizador e cena criados uma vez por montagem.
  // Se a criação do contexto falhar (ex.: Firefox com aceleração gráfica
  // bloqueada por driver/política), cai para o nível 2 na mesma interface —
  // nunca para um cartão de texto.
  useEffect(() => {
    if (tier !== 'webgl2') return;
    const container = mountRef.current;
    if (!container) return;

    const probe = probeWebGL2(retryNonce > 0);
    const { supported, isSoftwareGl } = probe;
    isSoftwareGlRef.current = isSoftwareGl;
    // Diagnóstico (seção 4 da orientação): o que foi detectado e escolhido.
    console.info('[Malha 3D] detecção gráfica', {
      webgl2: supported,
      renderer: probe.rendererName || '(não informado)',
      softwareGl: isSoftwareGl,
      erroCriacao: probe.error,
      container: `${container.clientWidth}x${container.clientHeight}`,
      nivel: supported ? '1 · WebGL2' : '2 · Canvas 2D projetado',
    });
    if (!supported) {
      setTierReason(
        probe.error
          ? `WebGL2 indisponível neste navegador (${probe.error}).`
          : 'WebGL2 indisponível neste navegador (aceleração gráfica bloqueada ou desativada).'
      );
      setTier('canvas2d');
      return;
    }

    let disposed = false;
    let frameId = 0;
    let timerId = 0;
    let restoreTimerId = 0;

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 300);

    // Tenta primeiro o caminho completo; se o navegador recusar os
    // atributos (ex.: powerPreference), tenta de novo com atributos
    // conservadores antes de desistir do nível 1.
    let renderer: THREE.WebGLRenderer | null = null;
    const attempts: THREE.WebGLRendererParameters[] = [
      { antialias: !isSoftwareGl, powerPreference: 'high-performance' },
      { antialias: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false },
    ];
    for (const params of attempts) {
      try {
        renderer = new THREE.WebGLRenderer(params);
        break;
      } catch (err) {
        console.warn('[Malha 3D] falha ao criar renderizador WebGL2', params, err);
      }
    }
    if (!renderer) {
      setTierReason('O navegador recusou a criação do renderizador WebGL2.');
      setTier('canvas2d');
      return;
    }
    rendererRef.current = renderer;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
    );
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    if (!isSoftwareGl) {
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;
    // Fundo um tom acima do azul profundo anterior, para a superfície do
    // mar (mais clara e emissiva) se separar do céu/horizonte.
    scene.background = new THREE.Color(0x0d2138);
    scene.fog = new THREE.FogExp2(0x0d2138, 0.009);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 220);
    camera.position.set(27, 15, 27); // = preset Vista Geral
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxDistance = 68;
    controls.minDistance = 7;
    controls.maxPolarAngle = Math.PI * 0.92;
    controls.target.set(-2, 0, 2); // = preset Vista Geral
    controls.update();
    controlsRef.current = controls;

    // Cancel scripted camera interpolation when user grabs OrbitControls
    const onControlStart = () => {
      cameraGoalPos.current = null;
      cameraGoalTarget.current = null;
    };
    controls.addEventListener('start', onControlStart);

    // 3-Point Engineering Lighting
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x0f172a, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.35);
    keyLight.position.set(24, 34, 18);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 5;
      keyLight.shadow.camera.far = 90;
      const d = 22;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 0.9);
    rimLight.position.set(-22, 12, -20);
    scene.add(rimLight);

    // Subtle subsea spotlight for manifolds & risers
    const subseaFill = new THREE.DirectionalLight(0x2dd4bf, 0.75);
    subseaFill.position.set(10, -2, 16);
    scene.add(subseaFill);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(entry.contentRect.width, 200);
        const h = Math.max(entry.contentRect.height, 200);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    const gl = renderer.getContext() as WebGL2RenderingContext;
    const afterDraw = (fn: () => void) => {
      if (!isSoftwareGl) {
        frameId = requestAnimationFrame(fn);
        return;
      }
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!fence) {
        timerId = window.setTimeout(fn, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(fence);
          return;
        }
        const status = gl.clientWaitSync(fence, 0, 0);
        if (status === gl.TIMEOUT_EXPIRED) {
          timerId = window.setTimeout(poll, 80);
        } else {
          gl.deleteSync(fence);
          timerId = window.setTimeout(fn, 60);
        }
      };
      timerId = window.setTimeout(poll, 80);
    };

    const clock = new THREE.Clock();

    const animate = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.elapsedTime;
      const rig = rigRef.current;

      if (rig) {
        // Exploded-view layer damping
        const targetTopY = explodedRef.current * 4.2;
        const targetSubY = -explodedRef.current * 3.8;
        rig.topsidesGroup.position.y = THREE.MathUtils.damp(
          rig.topsidesGroup.position.y,
          targetTopY,
          6,
          dt
        );
        rig.subseaGroup.position.y = THREE.MathUtils.damp(
          rig.subseaGroup.position.y,
          targetSubY,
          6,
          dt
        );

        // Ocean toggle & gentle surface wave motion
        rig.oceanMesh.visible = showOceanRef.current;
        if (rig.oceanMesh.visible && !isSoftwareGl) {
          const pos = rig.oceanMesh.geometry.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const z = pos.getZ(i);
            pos.setY(
              i,
              Math.sin(x * 0.35 + elapsed * 1.4) * 0.12 +
                Math.cos(z * 0.32 + elapsed * 1.1) * 0.1
            );
          }
          pos.needsUpdate = true;
        }

        // Flare flame subtle pulse
        if (rig.flareFlame) {
          const s = 0.92 + Math.sin(elapsed * 9.5) * 0.14;
          rig.flareFlame.scale.set(1, s, 1);
        }
      }

      // Smooth camera preset damping
      if (cameraGoalPos.current && cameraGoalTarget.current) {
        camera.position.x = THREE.MathUtils.damp(
          camera.position.x,
          cameraGoalPos.current.x,
          5,
          dt
        );
        camera.position.y = THREE.MathUtils.damp(
          camera.position.y,
          cameraGoalPos.current.y,
          5,
          dt
        );
        camera.position.z = THREE.MathUtils.damp(
          camera.position.z,
          cameraGoalPos.current.z,
          5,
          dt
        );
        controls.target.x = THREE.MathUtils.damp(
          controls.target.x,
          cameraGoalTarget.current.x,
          5,
          dt
        );
        controls.target.y = THREE.MathUtils.damp(
          controls.target.y,
          cameraGoalTarget.current.y,
          5,
          dt
        );
        controls.target.z = THREE.MathUtils.damp(
          controls.target.z,
          cameraGoalTarget.current.z,
          5,
          dt
        );

        if (camera.position.distanceTo(cameraGoalPos.current) < 0.08) {
          cameraGoalPos.current = null;
          cameraGoalTarget.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);
      afterDraw(animate);
    };

    // Perda de contexto: aguarda a restauração do navegador e retoma o
    // loop (antes, o loop morria e nunca voltava). Se não restaurar em
    // 3 s, cai para o nível 2 mantendo a interface.
    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      console.warn('[Malha 3D] contexto WebGL2 perdido; aguardando restauração');
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      setContextLost(true);
      restoreTimerId = window.setTimeout(() => {
        if (disposed) return;
        setContextLost(false);
        setTierReason('O contexto WebGL2 foi perdido e não foi restaurado pelo navegador.');
        setTier('canvas2d');
      }, 3000);
    };
    const handleContextRestored = () => {
      console.info('[Malha 3D] contexto WebGL2 restaurado');
      clearTimeout(restoreTimerId);
      setContextLost(false);
      clock.getDelta();
      animate();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener(
      'webglcontextrestored',
      handleContextRestored
    );

    animate();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(timerId);
      clearTimeout(restoreTimerId);
      resizeObserver.disconnect();
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      renderer.domElement.removeEventListener(
        'webglcontextlost',
        handleContextLost
      );
      renderer.domElement.removeEventListener(
        'webglcontextrestored',
        handleContextRestored
      );
      envTarget.dispose();
      renderer.dispose();
      // dispose() não libera o contexto GL; sem forceContextLoss ele fica
      // vivo até o GC e consome o limite de contextos do navegador.
      if (!renderer.getContext().isContextLost()) {
        renderer.forceContextLoss();
      }
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneRef.current = null;
      rendererRef.current = null;
      controlsRef.current = null;
      cameraRef.current = null;
    };
  }, [tier, retryNonce]);

  // Troca de polo: substitui só o rig na cena existente (nível 1).
  useEffect(() => {
    if (tier !== 'webgl2' || !currentNode) return;
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    if (!scene || !renderer) return;
    const rig = buildPlatformRig(currentNode, {
      isSoftwareGl: isSoftwareGlRef.current,
      maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
    });
    scene.add(rig.root);
    rigRef.current = rig;
    return () => {
      scene.remove(rig.root);
      rig.dispose();
      if (rigRef.current === rig) rigRef.current = null;
    };
  }, [tier, retryNonce, currentNode]);

  if (!currentNode) return null;

  const spec = currentNode.offshoreSpec;

  return (
    <div className="relative w-full h-full bg-[#0b1726] overflow-hidden select-none">
      {/* Nível 1: contêiner do WebGL2 (sem filhos de UI dentro) */}
      {tier === 'webgl2' && <div ref={mountRef} className="w-full h-full" />}

      {/* Nível 2/3: projeção 3D interativa em Canvas (SVG se nem Canvas) */}
      {tier === 'canvas2d' && !badgeDismissed && (
        <PlatformCanvasFallback
          node={currentNode}
          explodedRatio={explodedRatio}
          showOcean={showOcean}
          presetId={activePreset}
          presetNonce={presetNonce}
        />
      )}

      {/* Avisos no canto superior direito */}
      <div className="absolute top-56 right-3 sm:top-3 z-10 flex flex-col items-end gap-2 max-w-[240px] sm:max-w-xs">
        {filterNotice && (
          <div
            role="status"
            className="bg-amber-950/95 border border-amber-500/70 rounded-xl px-3.5 py-2.5 text-[11px] leading-relaxed text-amber-100 shadow-lg"
          >
            {filterNotice}
          </div>
        )}
        {contextLost && tier === 'webgl2' && (
          <div
            role="status"
            className="bg-slate-900/95 border border-sky-500/60 rounded-xl px-3.5 py-2.5 text-[11px] leading-relaxed text-sky-100 shadow-lg"
          >
            Contexto gráfico perdido — tentando recuperar a visualização 3D…
          </div>
        )}
        {tier === 'canvas2d' && !badgeDismissed && (
          <div className="bg-slate-900/95 border border-teal-500/50 rounded-xl px-3.5 py-2.5 text-[11px] leading-relaxed text-slate-200 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <p className="font-medium text-teal-200">
                Modo compatível · projeção 3D interativa
              </p>
              <button
                type="button"
                aria-label="Ocultar aviso do modo compatível"
                onClick={() => setBadgeDismissed(true)}
                className="text-slate-400 hover:text-white leading-none px-1"
              >
                ×
              </button>
            </div>
            <p className="text-slate-300 mt-0.5 hidden sm:block">
              {tierReason ??
                'WebGL2 indisponível neste navegador.'}{' '}
              Arraste para orbitar; os controles abaixo continuam valendo.
            </p>
            <p className="text-slate-300 mt-0.5 sm:hidden">
              Arraste para orbitar; os controles abaixo continuam valendo.
            </p>
            <button
              type="button"
              onClick={() => {
                probeCache = null;
                setTierReason(null);
                setRetryNonce((n) => n + 1);
                setTier('webgl2');
              }}
              className="mt-2 px-2.5 py-1 text-[11px] font-medium rounded-md border border-teal-500/60 bg-teal-900/60 text-teal-100 hover:bg-teal-800/70 transition-colors"
            >
              Tentar WebGL2 novamente
            </button>
          </div>
        )}
      </div>

      {/* Minimal Top-Left Engineering Spec Header */}
      <div className="absolute top-3 left-3 z-10 max-w-sm bg-[#0f172a]/92 border border-slate-700/80 rounded-xl px-4 py-3 text-slate-100 shadow-lg">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[11px] font-medium text-teal-300">
            {spec?.basin ?? 'Offshore Brasil'} · {spec?.waterDepthM}
          </span>
          <button
            type="button"
            onClick={() => onLocateOnMap(currentNode)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-300 hover:text-white transition-colors shrink-0"
          >
            <MapPin className="w-3 h-3" />
            <span>Ver no Mapa 2D</span>
          </button>
        </div>

        <h2 className="mt-1 text-sm font-semibold text-white leading-snug">
          {currentNode.name}
        </h2>

        {spec && (
          <div className="mt-2 pt-2 border-t border-slate-700/70 space-y-1 text-[11px] text-slate-300">
            <div>
              <span className="text-slate-400">Arquitetura: </span>
              <span className="text-slate-100 font-medium">
                {ARCHETYPE_LABEL[spec.archetype]}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Escoamento: </span>
              <span
                className={
                  spec.hasDirectPipelineToShore
                    ? 'text-emerald-300 font-medium'
                    : 'text-amber-300 font-medium'
                }
              >
                {spec.offloadingMethod}
              </span>
            </div>
            <div className="text-slate-400 leading-relaxed">
              Unidades: {spec.platforms.join(' · ')}
            </div>
          </div>
        )}
      </div>

      {/* Single Collapsible Bottom-Center 3D Control Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 w-[min(94vw,760px)] bg-[#0f172a]/95 border border-slate-700/80 rounded-xl text-slate-100 shadow-xl">
        <div className="flex items-center justify-between gap-3 px-4 py-2 border-b border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-xs font-semibold text-white whitespace-nowrap">
              Controle 3D Offshore
            </span>
            <span className="text-[11px] text-slate-400 truncate hidden sm:inline">
              Arraste para orbitar · Scroll para zoom · Botão direito para mover
            </span>
          </div>
          <button
            type="button"
            onClick={() => setDockCollapsed((prev) => !prev)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors shrink-0"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Controles</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Ocultar Controles</span>
              </>
            )}
          </button>
        </div>

        {!dockCollapsed && (
          <div className="p-3.5 space-y-3">
            {/* Row 1: Field Selector + Ocean Cutaway + Exploded View */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              <div className="md:col-span-6">
                <label
                  htmlFor="offshore-field-select"
                  className="block text-[11px] font-medium text-slate-400 mb-1"
                >
                  Campo / Polo Petrobras & Bacias ({offshoreNodes.length}{' '}
                  agrupamentos 3D)
                </label>
                <select
                  id="offshore-field-select"
                  value={currentNode.id}
                  onChange={(e) => {
                    onSelectNodeId(e.target.value);
                    applyPreset('geral');
                  }}
                  className="w-full px-3 py-1.5 text-xs bg-slate-800 text-white border border-slate-600 rounded-lg focus:outline-none focus:border-teal-400"
                >
                  {offshoreNodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.shortName} — {n.offshoreSpec?.basin}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-4">
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
                  <span className="inline-flex items-center gap-1">
                    <Layers className="w-3 h-3 text-teal-400" />
                    <span>Vista Explodida</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {Math.round(explodedRatio * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={explodedRatio}
                  onChange={(e) => setExplodedRatio(Number(e.target.value))}
                  className="w-full accent-teal-500 cursor-pointer"
                  aria-label="Vista Explodida das camadas Topsides, Casco e Submarino"
                />
              </div>

              <div className="md:col-span-2 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowOcean((prev) => !prev)}
                  className={`w-full flex items-center justify-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                    showOcean
                      ? 'bg-slate-800 border-slate-600 text-slate-200 hover:bg-slate-700'
                      : 'bg-teal-900/70 border-teal-500 text-teal-100'
                  }`}
                >
                  <Waves className="w-3.5 h-3.5" />
                  <span>{showOcean ? 'Mar Visível' : 'Subsea Livre'}</span>
                </button>
              </div>
            </div>

            {/* Row 2: Camera Presets + Reset */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800">
              <div className="flex flex-wrap items-center gap-1.5">
                {CAMERA_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors ${
                      activePreset === preset.id
                        ? 'bg-teal-600 border-teal-500 text-white'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setExplodedRatio(0);
                  setShowOcean(true);
                  applyPreset('geral');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md border border-slate-700 transition-colors"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Resetar Câmera</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
