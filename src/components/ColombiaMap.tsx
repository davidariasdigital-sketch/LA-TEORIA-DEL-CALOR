import React, { useEffect, useRef, useState, useCallback } from 'react';
import L from 'leaflet';
import * as topojson from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, Polygon, MultiPolygon } from 'geojson';
import { COLOMBIA_CITIES, FALLBACK_COLOMBIA_GEOJSON } from '../data/defaults';
import { getCityWeather } from '../services/weather';
import type { MapMode, TextKey, WeatherReading } from '../types';
import { EditableText } from './EditableText';

interface ColombiaMapProps {
  activeCityId: string;
  mapMode: MapMode;
  liveWeather: Record<string, WeatherReading>;
  customMapUrl?: string;
  caption: string;
  directEdit: boolean;
  isRefreshingWeather: boolean;
  lastWeatherSync: string | null;
  layoutSignal: string;
  onSelectCity: (cityId: string) => void;
  onChangeMapMode: (mode: MapMode) => void;
  onUploadCustomMap: () => void;
  onRefreshWeather: () => void;
  onChangeText: (key: TextKey, val: string) => void;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const ColombiaMap: React.FC<ColombiaMapProps> = ({
  activeCityId,
  mapMode,
  liveWeather,
  customMapUrl,
  caption,
  directEdit,
  isRefreshingWeather,
  lastWeatherSync,
  layoutSignal,
  onSelectCity,
  onChangeMapMode,
  onUploadCustomMap,
  onRefreshWeather,
  onChangeText,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const leafletMapRef = useRef<L.Map | null>(null);
  const tileIRRef = useRef<L.TileLayer | null>(null);
  const tileSatRef = useRef<L.TileLayer | null>(null);
  const borderGeoLayerRef = useRef<L.GeoJSON | null>(null);
  const weatherIconGroupRef = useRef<L.LayerGroup | null>(null);
  const cityMarkersRef = useRef<Record<string, L.Marker>>({});
  const colombiaFeatureRef = useRef<Feature<Polygon | MultiPolygon>>(FALLBACK_COLOMBIA_GEOJSON);
  const radarAngleRef = useRef<number>(0);

  // Refs for latest props inside animation loop and event callbacks
  const mapModeRef = useRef<MapMode>(mapMode);
  const liveWeatherRef = useRef<Record<string, WeatherReading>>(liveWeather);
  const activeCityIdRef = useRef<string>(activeCityId);
  const onSelectCityRef = useRef(onSelectCity);

  mapModeRef.current = mapMode;
  liveWeatherRef.current = liveWeather;
  activeCityIdRef.current = activeCityId;
  onSelectCityRef.current = onSelectCity;

  const [coordReadout, setCoordReadout] = useState('LAT 04.57° N · LON 74.29° W');

  const buildCityDivIcon = useCallback(
    (city: (typeof COLOMBIA_CITIES)[number], isActive: boolean) => {
      const data = getCityWeather(city.id, liveWeatherRef.current);
      return L.divIcon({
        className: '',
        iconSize: [10, 10],
        iconAnchor: [5, 5],
        html: `<div class="city-pin-badge">
          <span class="city-dot ${isActive ? 'active' : ''}"></span>
          <span class="city-lbl ${isActive ? 'active' : ''}">${escapeHtml(city.name)} ${data.temp}°</span>
        </div>`,
      });
    },
    []
  );

  const redrawThermalCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const map = leafletMapRef.current;
    if (!canvas || !map || !canvas.parentElement) return;

    const rect = canvas.parentElement.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    const targetW = Math.round(rect.width);
    const targetH = Math.round(rect.height);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const mode = mapModeRef.current;

    if (mode === 'ir') {
      ctx.save();
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.22)';
      ctx.lineWidth = 1;
      for (let lat = -6; lat <= 16; lat += 2) {
        const p1 = map.latLngToContainerPoint([lat, -84]);
        const p2 = map.latLngToContainerPoint([lat, -64]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      for (let lon = -82; lon <= -66; lon += 2) {
        const p1 = map.latLngToContainerPoint([16, lon]);
        const p2 = map.latLngToContainerPoint([-6, lon]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.save();
    const geom = colombiaFeatureRef.current?.geometry;
    if (geom) {
      ctx.beginPath();
      const polys = geom.type === 'Polygon' ? [geom.coordinates] : geom.coordinates;
      polys.forEach((poly) => {
        poly.forEach((ring) => {
          ring.forEach((coord, idx) => {
            const pt = map.latLngToContainerPoint([coord[1], coord[0]]);
            if (idx === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
          });
          ctx.closePath();
        });
      });
      ctx.clip();
    }

    const alphaMul = mode === 'ir' ? 0.85 : 0.36;
    if (mode === 'ir') {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.32)';
      ctx.fillRect(0, 0, W, H);
    }

    COLOMBIA_CITIES.forEach((c) => {
      const w = getCityWeather(c.id, liveWeatherRef.current);
      const pt = map.latLngToContainerPoint([c.lat, c.lon]);
      const radius = Math.max(26, (map.getZoom() - 2.2) * 20);
      const intensity = Math.min(1, Math.max(0.2, (w.feel - 18) / 24));
      const g = ctx.createRadialGradient(pt.x, pt.y, 2, pt.x, pt.y, radius);
      if (intensity > 0.65) {
        g.addColorStop(0, `rgba(255, 23, 0, ${0.95 * alphaMul})`);
        g.addColorStop(0.45, `rgba(255, 115, 0, ${0.8 * alphaMul})`);
        g.addColorStop(0.8, `rgba(250, 204, 21, ${0.45 * alphaMul})`);
        g.addColorStop(1, 'rgba(250, 204, 21, 0)');
      } else {
        g.addColorStop(0, `rgba(255, 145, 0, ${0.85 * alphaMul})`);
        g.addColorStop(0.55, `rgba(250, 204, 21, ${0.55 * alphaMul})`);
        g.addColorStop(1, 'rgba(34, 197, 94, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, radius, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();

    if (mode === 'ir') {
      const center = map.latLngToContainerPoint([4.5, -73.8]);
      const r = Math.max(W, H) * 0.62;
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.rotate(radarAngleRef.current);
      const sweep = ctx.createLinearGradient(0, 0, r, 0);
      sweep.addColorStop(0, 'rgba(74, 222, 128, 0.25)');
      sweep.addColorStop(1, 'rgba(74, 222, 128, 0)');
      ctx.fillStyle = sweep;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, r, -0.22, 0.04);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Active city radar target ring
    const activeCity = COLOMBIA_CITIES.find((c) => c.id === activeCityIdRef.current);
    if (activeCity) {
      const pt = map.latLngToContainerPoint([activeCity.lat, activeCity.lon]);
      const pulse = 14 + Math.sin(radarAngleRef.current * 4) * 5;
      ctx.save();
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.78)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }, []);

  // Initialize Leaflet once
  useEffect(() => {
    const container = mapContainerRef.current;
    if (!container || leafletMapRef.current) return;

    const map = L.map(container, {
      center: [4.3, -73.6],
      zoom: 5,
      minZoom: 4,
      maxZoom: 9,
      zoomControl: true,
      attributionControl: false,
    });
    leafletMapRef.current = map;

    L.control.scale({ metric: true, imperial: false, position: 'bottomleft' }).addTo(map);

    const tileIR = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Shaded_Relief/MapServer/tile/{z}/{y}/{x}',
      { opacity: 0.45 }
    );
    const tileSat = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      { opacity: 0.94 }
    );
    tileIRRef.current = tileIR;
    tileSatRef.current = tileSat;

    const weatherIcons = L.layerGroup([
      L.marker([11.5, -76.3], {
        interactive: false,
        icon: L.divIcon({ className: '', html: '<div style="font-size:18px;filter:drop-shadow(1px 2px 2px #000);">☀️</div>' }),
      }),
      L.marker([6.8, -75.8], {
        interactive: false,
        icon: L.divIcon({ className: '', html: '<div style="font-size:17px;filter:drop-shadow(1px 2px 2px #000);">🌦️</div>' }),
      }),
      L.marker([3.8, -78.2], {
        interactive: false,
        icon: L.divIcon({ className: '', html: '<div style="font-size:17px;filter:drop-shadow(1px 2px 2px #000);">⛅</div>' }),
      }),
      L.marker([-0.5, -72.0], {
        interactive: false,
        icon: L.divIcon({ className: '', html: '<div style="font-size:17px;filter:drop-shadow(1px 2px 2px #000);">🌧️</div>' }),
      }),
    ]);
    weatherIconGroupRef.current = weatherIcons;

    const applyBorders = (features: Feature[]) => {
      if (!leafletMapRef.current) return;
      if (borderGeoLayerRef.current) {
        leafletMapRef.current.removeLayer(borderGeoLayerRef.current);
      }
      const layer = L.geoJSON(
        { type: 'FeatureCollection', features } as GeoJSON.FeatureCollection,
        {
          style: (feat) => {
            const isCO = String(feat?.id ?? '').padStart(3, '0') === '170';
            return {
              color: isCO ? '#ffffff' : 'rgba(255,255,255,0.55)',
              weight: isCO ? 1.8 : 1.0,
              fillColor: isCO ? '#f97316' : '#15803d',
              fillOpacity: isCO ? 0.12 : 0.22,
            };
          },
        }
      ).addTo(leafletMapRef.current);
      borderGeoLayerRef.current = layer;
    };

    // Draw fallback immediately so borders are instant
    applyBorders([FALLBACK_COLOMBIA_GEOJSON]);

    // Upgrade to official 50m World-Atlas TopoJSON when available
    let cancelled = false;
    fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((worldTopo: Topology<{ countries: GeometryCollection }> | null) => {
        if (cancelled || !worldTopo || !leafletMapRef.current) return;
        const countries = topojson.feature(worldTopo, worldTopo.objects.countries);
        if (countries.type !== 'FeatureCollection') return;
        const regionalIds = new Set(['170', '591', '862', '076', '604', '218']);
        const fetched = countries.features.filter((f) => regionalIds.has(String(f.id).padStart(3, '0')));
        const co = countries.features.find((f) => String(f.id).padStart(3, '0') === '170');
        if (fetched.length > 0 && co && (co.geometry.type === 'Polygon' || co.geometry.type === 'MultiPolygon')) {
          colombiaFeatureRef.current = co as Feature<Polygon | MultiPolygon>;
          applyBorders(fetched);
          redrawThermalCanvas();
        }
      })
      .catch(() => {
        // Fallback already applied
      });

    // City pins
    COLOMBIA_CITIES.forEach((c) => {
      const marker = L.marker([c.lat, c.lon], {
        icon: buildCityDivIcon(c, c.id === activeCityIdRef.current),
      }).addTo(map);
      marker.on('click', () => onSelectCityRef.current(c.id));
      cityMarkersRef.current[c.id] = marker;
    });

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      const lat = e.latlng.lat;
      const lon = e.latlng.lng;
      setCoordReadout(
        `LAT ${Math.abs(lat).toFixed(2)}° ${lat >= 0 ? 'N' : 'S'} · LON ${Math.abs(lon).toFixed(2)}° ${lon >= 0 ? 'E' : 'W'}`
      );
    });

    map.on('move zoom resize moveend', redrawThermalCanvas);

    // ResizeObserver keeps Leaflet and canvas perfectly aligned on layout/mobile changes
    const ro = new ResizeObserver(() => {
      map.invalidateSize();
      redrawThermalCanvas();
    });
    ro.observe(container);

    // Radar sweep loop
    let rafId = 0;
    const tick = () => {
      radarAngleRef.current = (radarAngleRef.current + 0.014) % (Math.PI * 2);
      redrawThermalCanvas();
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      map.remove();
      leafletMapRef.current = null;
      cityMarkersRef.current = {};
    };
  }, [buildCityDivIcon, redrawThermalCanvas]);

  // Sync mapMode (IR vs Sat)
  useEffect(() => {
    const map = leafletMapRef.current;
    const tileIR = tileIRRef.current;
    const tileSat = tileSatRef.current;
    const weatherIcons = weatherIconGroupRef.current;
    if (!map || !tileIR || !tileSat || !weatherIcons) return;

    if (mapMode === 'ir') {
      if (map.hasLayer(tileSat)) map.removeLayer(tileSat);
      if (map.hasLayer(weatherIcons)) map.removeLayer(weatherIcons);
      if (!map.hasLayer(tileIR)) tileIR.addTo(map);
    } else {
      if (map.hasLayer(tileIR)) map.removeLayer(tileIR);
      if (!map.hasLayer(tileSat)) tileSat.addTo(map);
      if (!map.hasLayer(weatherIcons)) weatherIcons.addTo(map);
    }
    if (borderGeoLayerRef.current) borderGeoLayerRef.current.bringToFront();
    redrawThermalCanvas();
  }, [mapMode, redrawThermalCanvas]);

  // Refresh city pins & pan when activeCityId or liveWeather updates
  useEffect(() => {
    COLOMBIA_CITIES.forEach((c) => {
      const m = cityMarkersRef.current[c.id];
      if (m) m.setIcon(buildCityDivIcon(c, c.id === activeCityId));
    });
    redrawThermalCanvas();
  }, [activeCityId, liveWeather, buildCityDivIcon, redrawThermalCanvas]);

  // Smooth pan when selected city changes
  const prevCityRef = useRef(activeCityId);
  useEffect(() => {
    if (prevCityRef.current === activeCityId) return;
    prevCityRef.current = activeCityId;
    const city = COLOMBIA_CITIES.find((c) => c.id === activeCityId);
    if (city && leafletMapRef.current) {
      leafletMapRef.current.panTo([city.lat, city.lon], { animate: true });
    }
  }, [activeCityId]);

  // Invalidate size when container layout/order/mobile changes
  useEffect(() => {
    const t = setTimeout(() => {
      if (leafletMapRef.current) {
        leafletMapRef.current.invalidateSize();
        redrawThermalCanvas();
      }
    }, 150);
    return () => clearTimeout(t);
  }, [layoutSignal, redrawThermalCanvas]);

  const handleResetZoom = () => {
    if (leafletMapRef.current) {
      leafletMapRef.current.setView([4.3, -73.6], 5, { animate: true });
    }
  };

  return (
    <div className="radar-console">
      <div className="map-stage-box">
        <div className="map-topbar">
          <span>{coordReadout}</span>
          <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`map-mode-btn ${mapMode === 'ir' ? 'active' : ''}`}
              onClick={() => onChangeMapMode('ir')}
            >
              Infrarrojo
            </button>
            <button
              type="button"
              className={`map-mode-btn ${mapMode === 'sat' ? 'active' : ''}`}
              onClick={() => onChangeMapMode('sat')}
            >
              Satélite
            </button>
            <button type="button" className="map-mode-btn" onClick={handleResetZoom}>
              ⌖ Reset Zoom
            </button>
            <button
              type="button"
              className="map-mode-btn"
              onClick={onRefreshWeather}
              disabled={isRefreshingWeather}
              title="Actualizar clima en vivo desde Open-Meteo"
            >
              {isRefreshingWeather ? '↻ Sincronizando...' : '↻ Clima Vivo'}
            </button>
          </div>
        </div>

        <div className="map-viewport">
          <div ref={mapContainerRef} className="colombia-map-el" />
          <canvas ref={canvasRef} className="thermal-overlay-canvas" />
          {customMapUrl && (
            <div className="custom-map-overlay">
              <img src={customMapUrl} alt="Mapa Personalizado" referrerPolicy="no-referrer" />
            </div>
          )}

          <div className="map-legend-overlay" aria-hidden="true">
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
              <span>18°C</span>
              <span>BOCHORNO</span>
              <span>42°C</span>
            </div>
            <div className="map-legend-bar" />
          </div>

          <button
            type="button"
            className="inline-media-btn"
            style={{ bottom: 8, right: 8 }}
            onClick={onUploadCustomMap}
          >
            📷 Mapa Estático
          </button>
        </div>

        <div className="map-caption-bar">
          <EditableText
            editKey="mapCaption"
            value={caption}
            onChange={onChangeText}
            directEdit={directEdit}
            as="span"
            style={{ flex: 1, textAlign: 'center' }}
          />
          {lastWeatherSync && (
            <span
              style={{
                fontFamily: '"Courier New", monospace',
                fontSize: 9.5,
                color: '#86efac',
                fontWeight: 700,
              }}
            >
              OPEN-METEO · {lastWeatherSync}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
