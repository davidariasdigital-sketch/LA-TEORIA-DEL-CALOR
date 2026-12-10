import React, { useEffect, useRef, useState } from 'react';
import type { Expediente, MediaRegistry, TextKey } from '../types';
import { EditableText } from './EditableText';

interface WmpPlayerProps {
  expedientes: Expediente[];
  activeIdx: number;
  media: MediaRegistry;
  blockTitle: string;
  barPrefix: string;
  chyronText: string;
  directEdit: boolean;
  onSelectExpediente: (idx: number) => void;
  onUploadVideo: () => void;
  onChangeText: (key: TextKey, val: string) => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const WmpPlayer: React.FC<WmpPlayerProps> = ({
  expedientes,
  activeIdx,
  media,
  blockTitle,
  barPrefix,
  chyronText,
  directEdit,
  onSelectExpediente,
  onUploadVideo,
  onChangeText,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSec, setCurrentSec] = useState(0);
  const [durationSec, setDurationSec] = useState(50);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isMaximized, setIsMaximized] = useState(false);
  const [showPlaylist, setShowPlaylist] = useState(false);
  const [folderFilter, setFolderFilter] = useState<'ALL' | 'A' | 'B'>('ALL');
  const [vuHeights, setVuHeights] = useState<number[]>([3, 5, 4, 6, 3]);

  const safeIdx = expedientes[activeIdx] ? activeIdx : 0;
  const exp = expedientes[safeIdx] || expedientes[0];
  const videoRec = exp ? media[`video_${exp.code}`] : undefined;
  const hasRealVideo = Boolean(videoRec?.objectUrl);
  const defaultMaxSec = exp?.folder === 'B' ? 10 : 50;

  // Reset playback state when switching expediente or video file
  useEffect(() => {
    setIsPlaying(false);
    setCurrentSec(0);
    setDurationSec(defaultMaxSec);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
  }, [safeIdx, videoRec?.objectUrl, defaultMaxSec]);

