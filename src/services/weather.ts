import { COLOMBIA_CITIES } from '../data/defaults';
import type { WeatherDiagnosis, WeatherReading } from '../types';

export function getCityWeather(
  cityId: string,
  liveWeather: Record<string, WeatherReading>
): WeatherReading {
  const base = COLOMBIA_CITIES.find((c) => c.id === cityId) || COLOMBIA_CITIES[0];
  return liveWeather[cityId] || {
    temp: base.temp,
    hum: base.hum,
    feel: base.feel,
    rainProb: base.rainProb,
  };
}

export function diagnoseWeather(w: WeatherReading): WeatherDiagnosis {
  const loss = Math.min(98, Math.max(28, Math.round(w.feel * 1.8 + w.hum * 0.32)));
  if (w.feel >= 37) return { alert: 'BOCHORNO EXTREMO', status: 'Efecto Sellado', loss };
  if (w.hum >= 68 && w.rainProb >= 40) return { alert: 'ALERTA DE DESHIDRATACIÓN', status: 'Sol de Lluvia', loss };
  return { alert: 'FUGA DE MINERALES', status: 'Calor Activo', loss };
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 3000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    clearTimeout(timer);
    return null;
  }
}

export async function detectClosestCityByIP(): Promise<string | null> {
  let geo = await fetchJsonWithTimeout<{ latitude?: string | number; longitude?: string | number }>(
    'https://get.geojs.io/v1/ip/geo.json',
    3000
  );
  if (!geo || geo.latitude === undefined) {
    geo = await fetchJsonWithTimeout<{ latitude?: string | number; longitude?: string | number }>(
      'https://ipwho.is/',
      3000
    );
  }
  if (!geo || geo.latitude === undefined || geo.longitude === undefined) return null;

  const lat = parseFloat(String(geo.latitude));
  const lon = parseFloat(String(geo.longitude));
  if (Number.isNaN(lat) || Number.isNaN(lon)) return null;

  let closest = COLOMBIA_CITIES[0];
  let minDist = Infinity;
  COLOMBIA_CITIES.forEach((c) => {
    const d = Math.hypot(c.lat - lat, c.lon - lon);
    if (d < minDist) {
      minDist = d;
      closest = c;
    }
  });
  return minDist < 12 ? closest.id : null;
}

export async function fetchLiveOpenMeteo(): Promise<Record<string, WeatherReading> | null> {
  const lats = COLOMBIA_CITIES.map((c) => c.lat).join(',');
  const lons = COLOMBIA_CITIES.map((c) => c.lon).join(',');
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability&timezone=America%2FBogota`;

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const arr = Array.isArray(data) ? data : [data];
    const next: Record<string, WeatherReading> = {};
    arr.forEach((item, idx) => {
      const city = COLOMBIA_CITIES[idx];
      if (!city || !item?.current) return;
      const t = Math.round(Number(item.current.temperature_2m));
      const h = Math.round(Number(item.current.relative_humidity_2m));
      const f = Math.round(Number(item.current.apparent_temperature));
      const r = Math.round(Number(item.current.precipitation_probability ?? city.rainProb));
      if (!Number.isNaN(t) && !Number.isNaN(h) && !Number.isNaN(f)) {
        next[city.id] = {
          temp: t,
          hum: h,
          feel: f,
          rainProb: Number.isNaN(r) ? city.rainProb : r,
        };
      }
    });
    return Object.keys(next).length > 0 ? next : null;
  } catch {
    return null;
  }
}
