import { requireNativeModule } from 'expo-modules-core';

export interface EventoRumbo {
  rumbo: number;          // 0–360°, hacia donde apunta la cámara trasera
  magnetico: number;      // el mismo rumbo sin corregir la declinación
  norteVerdadero: boolean;// true si `rumbo` ya está corregido con la ubicación
  precision: number;      // 0 (calibrar) … 3 (alta)
}

interface BrujulaCamaraNativo {
  disponible(): boolean;
  rumboActual(): number | null;
  setUbicacion(latitud: number, longitud: number, altitud: number): void;
  addListener(evento: 'onRumbo', cb: (e: EventoRumbo) => void): { remove(): void };
}

// null si el módulo nativo no está (build anterior, Expo Go, web, iOS): la
// marca de agua sale sin brújula en vez de romperse.
let modulo: BrujulaCamaraNativo | null = null;
try {
  modulo = requireNativeModule<BrujulaCamaraNativo>('BrujulaCamara');
} catch {
  modulo = null;
}

export default modulo;
