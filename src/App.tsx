import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ColombiaMap } from './components/ColombiaMap';
import { CmsDrawer } from './components/CmsDrawer';
import { EditableText } from './components/EditableText';
import { DefaultLogoSvg, MaxPortraitSvg, NeveraDefaultSvg } from './components/RetroArt';
import { ConfirmModal, FanTrapModal, SaveVersionModal } from './components/RetroModals';
import { WmpPlayer } from './components/WmpPlayer';
import { BLOCK_LABELS, COLOMBIA_CITIES, DEFAULT_STATE } from './data/defaults';
import {
  blobToDataURL,
  dataURLToBlob,
  deepClone,
  downloadTextFile,
  idbDelete,
  idbPut,
  loadInitialStorage,
  nowTimeStr,
  persistPortalState,
  persistVersions,
  sanitizeState,
  stripWhiteBackgroundFromBlob,
} from './services/storage';
import {
  detectClosestCityByIP,
  diagnoseWeather,
  fetchLiveOpenMeteo,
  getCityWeather,
} from './services/weather';
import type {
  BlockId,
  CmsTab,
  Expediente,
  MapMode,
  MediaRecord,
  MediaRegistry,
  PortalState,
  TextKey,
  VersionSnapshot,
  WeatherReading,
} from './types';

type TableSortField = 'name' | 'temp' | 'feel' | 'hum' | 'loss';

