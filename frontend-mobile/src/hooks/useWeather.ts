/**
 * useWeather.ts
 * Real-time weather based on device GPS using Open-Meteo (free, no API key).
 * Reverse-geocodes city name via Mapbox.
 */

import { useState, useEffect, useRef } from 'react';
import * as Location from 'expo-location';

const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN ?? '';

// WMO Weather interpretation codes → French label + icon key
const WMO_CODES: Record<number, { label: string; icon: 'sun' | 'cloud-sun' | 'cloud' | 'rain' | 'storm' | 'snow' | 'fog' }> = {
  0: { label: 'Ensoleillé', icon: 'sun' },
  1: { label: 'Peu nuageux', icon: 'cloud-sun' },
  2: { label: 'Partiellement nuageux', icon: 'cloud-sun' },
  3: { label: 'Nuageux', icon: 'cloud' },
  45: { label: 'Brouillard', icon: 'fog' },
  48: { label: 'Brouillard givrant', icon: 'fog' },
  51: { label: 'Bruine légère', icon: 'rain' },
  53: { label: 'Bruine', icon: 'rain' },
  55: { label: 'Bruine dense', icon: 'rain' },
  61: { label: 'Pluie légère', icon: 'rain' },
  63: { label: 'Pluie', icon: 'rain' },
  65: { label: 'Pluie forte', icon: 'rain' },
  71: { label: 'Neige légère', icon: 'snow' },
  73: { label: 'Neige', icon: 'snow' },
  75: { label: 'Neige forte', icon: 'snow' },
  80: { label: 'Averses', icon: 'rain' },
  81: { label: 'Averses modérées', icon: 'rain' },
  82: { label: 'Averses violentes', icon: 'rain' },
  95: { label: 'Orage', icon: 'storm' },
  96: { label: 'Orage & grêle', icon: 'storm' },
  99: { label: 'Orage violent', icon: 'storm' },
};

export interface WeatherData {
  city: string;
  temperature: number;
  description: string;
  icon: 'sun' | 'cloud-sun' | 'cloud' | 'rain' | 'storm' | 'snow' | 'fog';
}

export function useWeather() {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const fetched = useRef(false);

  useEffect(() => {
    if (fetched.current) return;
    fetched.current = true;

    (async () => {
      try {
        // Request location permission
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setLoading(false);
          return;
        }

        // Get current position
        const loc = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        const { latitude, longitude } = loc.coords;

        // Fetch weather + city name in parallel
        const [weatherRes, cityName] = await Promise.all([
          fetchWeather(latitude, longitude),
          fetchCityName(latitude, longitude),
        ]);

        if (weatherRes) {
          setWeather({
            city: cityName || 'Ma position',
            temperature: Math.round(weatherRes.temperature),
            description: weatherRes.description,
            icon: weatherRes.icon,
          });
        }
      } catch (e) {
        console.warn('[useWeather]', e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return { weather, loading };
}

async function fetchWeather(lat: number, lng: number) {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();

    const current = data.current;
    if (!current) return null;

    const code = current.weather_code as number;
    const wmo = WMO_CODES[code] || { label: 'Inconnu', icon: 'cloud' as const };

    return {
      temperature: current.temperature_2m as number,
      description: wmo.label,
      icon: wmo.icon,
    };
  } catch {
    return null;
  }
}

async function fetchCityName(lat: number, lng: number): Promise<string | null> {
  if (!MAPBOX_TOKEN) return null;
  try {
    const url = `https://api.mapbox.com/search/searchbox/v1/reverse?longitude=${lng}&latitude=${lat}&access_token=${MAPBOX_TOKEN}&language=fr&country=DZ&limit=1&types=place`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    const feature = data.features?.[0];
    return feature?.properties?.name || null;
  } catch {
    return null;
  }
}