  // Simulated CRT playback timer when no real video is attached
  useEffect(() => {
    if (!isPlaying || hasRealVideo) return;
    const timer = window.setInterval(() => {
      setCurrentSec((prev) => (prev + 1 > defaultMaxSec ? 0 : prev + 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isPlaying, hasRealVideo, defaultMaxSec]);

  // Subtle retro CRT VU meter animation while playing
  useEffect(() => {
    if (!isPlaying) {
      setVuHeights([2, 3, 2, 3, 2]);
      return;
    }
    const timer = window.setInterval(() => {
      setVuHeights([
        3 + Math.floor(Math.random() * 9),
        3 + Math.floor(Math.random() * 9),
        4 + Math.floor(Math.random() * 8),
        3 + Math.floor(Math.random() * 9),
        2 + Math.floor(Math.random() * 9),
      ]);
    }, 180);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const handlePlay = () => {
    setIsMinimized(false);
    if (hasRealVideo && videoRef.current) {
      videoRef.current.play().catch(() => {});
      setIsPlaying(true);
      return;
    }
    setIsPlaying(true);
  };

  const handlePause = () => {
    if (hasRealVideo && videoRef.current) {
      videoRef.current.pause();
    }
    setIsPlaying(false);
  };

  const handleStop = () => {
    if (hasRealVideo && videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setCurrentSec(0);
  };

  const handleStep = (dir: number) => {
    let next = safeIdx + dir;
    if (next < 0) next = expedientes.length - 1;
    if (next >= expedientes.length) next = 0;
    onSelectExpediente(next);
  };

  const handleSeekClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const target = ratio * (durationSec || defaultMaxSec);
    setCurrentSec(target);
    if (hasRealVideo && videoRef.current && Number.isFinite(videoRef.current.duration)) {
      videoRef.current.currentTime = target;
    }
  };

  if (!exp) return null;

  const progressPct = durationSec > 0 ? Math.min(100, (currentSec / durationSec) * 100) : 0;
  const badgeClass =
    exp.status === 'ACTIVO'
      ? 'badge-activo'
      : exp.status === 'PRÓXIMAMENTE'
        ? 'badge-prox'
        : 'badge-clas';

  const groupA = expedientes.map((e, i) => ({ e, i })).filter((o) => o.e.folder === 'A');
  const groupB = expedientes.map((e, i) => ({ e, i })).filter((o) => o.e.folder === 'B');
  const filteredPlaylist = expedientes
    .map((e, i) => ({ e, i }))
    .filter((o) => (folderFilter === 'ALL' ? true : o.e.folder === folderFilter));

  return (
    <div className="player-block-panel">
      <EditableText
        editKey="playerBlockTitle"
        value={blockTitle}
        onChange={onChangeText}
        directEdit={directEdit}
        as="h3"
        className="ed-heading"
      />

      <div className={`wmp-center-wrap ${isMaximized ? 'maximized' : ''}`}>
        <div className="w98-win">
          <div className="w98-bar">
            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              🎬{' '}
              <EditableText
                editKey="wmpBarPrefix"
                value={barPrefix}
                onChange={onChangeText}
                directEdit={directEdit}
                as="span"
              />{' '}
              — <span>{exp.code}</span>
            </span>
            <div className="w98-tbtns">
              <button
                type="button"
                className="w98-tbtn"
                title={isMinimized ? 'Restaurar pantalla' : 'Minimizar'}
                onClick={() => setIsMinimized((prev) => !prev)}
              >
                _
              </button>
              <button
                type="button"
                className="w98-tbtn"
                title={isMaximized ? 'Tamaño normal' : 'Maximizar reproductor'}
                onClick={() => {
                  setIsMinimized(false);
                  setIsMaximized((prev) => !prev);
                }}
              >
                □
              </button>
              <button type="button" className="w98-tbtn" title="Detener" onClick={handleStop}>
                ×
              </button>
            </div>
          </div>

          {!isMinimized && (
            <div className="wmp-screen">
              {hasRealVideo && videoRec?.objectUrl ? (
                <video
                  ref={videoRef}
                  src={videoRec.objectUrl}
                  controls
                  playsInline
                  onPlay={() => setIsPlaying(true)}
                  onPause={() => setIsPlaying(false)}
                  onEnded={() => setIsPlaying(false)}
                  onLoadedMetadata={(e) => {
                    const dur = e.currentTarget.duration;
                    if (Number.isFinite(dur) && dur > 0) setDurationSec(dur);
                  }}
                  onTimeUpdate={(e) => setCurrentSec(e.currentTarget.currentTime)}
                />
              ) : (
                <div className="crt-broadcast">
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ display: 'inline-flex', alignItems: 'center' }}>
                      <span
                        style={{
                          background: isPlaying ? '#dc2626' : '#cc1f1a',
                          padding: '1px 6px',
                          fontFamily: '"Courier New", monospace',
                          fontSize: 10,
                          fontWeight: 700,
                        }}
                      >
                        {isPlaying ? '▶ LIVE // ' : '● REC // '}
                        {exp.code}
                      </span>
                      <span className="crt-vu-bars" aria-hidden="true">
                        {vuHeights.map((h, i) => (
                          <span key={i} className="crt-vu-bar" style={{ height: h }} />
                        ))}
                      </span>
                    </div>
                    <span className={`crt-status-badge ${badgeClass}`}>{exp.status}</span>
                  </div>

                  <div style={{ margin: 'auto 0', padding: '6px 2px' }}>
                    <div
                      style={{
                        fontSize: 15,
                        fontWeight: 700,
                        color: '#5ce1ff',
                        textTransform: 'uppercase',
                        marginBottom: 5,
                      }}
                    >
                      {exp.title}
                    </div>
                    <div style={{ fontSize: 11.5, lineHeight: 1.48, color: '#e5eef8' }}>
                      {exp.summary}
                    </div>
                    <div
                      style={{
                        marginTop: 8,
                        fontFamily: '"Courier New", monospace',
                        fontSize: 10,
                        color: '#fde047',
                      }}
                    >
                      FUGA DE ELECTROLITOS: <strong>{exp.loss}%</strong>
                      <div className="crt-loss-bar">
                        <div
                          className="crt-loss-fill"
                          style={{ width: `${Math.min(100, Math.max(5, exp.loss))}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="chyron-bar">
                    <EditableText
                      editKey="wmpChyronText"
                      value={chyronText}
                      onChange={onChangeText}
                      directEdit={directEdit}
                      as="span"
                    />
                    <span
                      style={{
                        background: '#000',
                        color: '#ffd54f',
                        padding: '1px 5px',
                        fontFamily: '"Courier New", monospace',
                      }}
                    >
                      {exp.duration || '00:50'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="wmp-controls">
            <button type="button" className="w98-btn" onClick={() => handleStep(-1)} title="Expediente anterior">
              ⏮
            </button>
            <button
              type="button"
              className={`w98-btn ${isPlaying ? 'w98-pressed' : ''}`}
              onClick={handlePlay}
              title="Reproducir"
            >
              ▶
            </button>
            <button type="button" className="w98-btn" onClick={handlePause} title="Pausar">
              ⏸
            </button>
            <button type="button" className="w98-btn" onClick={handleStop} title="Detener">
              ⏹
            </button>
            <button type="button" className="w98-btn" onClick={() => handleStep(1)} title="Siguiente expediente">
              ⏭
            </button>

            <select
              className="wmp-exp-select"
              value={safeIdx}
              onChange={(e) => onSelectExpediente(Number(e.target.value))}
              title="Seleccionar expediente"
            >
              <optgroup label="Carpeta A: Informes (50s)">
                {groupA.map(({ e, i }) => (
                  <option key={e.code + i} value={i}>
                    {e.code} · {e.title}
                    {media[`video_${e.code}`] ? ' 🎬' : ''}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Carpeta B: Alertas (10s)">
                {groupB.map(({ e, i }) => (
                  <option key={e.code + i} value={i}>
                    {e.code} · {e.title}
                    {media[`video_${e.code}`] ? ' 🎬' : ''}
                  </option>
                ))}
              </optgroup>
            </select>

            <div
              className="wmp-seek"
              onClick={handleSeekClick}
              title="Haz clic para adelantar o retroceder"
              role="slider"
              aria-label="Progreso de reproducción"
              aria-valuemin={0}
              aria-valuemax={Math.round(durationSec)}
              aria-valuenow={Math.round(currentSec)}
            >
              <div className="wmp-seek-fill" style={{ width: `${progressPct}%` }} />
            </div>

            <span className="wmp-clock">
              {formatClock(currentSec)} / {hasRealVideo ? formatClock(durationSec) : exp.duration || '00:50'}
            </span>

            <button
              type="button"
              className={`w98-btn ${showPlaylist ? 'w98-pressed' : ''}`}
              onClick={() => setShowPlaylist((prev) => !prev)}
              title="Ver lista completa de expedientes"
            >
              📂 Lista ({expedientes.length})
            </button>

            <button
              type="button"
              className="w98-btn"
              onClick={onUploadVideo}
              title="Subir archivo .MP4 o .WEBM"
            >
              🎬 Subir .MP4
            </button>
          </div>

          {showPlaylist && (
            <div className="wmp-playlist-bar">
              <div className="wmp-playlist-tabs">
                <strong style={{ fontSize: 10.5, color: '#000080' }}>
                  Archivo de Expedientes ({filteredPlaylist.length})
                </strong>
                <div style={{ display: 'flex', gap: 3 }}>
                  <button
                    type="button"
                    className={`w98-btn ${folderFilter === 'ALL' ? 'w98-pressed' : ''}`}
                    onClick={() => setFolderFilter('ALL')}
                  >
                    Todos ({expedientes.length})
                  </button>
                  <button
                    type="button"
                    className={`w98-btn ${folderFilter === 'A' ? 'w98-pressed' : ''}`}
                    onClick={() => setFolderFilter('A')}
                  >
                    Carpeta A · 50s ({groupA.length})
                  </button>
                  <button
                    type="button"
                    className={`w98-btn ${folderFilter === 'B' ? 'w98-pressed' : ''}`}
                    onClick={() => setFolderFilter('B')}
                  >
                    Carpeta B · 10s ({groupB.length})
                  </button>
                </div>
              </div>

              <div className="wmp-playlist-grid">
                {filteredPlaylist.map(({ e, i }) => (
                  <button
                    type="button"
                    key={e.code + i}
                    className={`wmp-playlist-item ${i === safeIdx ? 'active' : ''}`}
                    onClick={() => onSelectExpediente(i)}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <strong>{e.code}</strong> · {e.title}
                    </span>
                    <span
                      style={{
                        fontFamily: '"Courier New", monospace',
                        fontSize: 9,
                        flexShrink: 0,
                        opacity: 0.9,
                      }}
                    >
                      {media[`video_${e.code}`] ? '🎬 ' : ''}
                      {e.duration}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