export default function App() {
  const [state, setState] = useState<PortalState>(() => deepClone(DEFAULT_STATE));
  const [hydrated, setHydrated] = useState(false);
  const [versions, setVersions] = useState<VersionSnapshot[]>([]);
  const [media, setMedia] = useState<MediaRegistry>({});
  const [processedLogoUrl, setProcessedLogoUrl] = useState<string | null>(null);
  const [maxImgFailed, setMaxImgFailed] = useState(false);

  const [directEdit, setDirectEdit] = useState(false);
  const [mobilePreview, setMobilePreview] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [cmsOpen, setCmsOpen] = useState(false);
  const [cmsTab, setCmsTab] = useState<CmsTab>('texts');
  const [activeExpIdx, setActiveExpIdx] = useState(0);

  const [liveWeather, setLiveWeather] = useState<Record<string, WeatherReading>>({});
  const [isRefreshingWeather, setIsRefreshingWeather] = useState(false);
  const [lastWeatherSync, setLastWeatherSync] = useState<string | null>(null);

  const [tableSort, setTableSort] = useState<{ field: TableSortField; dir: 'asc' | 'desc' } | null>(
    null
  );

  // Calculadora El Sol
  const [solHours, setSolHours] = useState(3);
  const [solIntensity, setSolIntensity] = useState(2);

  // Sync pill & toast
  const [syncPill, setSyncPill] = useState<{ text: string; ok: boolean }>({
    text: 'Guardado · --:--:--',
    ok: true,
  });
  const [toastMsg, setToastMsg] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const saveTimerRef = useRef<number | null>(null);

  // Modals
  const [fanModalOpen, setFanModalOpen] = useState(false);
  const [saveVerModalOpen, setSaveVerModalOpen] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<{
    open: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
  }>({ open: false, title: '', message: '', onConfirm: () => {} });

  // Hidden file input refs
  const fileLogoRef = useRef<HTMLInputElement | null>(null);
  const fileNeveraRef = useRef<HTMLInputElement | null>(null);
  const fileMaxRef = useRef<HTMLInputElement | null>(null);
  const fileMapRef = useRef<HTMLInputElement | null>(null);
  const fileAd1Ref = useRef<HTMLInputElement | null>(null);
  const fileAd2Ref = useRef<HTMLInputElement | null>(null);
  const fileVideoRef = useRef<HTMLInputElement | null>(null);
  const importJsonRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setToastVisible(true);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastVisible(false), 2500);
  }, []);

  // Body classes for direct-edit & mobile-preview
  useEffect(() => {
    document.body.classList.toggle('direct-edit-active', directEdit);
    return () => document.body.classList.remove('direct-edit-active');
  }, [directEdit]);

  useEffect(() => {
    document.body.classList.toggle('mobile-preview', mobilePreview);
    return () => document.body.classList.remove('mobile-preview');
  }, [mobilePreview]);

  // Escape key closes open modals or drawer
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (confirmDialog.open) {
        setConfirmDialog((prev) => ({ ...prev, open: false }));
      } else if (saveVerModalOpen) {
        setSaveVerModalOpen(false);
      } else if (fanModalOpen) {
        setFanModalOpen(false);
      } else if (cmsOpen) {
        setCmsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmDialog.open, saveVerModalOpen, fanModalOpen, cmsOpen]);

  // Process custom logo white background removal when logo or checkbox changes
  useEffect(() => {
    let active = true;
    let tempUrl: string | null = null;
    const logoRec = media.logo;

    if (!logoRec?.blob) {
      setProcessedLogoUrl(null);
      return;
    }

    if (!state.logoRemoveWhite) {
      setProcessedLogoUrl(logoRec.objectUrl ?? null);
      return;
    }

    stripWhiteBackgroundFromBlob(logoRec.blob).then((cleanBlob) => {
      if (!active) return;
      tempUrl = URL.createObjectURL(cleanBlob);
      setProcessedLogoUrl(tempUrl);
    });

    return () => {
      active = false;
      if (tempUrl) URL.revokeObjectURL(tempUrl);
    };
  }, [media.logo, state.logoRemoveWhite]);

  const refreshWeather = useCallback(
    async (notify = false) => {
      setIsRefreshingWeather(true);
      const data = await fetchLiveOpenMeteo();
      setIsRefreshingWeather(false);
      if (data) {
        setLiveWeather(data);
        setLastWeatherSync(nowTimeStr());
        if (notify) showToast('✓ Estaciones actualizadas con Open-Meteo');
      } else if (notify) {
        showToast('⚠️ Usando datos climáticos locales de respaldo');
      }
    },
    [showToast]
  );

  // Initial hydration from IndexedDB / localStorage + IP geolocation + Open-Meteo
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loaded = await loadInitialStorage();
      if (cancelled) return;

      setState(loaded.state);
      setMedia(loaded.media);

      let initialVersions = loaded.versions;
      if (initialVersions.length === 0) {
        const baseSnap: VersionSnapshot = {
          id: 'ver_' + Date.now(),
          name: 'Versión Base Inicial',
          note: 'Punto de partida limpio',
          createdAt: new Date().toLocaleString('es-CO'),
          state: deepClone(loaded.state),
        };
        initialVersions = [baseSnap];
        await persistVersions(initialVersions);
      }
      setVersions(initialVersions);
      setHydrated(true);
      setSyncPill({ text: `Guardado · ${nowTimeStr()}`, ok: true });

      // Non-blocking weather + IP detection
      refreshWeather(false);
      const detectedCity = await detectClosestCityByIP();
      if (!cancelled && detectedCity) {
        setState((prev) => ({ ...prev, activeCityId: detectedCity }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [refreshWeather]);

  // Debounced auto-save on state edits
  useEffect(() => {
    if (!hydrated) return;
    setSyncPill({ text: 'Guardando...', ok: false });
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      await persistPortalState(state);
      setSyncPill({ text: `Guardado · ${nowTimeStr()}`, ok: true });
    }, 350);

    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    };
  }, [state, hydrated]);

  // State updaters
  const handleChangeText = useCallback((key: TextKey, value: string) => {
    setState((prev) => {
      if (prev.texts[key] === value) return prev;
      return { ...prev, texts: { ...prev.texts, [key]: value } };
    });
  }, []);

  const handleSelectCity = useCallback((cityId: string) => {
    if (!COLOMBIA_CITIES.some((c) => c.id === cityId)) return;
    setState((prev) => ({ ...prev, activeCityId: cityId }));
  }, []);

  const handleChangeMapMode = useCallback((mode: MapMode) => {
    setState((prev) => ({ ...prev, mapMode: mode }));
  }, []);

  const handleMoveBlock = useCallback(
    (idx: number, dir: -1 | 1) => {
      setState((prev) => {
        const target = idx + dir;
        if (target < 0 || target >= prev.order.length) return prev;
        const arr = [...prev.order];
        const tmp = arr[idx];
        arr[idx] = arr[target];
        arr[target] = tmp;
        return { ...prev, order: arr };
      });
      showToast('✓ Orden de bloques actualizado');
    },
    [showToast]
  );

  const handleMoveBlockByKey = useCallback(
    (key: BlockId, dir: -1 | 1) => {
      setState((prev) => {
        const idx = prev.order.indexOf(key);
        const target = idx + dir;
        if (idx === -1 || target < 0 || target >= prev.order.length) return prev;
        const arr = [...prev.order];
        const tmp = arr[idx];
        arr[idx] = arr[target];
        arr[target] = tmp;
        return { ...prev, order: arr };
      });
      showToast('✓ Orden de bloques actualizado');
    },
    [showToast]
  );

  const handleToggleBlockVisibility = useCallback((key: BlockId, isVisible: boolean) => {
    setState((prev) => ({
      ...prev,
      visible: { ...prev.visible, [key]: isVisible },
    }));
  }, []);

  // Expedientes CRUD
  const handleUpdateExp = useCallback((idx: number, patch: Partial<Expediente>) => {
    setState((prev) => {
      const next = [...prev.expedientes];
      if (!next[idx]) return prev;
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, expedientes: next };
    });
  }, []);

  const handleAddExp = useCallback(() => {
    setState((prev) => {
      const n = prev.expedientes.length + 1;
      const created: Expediente = {
        code: `EXP-${String(n).padStart(3, '0')}`,
        folder: 'B',
        status: 'PRÓXIMAMENTE',
        duration: '00:10',
        loss: 75,
        title: `Nuevo Expediente #${n}`,
        summary: 'Descripción del nuevo fenómeno.',
      };
      setActiveExpIdx(prev.expedientes.length);
      return { ...prev, expedientes: [...prev.expedientes, created] };
    });
    showToast('✓ Nuevo expediente creado');
  }, [showToast]);

  const handleDeleteExp = useCallback(
    (idx: number) => {
      setState((prev) => {
        if (prev.expedientes.length <= 1) return prev;
        const next = prev.expedientes.filter((_, i) => i !== idx);
        setActiveExpIdx(Math.max(0, idx - 1));
        return { ...prev, expedientes: next };
      });
      showToast('✓ Expediente eliminado');
    },
    [showToast]
  );

  // Media uploads
  const saveMediaAsset = useCallback(
    async (id: string, fileOrBlob: Blob, fileName = 'archivo') => {
      const record: MediaRecord = {
        name: (fileOrBlob as File).name || fileName,
        type: fileOrBlob.type || 'application/octet-stream',
        size: fileOrBlob.size || 0,
        updatedAt: new Date().toLocaleString('es-CO'),
        blob: fileOrBlob,
      };
      await idbPut('mediaFiles', id, record);
      const objectUrl = URL.createObjectURL(fileOrBlob);
      setMedia((prev) => {
        if (prev[id]?.objectUrl) {
          try {
            URL.revokeObjectURL(prev[id].objectUrl!);
          } catch {
            // ignore
          }
        }
        return { ...prev, [id]: { ...record, objectUrl } };
      });
      showToast(`✓ "${record.name}" guardado en IndexedDB`);
    },
    [showToast]
  );

  const removeMediaAsset = useCallback(
    async (id: string) => {
      await idbDelete('mediaFiles', id);
      setMedia((prev) => {
        const next = { ...prev };
        if (next[id]?.objectUrl) {
          try {
            URL.revokeObjectURL(next[id].objectUrl!);
          } catch {
            // ignore
          }
        }
        delete next[id];
        return next;
      });
      showToast('✓ Archivo restaurado');
    },
    [showToast]
  );

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>, slotId: string) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await saveMediaAsset(slotId, file, file.name);
  };

  const handleActiveVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const exp = state.expedientes[activeExpIdx] || state.expedientes[0];
    if (!exp) return;
    await saveMediaAsset(`video_${exp.code}`, file, file.name);
  };

  const triggerUpload = useCallback(
    (slot: 'logo' | 'maxPhoto' | 'nevera' | 'sideAd1' | 'sideAd2' | 'customMap' | 'video') => {
      const map = {
        logo: fileLogoRef,
        maxPhoto: fileMaxRef,
        nevera: fileNeveraRef,
        sideAd1: fileAd1Ref,
        sideAd2: fileAd2Ref,
        customMap: fileMapRef,
        video: fileVideoRef,
      };
      map[slot].current?.click();
    },
    []
  );

  // Versions
  const createVersionSnapshot = useCallback(
    async (name: string, note = '', sourceState?: PortalState) => {
      const snap: VersionSnapshot = {
        id: 'ver_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
        name,
        note,
        createdAt: new Date().toLocaleString('es-CO'),
        state: deepClone(sourceState ?? state),
      };
      setVersions((prev) => {
        const next = [snap, ...prev].slice(0, 30);
        persistVersions(next);
        return next;
      });
      return snap;
    },
    [state]
  );

  const handleConfirmSaveVersion = async (name: string, note: string) => {
    setSaveVerModalOpen(false);
    await persistPortalState(state);
    await createVersionSnapshot(name, note);
    setSyncPill({ text: `Guardado · ${nowTimeStr()}`, ok: true });
    showToast(`💾 Versión "${name}" guardada`);
  };

  const handleRestoreVersion = (verId: string) => {
    const found = versions.find((v) => v.id === verId);
    if (!found) return;
    setConfirmDialog({
      open: true,
      title: 'Restaurar Versión Anterior',
      message: `¿Restaurar "${found.name}" (${found.createdAt})? Se guardará primero un respaldo automático de tu estado actual.`,
      onConfirm: async () => {
        await createVersionSnapshot('Auto-respaldo antes de restaurar', `Previo a "${found.name}"`);
        const restored = sanitizeState(found.state);
        setState(restored);
        setActiveExpIdx(0);
        await persistPortalState(restored);
        showToast(`✓ Versión "${found.name}" restaurada`);
      },
    });
  };

  const handleDeleteVersion = async (verId: string) => {
    setVersions((prev) => {
      const next = prev.filter((v) => v.id !== verId);
      persistVersions(next);
      return next;
    });
    showToast('✓ Versión eliminada');
  };

  // Exports & Imports
  const handleExportJson = async () => {
    const images: Record<string, { name: string; dataUrl: string }> = {};
    for (const k of ['logo', 'sideAd1', 'sideAd2', 'nevera', 'maxPhoto', 'customMap']) {
      if (media[k]?.blob) {
        const dataUrl = await blobToDataURL(media[k].blob);
        if (dataUrl) images[k] = { name: media[k].name, dataUrl };
      }
    }
    const payload = {
      app: 'LaTeoriaDelCalorCMS',
      exportedAt: new Date().toISOString(),
      state,
      versions,
      images,
    };
    downloadTextFile(
      'respaldo_teoria_del_calor.json',
      JSON.stringify(payload, null, 2),
      'application/json'
    );
    showToast('📦 Respaldo .JSON descargado');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (parsed.state) {
        const clean = sanitizeState(parsed.state);
        setState(clean);
        await persistPortalState(clean);
      }
      if (Array.isArray(parsed.versions)) {
        setVersions(parsed.versions);
        await persistVersions(parsed.versions);
      }
      if (parsed.images && typeof parsed.images === 'object') {
        for (const [k, info] of Object.entries(parsed.images as Record<string, { name?: string; dataUrl?: string }>)) {
          if (info?.dataUrl) {
            await saveMediaAsset(k, dataURLToBlob(info.dataUrl), info.name || `${k}.png`);
          }
        }
      }
      setActiveExpIdx(0);
      showToast('✓ Respaldo .JSON importado');
    } catch {
      showToast('⚠️ Archivo .JSON no válido');
    }
  };

  const handleExportMarkdown = () => {
    const t = state.texts;
    const md = [
      `# ${t.headerSubtitle}`,
      '',
      `> ${t.marquee}`,
      '',
      `## ${t.maxWelcomeTitle}`,
      t.maxWelcomeBody,
      `*${t.maxWelcomeSig}*`,
      '',
      `## ${t.cartaTitle}`,
      t.cartaBody,
      `*${t.cartaSignature}*`,
      '',
      `## ${t.antidoteTitle}`,
      t.antidotePitch,
      `- **${t.elec1Name} (K):** ${t.elec1Desc}`,
      `- **${t.elec2Name} (Na):** ${t.elec2Desc}`,
      `- **${t.elec3Name} (Mg):** ${t.elec3Desc}`,
      `- **${t.elec4Name} (Ca):** ${t.elec4Desc}`,
      '',
      `## Expedientes (${state.expedientes.length})`,
      ...state.expedientes.map((e) => `- **${e.code} (${e.status}) — ${e.title}:** ${e.summary}`),
    ].join('\n');
    downloadTextFile('contenido_teoria_del_calor.md', md, 'text/markdown');
    showToast('📝 Documento .MD exportado');
  };

  const handleExportHtml = () => {
    const clone = document.documentElement.cloneNode(true) as HTMLElement;
    clone.querySelector('.cms-drawer')?.classList.remove('open');
    clone.querySelector('body')?.classList.remove('direct-edit-active', 'mobile-preview');
    const htmlStr = '<!DOCTYPE html>\n' + clone.outerHTML;
    downloadTextFile('portal_teoria_del_calor_exportado.html', htmlStr, 'text/html');
    showToast('🌐 Archivo .HTML exportado');
  };

  const handleResetOriginal = () => {
    setConfirmDialog({
      open: true,
      title: 'Restaurar Textos Originales',
      message:
        '¿Volver a los textos y orden originales? Se guardará primero una copia automática en tu historial de versiones.',
      onConfirm: async () => {
        await createVersionSnapshot('Auto-respaldo antes de reiniciar', 'Estado previo al reset');
        const fresh = deepClone(DEFAULT_STATE);
        setState(fresh);
        setActiveExpIdx(0);
        await persistPortalState(fresh);
        showToast('♻️ Textos originales restaurados');
      },
    });
  };

  // Increment visitor counter subtly when opening fan trap
  const handleOpenFanTrap = () => {
    setState((prev) => {
      const numeric = parseInt(prev.texts.counterValue.replace(/\D/g, ''), 10);
      if (Number.isNaN(numeric)) return prev;
      const nextCounter = String(numeric + 1).padStart(prev.texts.counterValue.length, '0');
      return { ...prev, texts: { ...prev.texts, counterValue: nextCounter } };
    });
    setFanModalOpen(true);
  };

  const handleCopyCarta = () => {
    const fullText = `${state.texts.cartaTitle}\n\n${state.texts.cartaBody}\n\n${state.texts.cartaSignature}`;
    navigator.clipboard
      ?.writeText(fullText)
      .then(() => showToast('📋 Carta copiada al portapapeles'))
      .catch(() => showToast('⚠️ No se pudo copiar automáticamente'));
  };

  // Derived weather & calculator values
  const activeWeather = getCityWeather(state.activeCityId, liveWeather);
  const activeDiag = diagnoseWeather(activeWeather);

  const solIntLabels: Record<number, string> = { 1: 'Suave', 2: 'Media', 3: 'Salsa Brava' };
  const solMult: Record<number, number> = { 1: 12, 2: 18, 3: 24 };
  const solLoss = Math.min(99, solHours * (solMult[solIntensity] || 18));
  const solDoses = Math.max(1, Math.ceil((solHours * solIntensity) / 3));
  const solExtraTip =
    solLoss >= 80
      ? ' + 1 Paleta Bon Bon Bum de respaldo'
      : solLoss >= 60
        ? ' (consumir fría a -24°C)'
        : '';

  // Sorted cities for Situación Actual table
  const sortedCities = useMemo(() => {
    const rows = COLOMBIA_CITIES.map((c) => {
      const w = getCityWeather(c.id, liveWeather);
      const diag = diagnoseWeather(w);
      return { city: c, w, diag };
    });
    if (!tableSort) return rows;
    return [...rows].sort((a, b) => {
      const dir = tableSort.dir === 'asc' ? 1 : -1;
      if (tableSort.field === 'name') return a.city.name.localeCompare(b.city.name) * dir;
      if (tableSort.field === 'temp') return (a.w.temp - b.w.temp) * dir;
      if (tableSort.field === 'feel') return (a.w.feel - b.w.feel) * dir;
      if (tableSort.field === 'hum') return (a.w.hum - b.w.hum) * dir;
      return (a.diag.loss - b.diag.loss) * dir;
    });
  }, [liveWeather, tableSort]);

  const toggleSort = (field: TableSortField) => {
    if (directEdit) return;
    setTableSort((prev) => {
      if (!prev || prev.field !== field) return { field, dir: 'desc' };
      if (prev.dir === 'desc') return { field, dir: 'asc' };
      return null;
    });
  };

  const sortArrow = (field: TableSortField) => {
    if (!tableSort || tableSort.field !== field) return '';
    return tableSort.dir === 'asc' ? ' ▲' : ' ▼';
  };

  const layoutSignal = `${state.order.join(',')}-${mobilePreview ? 'm' : 'd'}-${state.visible.radar ? '1' : '0'}`;

  const renderBlockContent = (blockId: BlockId) => {
    switch (blockId) {
      case 'radar':
        return (
          <ColombiaMap
            activeCityId={state.activeCityId}
            mapMode={state.mapMode}
            liveWeather={liveWeather}
            customMapUrl={media.customMap?.objectUrl}
            caption={state.texts.mapCaption}
            directEdit={directEdit}
            isRefreshingWeather={isRefreshingWeather}
            lastWeatherSync={lastWeatherSync}
            layoutSignal={layoutSignal}
            onSelectCity={handleSelectCity}
            onChangeMapMode={handleChangeMapMode}
            onUploadCustomMap={() => triggerUpload('customMap')}
            onRefreshWeather={() => refreshWeather(true)}
            onChangeText={handleChangeText}
          />
        );

      case 'max':
        return (
          <div className="editorial-panel">
            <EditableText
              editKey="maxWelcomeTitle"
              value={state.texts.maxWelcomeTitle}
              onChange={handleChangeText}
              directEdit={directEdit}
              as="h3"
              className="ed-heading"
            />
            <div className="max-welcome-card">
              <div className="max-portrait-slot">
                {maxImgFailed && !media.maxPhoto?.objectUrl ? (
                  <MaxPortraitSvg />
                ) : (
                  <img
                    src={
                      media.maxPhoto?.objectUrl ||
                      '/assets/aistudio/Captura_de_pantalla_2026-12-10_a_la_s__4.56.05_p.m._8b4a4525.png'
                    }
                    alt="Retrato de Max Henríquez"
                    referrerPolicy="no-referrer"
                    onError={() => {
                      if (!media.maxPhoto?.objectUrl) setMaxImgFailed(true);
                    }}
                  />
                )}
                <button
                  type="button"
                  className="max-photo-trigger"
                  onClick={() => triggerUpload('maxPhoto')}
                >
                  📷 Cambiar foto
                </button>
              </div>

              <div>
                <EditableText
                  editKey="maxWelcomeBody"
                  value={state.texts.maxWelcomeBody}
                  onChange={handleChangeText}
                  directEdit={directEdit}
                  as="p"
                  style={{
                    margin: 0,
                    fontSize: 12,
                    lineHeight: 1.62,
                    whiteSpace: 'pre-line',
                    textAlign: 'justify',
                  }}
                />
                <EditableText
                  editKey="maxWelcomeSig"
                  value={state.texts.maxWelcomeSig}
                  onChange={handleChangeText}
                  directEdit={directEdit}
                  as="div"
                  className="max-signature"
                />
              </div>
            </div>
          </div>
        );

      case 'player':
        return (
          <WmpPlayer
            expedientes={state.expedientes}
            activeIdx={activeExpIdx}
            media={media}
            blockTitle={state.texts.playerBlockTitle}
            barPrefix={state.texts.wmpBarPrefix}
            chyronText={state.texts.wmpChyronText}
            directEdit={directEdit}
            onSelectExpediente={setActiveExpIdx}
            onUploadVideo={() => triggerUpload('video')}
            onChangeText={handleChangeText}
          />
        );

      case 'table':
        return (
          <div className="table-box">
            <div className="table-header-bar">
              <EditableText
                editKey="tableTitle"
                value={state.texts.tableTitle}
                onChange={handleChangeText}
                directEdit={directEdit}
                as="span"
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <EditableText
                  editKey="tableHint"
                  value={state.texts.tableHint}
                  onChange={handleChangeText}
                  directEdit={directEdit}
                  as="span"
                  style={{ fontSize: 10, fontWeight: 400, color: '#dbeafe' }}
                />
                <button
                  type="button"
                  className="w98-btn"
                  onClick={() => refreshWeather(true)}
                  disabled={isRefreshingWeather}
                  style={{ padding: '1px 6px', fontSize: 9.5 }}
                >
                  {isRefreshingWeather ? '↻ ...' : '↻ Actualizar'}
                </button>
              </div>
            </div>
            <div className="table-scroll">
              <table className="situacion-table">
                <thead>
                  <tr>
                    <th className="sortable" onClick={() => toggleSort('name')}>
                      <EditableText
                        editKey="thCity"
                        value={state.texts.thCity}
                        onChange={handleChangeText}
                        directEdit={directEdit}
                      />
                      {sortArrow('name')}
                    </th>
                    <th className="sortable" onClick={() => toggleSort('temp')}>
                      <EditableText
                        editKey="thTemp"
                        value={state.texts.thTemp}
                        onChange={handleChangeText}
                        directEdit={directEdit}
                      />
                      {sortArrow('temp')}
                    </th>
                    <th className="sortable" onClick={() => toggleSort('feel')}>
                      <EditableText
                        editKey="thFeel"
                        value={state.texts.thFeel}
                        onChange={handleChangeText}
                        directEdit={directEdit}
                      />
                      {sortArrow('feel')}
                    </th>
                    <th className="sortable" onClick={() => toggleSort('hum')}>
                      <EditableText
                        editKey="thHum"
                        value={state.texts.thHum}
                        onChange={handleChangeText}
                        directEdit={directEdit}
                      />
                      {sortArrow('hum')}
                    </th>
                    <th className="sortable" onClick={() => toggleSort('loss')}>
                      <EditableText
                        editKey="thLoss"
                        value={state.texts.thLoss}
                        onChange={handleChangeText}
                        directEdit={directEdit}
                      />
                      {sortArrow('loss')}
                    </th>
                    <th>
                      <EditableText
                        editKey="thStatus"
                        value={state.texts.thStatus}
                        onChange={handleChangeText}
                        directEdit={directEdit}
                      />
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {sortedCities.map(({ city, w, diag }) => {
                    const isAct = city.id === state.activeCityId;
                    return (
                      <tr
                        key={city.id}
                        className={isAct ? 'active-row' : ''}
                        onClick={() => handleSelectCity(city.id)}
                      >
                        <td>{city.name}</td>
                        <td>{w.temp}°C</td>
                        <td>{w.feel}°C</td>
                        <td>{w.hum}%</td>
                        <td>
                          <strong>{diag.loss}%</strong>
                          <span className="loss-mini-track" aria-hidden="true">
                            <span
                              className="loss-mini-fill"
                              style={{ display: 'block', width: `${diag.loss}%` }}
                            />
                          </span>
                        </td>
                        <td>{diag.status}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );

      case 'carta':
        return (
          <div className="carta-sheet">
            <div className="carta-header-flex">
              <EditableText
                editKey="cartaTitle"
                value={state.texts.cartaTitle}
                onChange={handleChangeText}
                directEdit={directEdit}
                as="h3"
                className="carta-title"
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <EditableText
                  editKey="cartaStamp"
                  value={state.texts.cartaStamp}
                  onChange={handleChangeText}
                  directEdit={directEdit}
                  as="div"
                  className="stamp-red"
                />
                <button
                  type="button"
                  className="w98-btn"
                  onClick={handleCopyCarta}
                  title="Copiar texto de la carta"
                >
                  📋 Copiar Fax
                </button>
              </div>
            </div>

            <div className="carta-layout-grid">
              <div>
                <EditableText
                  editKey="cartaBody"
                  value={state.texts.cartaBody}
                  onChange={handleChangeText}
                  directEdit={directEdit}
                  as="div"
                  className="carta-body"
                />
                <EditableText
                  editKey="cartaSignature"
                  value={state.texts.cartaSignature}
                  onChange={handleChangeText}
                  directEdit={directEdit}
                  as="div"
                  className="carta-sig"
                />
              </div>

              <div className="sol-calc-box">
                <EditableText
                  editKey="calcTitle"
                  value={state.texts.calcTitle}
                  onChange={handleChangeText}
                  directEdit={directEdit}
                  as="div"
                  style={{ fontWeight: 700, color: '#0f294a' }}
                />

                <div className="sol-calc-row">
                  <EditableText
                    editKey="calcHoursLabel"
                    value={state.texts.calcHoursLabel}
                    onChange={handleChangeText}
                    directEdit={directEdit}
                    style={{ fontSize: 10, minWidth: 74 }}
                  />
                  <input
                    type="range"
                    min={1}
                    max={8}
                    value={solHours}
                    onChange={(e) => setSolHours(Number(e.target.value))}
                    aria-label="Horas al sol"
                  />
                  <strong style={{ fontSize: 11, minWidth: 26, textAlign: 'right' }}>
                    {solHours}h
                  </strong>
                </div>

                <div className="sol-calc-row">
                  <EditableText
                    editKey="calcIntLabel"
                    value={state.texts.calcIntLabel}
                    onChange={handleChangeText}
                    directEdit={directEdit}
                    style={{ fontSize: 10, minWidth: 74 }}
                  />
                  <input
                    type="range"
                    min={1}
                    max={3}
                    value={solIntensity}
                    onChange={(e) => setSolIntensity(Number(e.target.value))}
                    aria-label="Intensidad"
                  />
                  <strong style={{ fontSize: 10.5, minWidth: 62, textAlign: 'right' }}>
                    {solIntLabels[solIntensity] || 'Media'}
                  </strong>
                </div>

                <div className="sol-calc-readout">
                  <div>
                    <EditableText
                      editKey="calcOutLoss"
                      value={state.texts.calcOutLoss}
                      onChange={handleChangeText}
                      directEdit={directEdit}
                    />{' '}
                    <strong style={{ color: '#ff5252' }}>{solLoss}%</strong>
                  </div>
                  <div>
                    <EditableText
                      editKey="calcOutDose"
                      value={state.texts.calcOutDose}
                      onChange={handleChangeText}
                      directEdit={directEdit}
                    />{' '}
                    <strong style={{ color: '#5ce1ff' }}>
                      {solDoses} HydraPop{solExtraTip}
                    </strong>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'antidoto':
        return (
          <div className="antidote-banner">
            <div className="antidote-top">
              <div>
                <EditableText
                  editKey="antidoteTitle"
                  value={state.texts.antidoteTitle}
                  onChange={handleChangeText}
                  directEdit={directEdit}
                  as="h3"
                  className="antidote-title"
                />
                <EditableText
                  editKey="antidotePitch"
                  value={state.texts.antidotePitch}
                  onChange={handleChangeText}
                  directEdit={directEdit}
                  as="p"
                  style={{ margin: '0 0 8px', fontSize: 12, color: '#e0f2fe' }}
                />

                <div className="electrolyte-grid">
                  <div className="elec-card">
                    <span className="elec-sym">K</span>
                    <EditableText
                      editKey="elec1Name"
                      value={state.texts.elec1Name}
                      onChange={handleChangeText}
                      directEdit={directEdit}
                      as="strong"
                    />
                    <br />
                    <EditableText
                      editKey="elec1Desc"
                      value={state.texts.elec1Desc}
                      onChange={handleChangeText}
                      directEdit={directEdit}
                      style={{ color: '#dbeafe' }}
                    />
                  </div>
                  <div className="elec-card">
                    <span className="elec-sym">Na</span>
                    <EditableText
                      editKey="elec2Name"
                      value={state.texts.elec2Name}
                      onChange={handleChangeText}
                      directEdit={directEdit}
                      as="strong"
                    />
                    <br />
                    <EditableText
                      editKey="elec2Desc"
                      value={state.texts.elec2Desc}
                      onChange={handleChangeText}
                      directEdit={directEdit}
                      style={{ color: '#dbeafe' }}
                    />
                  </div>
                  <div className="elec-card">
                    <span className="elec-sym">Mg</span>
                    <EditableText
                      editKey="elec3Name"
                      value={state.texts.elec3Name}
                      onChange={handleChangeText}
                      directEdit={directEdit}
                      as="strong"
                    />
                    <br />
                    <EditableText
                      editKey="elec3Desc"
                      value={state.texts.elec3Desc}
                      onChange={handleChangeText}
                      directEdit={directEdit}
                      style={{ color: '#dbeafe' }}
                    />
                  </div>
                  <div className="elec-card">
                    <span className="elec-sym">Ca</span>
                    <EditableText
                      editKey="elec4Name"
                      value={state.texts.elec4Name}
                      onChange={handleChangeText}
                      directEdit={directEdit}
                      as="strong"
                    />
                    <br />
                    <EditableText
                      editKey="elec4Desc"
                      value={state.texts.elec4Desc}
                      onChange={handleChangeText}
                      directEdit={directEdit}
                      style={{ color: '#dbeafe' }}
                    />
                  </div>
                </div>
              </div>

              <div className="nevera-slot">
                {media.nevera?.objectUrl ? (
                  <img
                    src={media.nevera.objectUrl}
                    alt="La Nevera Azul de Colombina"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <NeveraDefaultSvg />
                )}
                <div className="temp-led-badge">-24°C</div>
                <button
                  type="button"
                  className="inline-media-btn"
                  style={{ top: 8, right: 8 }}
                  onClick={() => triggerUpload('nevera')}
                >
                  📷 Foto Nevera
                </button>
              </div>
            </div>

            <div className="contingency-row">
              <div>
                <EditableText
                  editKey="cont1Title"
                  value={state.texts.cont1Title}
                  onChange={handleChangeText}
                  directEdit={directEdit}
                  as="strong"
                  style={{ color: '#ffd54f' }}
                />
                <br />
                <EditableText
                  editKey="cont1Desc"
                  value={state.texts.cont1Desc}
                  onChange={handleChangeText}
                  directEdit={directEdit}
                />
              </div>
              <div>
                <EditableText
                  editKey="cont2Title"
                  value={state.texts.cont2Title}
                  onChange={handleChangeText}
                  directEdit={directEdit}
                  as="strong"
                  style={{ color: '#ffd54f' }}
                />
                <br />
                <EditableText
                  editKey="cont2Desc"
                  value={state.texts.cont2Desc}
                  onChange={handleChangeText}
                  directEdit={directEdit}
                />
              </div>
            </div>
          </div>
        );
    }
  };

  return (
    <>
      {/* BARRA ADMINISTRATIVA FLOTANTE */}
      <div className="admin-bar">
        <div className="admin-group">
          <button
            type="button"
            className={`admin-btn ${directEdit ? 'active' : ''}`}
            onClick={() => {
              const next = !directEdit;
              setDirectEdit(next);
              if (next) showToast('✏️ Edición directa activa');
            }}
          >
            {directEdit ? '✏️ Modo Edición Directa: ON' : '✏️ Modo Edición Directa: OFF'}
          </button>

          <button
            type="button"
            className={`admin-btn ${mobilePreview ? 'active' : ''}`}
            onClick={() => {
              const next = !mobilePreview;
              setMobilePreview(next);
              showToast(next ? '📱 Vista Celular (390px) activada' : '🖥️ Vista Escritorio activada');
            }}
          >
            {mobilePreview ? '🖥️ Volver a Escritorio' : '📱 Vista Celular'}
          </button>

          <button
            type="button"
            className="admin-btn primary"
            onClick={() => {
              setCmsTab('texts');
              setCmsOpen(true);
            }}
          >
            🛠️ Panel CMS
          </button>

          <button
            type="button"
            className="admin-btn"
            onClick={() => setSaveVerModalOpen(true)}
          >
            💾 Guardar Versión
          </button>

          <button
            type="button"
            className="admin-btn"
            onClick={() => {
              setCmsTab('backup');
              setCmsOpen(true);
            }}
          >
            🕒 Versiones ({versions.length})
          </button>
        </div>

        <div className="admin-group">
          <div className="admin-pill" style={{ color: syncPill.ok ? '#86efac' : '#fde047' }}>
            <span>✓</span>
            <span>{syncPill.text}</span>
          </div>
        </div>
      </div>

      {/* INPUTS OCULTOS PARA CARGA DE ARCHIVOS */}
      <input
        ref={fileLogoRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => handleFileInput(e, 'logo')}
      />
      <input
        ref={fileNeveraRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => handleFileInput(e, 'nevera')}
      />
      <input
        ref={fileMaxRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => handleFileInput(e, 'maxPhoto')}
      />
      <input
        ref={fileMapRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => handleFileInput(e, 'customMap')}
      />
      <input
        ref={fileAd1Ref}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => handleFileInput(e, 'sideAd1')}
      />
      <input
        ref={fileAd2Ref}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(e) => handleFileInput(e, 'sideAd2')}
      />
      <input
        ref={fileVideoRef}
        type="file"
        accept="video/mp4,video/webm,video/*"
        style={{ display: 'none' }}
        onChange={handleActiveVideoUpload}
      />
      <input
        ref={importJsonRef}
        type="file"
        accept="application/json,.json"
        style={{ display: 'none' }}
        onChange={handleImportJson}
      />

      {/* CARCASA PRINCIPAL DEL PORTAL */}
      <div className="portal-shell">
        <div className="phone-status-bar">
          <span>📶 4G · COLOMBIA</span>
          <span>📱 Vista Celular (390px)</span>
          <span>🔋 84%</span>
        </div>

        {/* CABEZOTE INSTITUCIONAL + FRANJA DE TELEMETRÍA EN VIVO */}
        <header className="portal-header">
          <div className="logo-wrap">
            {processedLogoUrl ? (
              <img
                src={processedLogoUrl}
                alt="Logo Oficial La Teoría del Calor"
                className="custom-logo-img"
                referrerPolicy="no-referrer"
              />
            ) : (
              <DefaultLogoSvg />
            )}
            <button
              type="button"
              className="inline-media-btn"
              style={{ top: 4, right: -8 }}
              onClick={() => triggerUpload('logo')}
            >
              📷 Subir Logo
            </button>
          </div>

          <EditableText
            editKey="headerSubtitle"
            value={state.texts.headerSubtitle}
            onChange={handleChangeText}
            directEdit={directEdit}
            as="div"
            className="header-subtitle"
          />

          <div className="header-telemetry-strip" aria-label="Telemetría climática en vivo">
            <span className="telemetry-item">
              📍{' '}
              <select
                className="telemetry-city-select"
                value={state.activeCityId}
                onChange={(e) => handleSelectCity(e.target.value)}
                title="Cambiar ciudad manualmente"
              >
                {COLOMBIA_CITIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </span>
            <span className="telemetry-sep">|</span>
            <span className="telemetry-item">
              🌡️ <strong>{activeWeather.temp}°C</strong>{' '}
              <span style={{ color: '#cbd5e1' }}>(Sens. {activeWeather.feel}°C)</span>
            </span>
            <span className="telemetry-sep">|</span>
            <span className="telemetry-item">
              💧 HUM <strong>{activeWeather.hum}%</strong>
            </span>
            <span className="telemetry-sep">|</span>
            <span className="telemetry-item">
              ⚡ Fuga Min. <strong style={{ color: '#fca5a5' }}>{activeDiag.loss}%</strong>
            </span>
            <span className="telemetry-sep">|</span>
            <span className="telemetry-alert-badge">⚠️ {activeDiag.alert}</span>
          </div>
        </header>

        {/* MARQUESINA DE ALERTA */}
        <div className="ticker-strip">
          <EditableText
            editKey="marquee"
            value={state.texts.marquee}
            onChange={handleChangeText}
            directEdit={directEdit}
            as="div"
            className="ticker-track"
          />
        </div>

        {/* CUERPO DEL PORTAL: SIDEBAR IZQUIERDA + 6 BLOQUES */}
        <div className="portal-body">
          <aside className="portal-sidebar">
            <button
              type="button"
              className="mobile-sidebar-toggle"
              onClick={() => setMobileSidebarOpen((prev) => !prev)}
            >
              <span>☰ Menú y Banners Retro</span>
              <span>{mobileSidebarOpen ? '▴' : '▾'}</span>
            </button>

            <div className={`sidebar-collapsible ${mobileSidebarOpen ? 'mobile-open' : ''}`}>
              <div>
                <EditableText
                  editKey="sideMenuTitle"
                  value={state.texts.sideMenuTitle}
                  onChange={handleChangeText}
                  directEdit={directEdit}
                  as="div"
                  className="side-section-title"
                />
                <ul className="side-nav">
                  {(
                    [
                      ['#block-radar', 'sideNav1'],
                      ['#block-max', 'sideNav2'],
                      ['#block-player', 'sideNav3'],
                      ['#block-table', 'sideNav4'],
                      ['#block-carta', 'sideNav5'],
                      ['#block-antidoto', 'sideNav6'],
                    ] as Array<[string, TextKey]>
                  ).map(([href, key]) => (
                    <li key={key}>
                      <EditableText
                        editKey={key}
                        value={state.texts[key]}
                        onChange={handleChangeText}
                        directEdit={directEdit}
                        as="a"
                        href={href}
                        onClick={() => setMobileSidebarOpen(false)}
                      />
                    </li>
                  ))}
                </ul>
              </div>

              {/* ZONA DE BANNERS PUBLICITARIOS RETRO 2000 */}
              <div className="side-ads-zone" aria-label="Banners Publicitarios Retro">
                <EditableText
                  editKey="sideAdsTitle"
                  value={state.texts.sideAdsTitle}
                  onChange={handleChangeText}
                  directEdit={directEdit}
                  as="div"
                  className="side-section-title"
                />

                {/* Banner Ad 1: Vertical 160x320 */}
                <div className="retro-ad-frame">
                  <div className="retro-ad-label">
                    <span>AD 160×320</span>
                    <button
                      type="button"
                      className="retro-ad-upload-mini"
                      onClick={() => triggerUpload('sideAd1')}
                      title="Cargar imagen de banner vertical"
                    >
                      📷 Cargar
                    </button>
                  </div>
                  {media.sideAd1?.objectUrl ? (
                    <img
                      src={media.sideAd1.objectUrl}
                      className="retro-ad-img"
                      alt="Banner Publicitario Retro 1"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="retro-ad-sky">
                      <EditableText
                        editKey="ad1Header"
                        value={state.texts.ad1Header}
                        onChange={handleChangeText}
                        directEdit={directEdit}
                        as="div"
                        style={{
                          fontSize: 9,
                          fontWeight: 700,
                          letterSpacing: 0.5,
                          color: '#bae6fd',
                        }}
                      />
                      <div className="retro-ad-pill">Colombina</div>
                      <EditableText
                        editKey="ad1BigTitle"
                        value={state.texts.ad1BigTitle}
                        onChange={handleChangeText}
                        directEdit={directEdit}
                        as="div"
                        className="retro-ad-pixel-title"
                      />
                      <div className="retro-ad-packs">
                        <div
                          className="retro-pack-chip"
                          style={{ background: 'linear-gradient(135deg,#0ea5e9,#0284c7)' }}
                        >
                          HydraPop
                        </div>
                        <div
                          className="retro-pack-chip"
                          style={{ background: 'linear-gradient(135deg,#9333ea,#6b21a8)' }}
                        >
                          Electrolitos
                        </div>
                        <div
                          className="retro-pack-chip"
                          style={{ background: 'linear-gradient(135deg,#ef4444,#b91c1c)' }}
                        >
                          Bon Bon Bum
                        </div>
                        <div
                          className="retro-pack-chip"
                          style={{ background: 'linear-gradient(135deg,#f59e0b,#b45309)' }}
                        >
                          Nucita
                        </div>
                      </div>
                      <EditableText
                        editKey="ad1Sub"
                        value={state.texts.ad1Sub}
                        onChange={handleChangeText}
                        directEdit={directEdit}
                        as="div"
                        style={{ fontSize: 9.5, color: '#e0f2fe', lineHeight: 1.3 }}
                      />
                      <EditableText
                        editKey="ad1Cta"
                        value={state.texts.ad1Cta}
                        onChange={handleChangeText}
                        directEdit={directEdit}
                        as="a"
                        href="#block-antidoto"
                        className="retro-ad-cta"
                        onClick={() => setMobileSidebarOpen(false)}
                      />
                    </div>
                  )}
                  <EditableText
                    editKey="ad1Footer"
                    value={state.texts.ad1Footer}
                    onChange={handleChangeText}
                    directEdit={directEdit}
                    as="div"
                    className="retro-ad-foot"
                  />
                </div>

                {/* Banner Ad 2: Cuadrado 160x160 */}
                <div className="retro-ad-frame">
                  <div className="retro-ad-label">
                    <span>AD 160×160</span>
                    <button
                      type="button"
                      className="retro-ad-upload-mini"
                      onClick={() => triggerUpload('sideAd2')}
                      title="Cargar imagen de banner cuadrado"
                    >
                      📷 Cargar
                    </button>
                  </div>
                  {media.sideAd2?.objectUrl ? (
                    <img
                      src={media.sideAd2.objectUrl}
                      className="retro-ad-img"
                      alt="Banner Publicitario Retro 2"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="retro-ad-square">
                      <EditableText
                        editKey="ad2Header"
                        value={state.texts.ad2Header}
                        onChange={handleChangeText}
                        directEdit={directEdit}
                        as="div"
                        style={{
                          background: '#000000',
                          color: '#fde047',
                          fontFamily: '"Courier New", monospace',
                          fontSize: 9,
                          fontWeight: 700,
                          padding: '2px 6px',
                          border: '1px solid #fde047',
                        }}
                      />
                      <EditableText
                        editKey="ad2Title"
                        value={state.texts.ad2Title}
                        onChange={handleChangeText}
                        directEdit={directEdit}
                        as="div"
                        style={{
                          fontFamily: 'Impact, "Arial Black", sans-serif',
                          fontSize: 17,
                          letterSpacing: 0.6,
                          color: '#ffffff',
                          textShadow: '2px 2px 0 #000',
                        }}
                      />
                      <EditableText
                        editKey="ad2Sub"
                        value={state.texts.ad2Sub}
                        onChange={handleChangeText}
                        directEdit={directEdit}
                        as="div"
                        style={{ fontSize: 10, color: '#fef08a', lineHeight: 1.3 }}
                      />
                      <EditableText
                        editKey="ad2Cta"
                        value={state.texts.ad2Cta}
                        onChange={handleChangeText}
                        directEdit={directEdit}
                        as="a"
                        href="#block-antidoto"
                        className="retro-ad-cta"
                        style={{ fontSize: 9.5 }}
                        onClick={() => setMobileSidebarOpen(false)}
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </aside>

          {/* STACK DE 6 BLOQUES INDEPENDIENTES Y REORDENABLES */}
          <main className="portal-main">
            {state.order.map((blockId, idx) => {
              const isVisible = state.visible[blockId];
              return (
                <section
                  key={blockId}
                  id={`block-${blockId}`}
                  data-block={blockId}
                  className="block-wrapper"
                  style={{ display: isVisible ? 'flex' : 'none' }}
                >
                  <div className="block-move-bar">
                    <span>📦 Bloque {BLOCK_LABELS[blockId]}</span>
                    <div className="block-move-actions">
                      <button
                        type="button"
                        className="w98-btn"
                        disabled={idx === 0}
                        onClick={() => handleMoveBlockByKey(blockId, -1)}
                      >
                        ↑ Subir
                      </button>
                      <button
                        type="button"
                        className="w98-btn"
                        disabled={idx === state.order.length - 1}
                        onClick={() => handleMoveBlockByKey(blockId, 1)}
                      >
                        ↓ Bajar
                      </button>
                      <button
                        type="button"
                        className="w98-btn"
                        onClick={() => handleToggleBlockVisibility(blockId, false)}
                      >
                        👁️ Ocultar
                      </button>
                    </div>
                  </div>

                  {renderBlockContent(blockId)}
                </section>
              );
            })}
          </main>
        </div>

        {/* PIE DE PÁGINA RETRO 2001 */}
        <footer className="portal-footer">
          <div>
            <EditableText
              editKey="footerCopy"
              value={state.texts.footerCopy}
              onChange={handleChangeText}
              directEdit={directEdit}
              as="strong"
            />
            <br />
            <EditableText
              editKey="footerNote"
              value={state.texts.footerNote}
              onChange={handleChangeText}
              directEdit={directEdit}
              style={{ color: '#475569' }}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <EditableText
              editKey="counterLabel"
              value={state.texts.counterLabel}
              onChange={handleChangeText}
              directEdit={directEdit}
              style={{ fontWeight: 700 }}
            />
            <EditableText
              editKey="counterValue"
              value={state.texts.counterValue}
              onChange={handleChangeText}
              directEdit={directEdit}
              className="led-counter"
            />
            <button type="button" className="w98-btn" onClick={handleOpenFanTrap}>
              🌀{' '}
              <EditableText
                editKey="fanBtnLabel"
                value={state.texts.fanBtnLabel}
                onChange={handleChangeText}
                directEdit={directEdit}
              />
            </button>
          </div>

          <div className="retro-badges">
            <EditableText
              editKey="badge1"
              value={state.texts.badge1}
              onChange={handleChangeText}
              directEdit={directEdit}
              className="retro-badge"
            />
            <EditableText
              editKey="badge2"
              value={state.texts.badge2}
              onChange={handleChangeText}
              directEdit={directEdit}
              className="retro-badge"
            />
            <EditableText
              editKey="badge3"
              value={state.texts.badge3}
              onChange={handleChangeText}
              directEdit={directEdit}
              className="retro-badge"
            />
          </div>
        </footer>
      </div>

      {/* PANEL LATERAL CMS (5 PESTAÑAS) */}
      <CmsDrawer
        open={cmsOpen}
        activeTab={cmsTab}
        state={state}
        activeExpIdx={activeExpIdx}
        media={media}
        versions={versions}
        onClose={() => setCmsOpen(false)}
        onSwitchTab={setCmsTab}
        onChangeText={handleChangeText}
        onSelectExp={setActiveExpIdx}
        onUpdateExp={handleUpdateExp}
        onAddExp={handleAddExp}
        onDeleteExp={handleDeleteExp}
        onTriggerUpload={triggerUpload}
        onRemoveMedia={removeMediaAsset}
        onToggleLogoRemoveWhite={(checked) =>
          setState((prev) => ({ ...prev, logoRemoveWhite: checked }))
        }
        onMoveBlock={handleMoveBlock}
        onToggleBlockVisibility={handleToggleBlockVisibility}
        onOpenSaveVersion={() => setSaveVerModalOpen(true)}
        onRestoreVersion={handleRestoreVersion}
        onDeleteVersion={handleDeleteVersion}
        onExportJson={handleExportJson}
        onTriggerImportJson={() => importJsonRef.current?.click()}
        onExportMarkdown={handleExportMarkdown}
        onExportHtml={handleExportHtml}
        onResetOriginal={handleResetOriginal}
      />

      {/* MODALES WIN95 */}
      <FanTrapModal
        open={fanModalOpen}
        onClose={() => setFanModalOpen(false)}
        onGoToNevera={() => {
          document.getElementById('block-antidoto')?.scrollIntoView({ behavior: 'smooth' });
        }}
      />

      <SaveVersionModal
        open={saveVerModalOpen}
        defaultName={`Versión ${versions.length + 1} (${nowTimeStr()})`}
        onClose={() => setSaveVerModalOpen(false)}
        onSave={handleConfirmSaveVersion}
      />

      <ConfirmModal
        open={confirmDialog.open}
        title={confirmDialog.title}
        message={confirmDialog.message}
        onClose={() => setConfirmDialog((prev) => ({ ...prev, open: false }))}
        onConfirm={confirmDialog.onConfirm}
      />

      {/* TOAST DE NOTIFICACIONES */}
      <div className={`save-toast ${toastVisible ? 'show' : ''}`} role="status" aria-live="polite">
        {toastMsg || '✓ Cambios guardados'}
      </div>
    </>
  );
}
