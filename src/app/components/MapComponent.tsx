// app/components/MapComponent.tsx
"use client";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  ZoomControl,
  WMSTileLayer,
  LayersControl,
  LayerGroup,
  useMapEvents,
  useMap,
} from "react-leaflet";
import { Icon, LatLngExpression, DivIcon } from "leaflet";
import L from "leaflet";
import { Station } from "@/app/types/Station";
import Link from "next/link";
//import "leaflet/dist/leaflet.css";
import TimelineController from "./TimeLineController";
import MapLegend from "./MapLegend";

import { useRef, useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useAuth } from "@/app/hooks/useAuth";
import { useI18n } from "@/app/contexts/I18nContext";
import { UIButton } from "@/app/components/ui/button";
import { apiPath } from "@/app/config";
import {
  addUserStation,
  deleteUserStation,
  getUserStations,
} from "@/app/services/userService";
import { faTemperatureArrowUp } from "@fortawesome/free-solid-svg-icons";
import { faTemperatureArrowDown } from "@fortawesome/free-solid-svg-icons";
import { faCloudRain } from "@fortawesome/free-solid-svg-icons";
import { faSun } from "@fortawesome/free-solid-svg-icons";
import { faChartPie } from "@fortawesome/free-solid-svg-icons";
import { faMapMarkerAlt } from "@fortawesome/free-solid-svg-icons";
import { faMapPin } from "@fortawesome/free-solid-svg-icons";
import { faTint } from "@fortawesome/free-solid-svg-icons";
import { faWater } from "@fortawesome/free-solid-svg-icons";
import { faWaveSquare } from "@fortawesome/free-solid-svg-icons";
import { faFileArrowDown } from "@fortawesome/free-solid-svg-icons";

// Paleta de colores accesibles con buen contraste
const ACCESSIBLE_COLORS = [
  "#1f77b4", // Azul
  "#ff7f0e", // Naranja
  "#2ca02c", // Verde
  "#d62728", // Rojo
  "#9467bd", // Púrpura
  "#8c564b", // Marrón
  "#e377c2", // Rosa
  "#7f7f7f", // Gris
  "#bcbd22", // Amarillo oliva
  "#17becf", // Cyan
  "#aec7e8", // Azul claro
  "#ffbb78", // Naranja claro
  "#98df8a", // Verde claro
  "#ff9896", // Rojo claro
  "#c5b0d5", // Púrpura claro
];

// Función para crear íconos con color dinámico
const createColoredIcon = (color: string): DivIcon => {
  return L.divIcon({
    className: "custom-marker-icon",
    html: `
      <div style="position: relative; width: 48px; height: 48px;">
        <svg width="48" height="48" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" 
                fill="${color}" 
                stroke="#ffffff" 
                stroke-width="0.5"/>
        </svg>
      </div>
    `,
    iconSize: [48, 48],
    iconAnchor: [24, 48],
    popupAnchor: [0, -48],
  });
};

const createCommunityLabelIcon = (
  name: string,
  department?: string,
  color?: string,
): DivIcon => {
  const labelColor = color || "#C27830";

  return L.divIcon({
    className: "custom-community-label-icon",
    html: `
      <div style="display:inline-flex; flex-direction:column; align-items:center; transform:translate(-50%, -100%);">
        <div style="display:inline-flex; flex-direction:column; align-items:flex-start; gap:2px; background:rgba(255,255,255,0.94); border:1px solid ${labelColor}; border-radius:8px; padding:6px 8px; box-shadow:0 1px 4px rgba(0,0,0,0.18); white-space:nowrap;">
          <span style="font-size:12px; line-height:1.2; font-weight:700; color:#1f2937;">${name}</span>
          ${department ? `<span style="font-size:11px; line-height:1.1; color:#4b5563;">${department}</span>` : ""}
        </div>
        <span style="display:block; width:1px; height:14px; background:${labelColor}; opacity:0.9;"></span>
        <span style="display:block; width:4px; height:4px; border-radius:9999px; background:${labelColor};"></span>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
};

const MapActionButton = ({
  show,
  onClick,
}: {
  show: boolean;
  onClick?: () => void;
}) => {
  const map = useMap();

  useEffect(() => {
    if (!show || !onClick) return;

    const control = new L.Control({ position: "topright" });

    control.onAdd = () => {
      const container = L.DomUtil.create("div", "leaflet-bar leaflet-control");
      const button = L.DomUtil.create("button", "", container);

      button.type = "button";
      button.title = "Descargar capa raster de pronóstico";
      button.setAttribute("aria-label", button.title);
      button.className =
        "flex h-10 w-10 items-center justify-center rounded-md border border-black bg-white text-black shadow-md transition-colors hover:text-black/50";
      button.style.lineHeight = "1";

      // Extraer SVG del icono FontAwesome
      const [width, height, , , paths] = faFileArrowDown.icon;
      const pathString = Array.isArray(paths)
        ? (paths as string[]).map((p) => `<path d="${p}"/>`).join("")
        : `<path d="${paths as string}"/>`;

      button.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="18" height="18" fill="currentColor">${pathString}</svg>`;

      L.DomEvent.disableClickPropagation(container);
      L.DomEvent.disableScrollPropagation(container);
      L.DomEvent.on(button, "click", (event) => {
        L.DomEvent.stop(event);
        onClick();
      });

      return container;
    };

    control.addTo(map);

    return () => {
      control.remove();
    };
  }, [map, onClick, show]);

  return null;
};

const rasterLayers = [
  {
    name: "OpenStreetMap",
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution:
      '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  },
  {
    name: "Satélite",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution:
      "Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics",
  },
  {
    name: "Topográfico",
    url: "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png",
    attribution:
      'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, <a href="http://viewfinderpanoramas.org">SRTM</a> | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a>',
  },
];

interface WMSLayer {
  url: string;
  layers: string;
  format?: string;
  transparent?: boolean;
  version?: string;
  opacity?: number;
  attribution?: string;
  styles?: string;
  time?: string;
  cql_filter?: string;
  title?: string;
  unit?: string;
}

export interface AdminLayer {
  name: string;
  workspace: string;
  store: string;
  layer: string;
  level: number;
  styles: string[];
}

export interface CustomCommunityMarker {
  id: string;
  name: string;
  lat: number;
  lon: number;
  department?: string;
  color?: string;
}

interface MapComponentProps {
  center?: [number, number];
  zoom?: number;
  bounds?: [[number, number], [number, number]];
  stations?: Station[];
  wmsLayers?: WMSLayer[];
  baseLayerIndex?: number;
  showZoomControl?: boolean;
  showMarkers?: boolean;
  showTimeline?: boolean;
  onTimeChange?: (time: string) => void;
  showLegend?: boolean;
  showAdminLayer?: boolean;
  adminLayers?: AdminLayer[];
  stationData?: Record<string, any[]>;
  selectedStation?: Station | null;
  displayFormat?: string;
  onMapClick?: (lat: number, lng: number) => void;
  customMarkers?: CustomCommunityMarker[];
  showActionButton?: boolean;
  onActionButtonClick?: () => void;
}

const MapComponent = ({
  center = [4.6097, -74.0817],
  zoom = 6,
  bounds,
  stations = [],
  wmsLayers = [],
  baseLayerIndex = 0,
  showZoomControl = true,
  showMarkers = true,
  showTimeline = false,
  onTimeChange = () => {},
  showLegend = true,
  showAdminLayer = false,
  adminLayers = [],
  stationData = {},
  selectedStation = null,
  displayFormat = "YYYY-MM-DD",
  onMapClick,
  customMarkers = [],
  showActionButton = false,
  onActionButtonClick,
}: MapComponentProps) => {
  const { t, locale } = useI18n();
  const activeStations = stations.filter((station) => station.enable);
  const hasStations = activeStations.length > 0;
  const singleStationMode = activeStations.length === 1;
  const noStationsMode = activeStations.length === 0;

  const mapCenter: LatLngExpression = singleStationMode
    ? [activeStations[0].latitude, activeStations[0].longitude]
    : center;

  const mapZoom = singleStationMode ? 13 : zoom;

  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, L.Marker>>(new Map());
  const { userValidatedInfo, authenticated, loading: authLoading } = useAuth();
  const resolvedUserId = userValidatedInfo?.user?.id ?? userValidatedInfo?.id;

  // Extraer valores primitivos para el useEffect
  const centerLat = Array.isArray(mapCenter)
    ? mapCenter[0]
    : ((mapCenter as { lat: number; lng: number }).lat ?? center[0]);
  const centerLng = Array.isArray(mapCenter)
    ? mapCenter[1]
    : ((mapCenter as { lat: number; lng: number }).lng ?? center[1]);

  // Efecto general para actualizar suavemente el mapa cuando center o zoom cambian
  useEffect(() => {
    if (mapRef.current && centerLat !== undefined && centerLng !== undefined) {
      mapRef.current.setView(
        [centerLat as number, centerLng as number],
        mapZoom,
        {
          animate: true,
          duration: 0.5,
        },
      );
    }
  }, [centerLat, centerLng, mapZoom]);

  // Fix for "Map container is being reused by another instance" error during HMR/Strict Mode
  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Estado para controlar favoritos
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [loadingFavorites, setLoadingFavorites] = useState<Set<string>>(
    new Set(),
  );

  // Estado para guardar el tiempo actual de la capa
  const [currentTime, setCurrentTime] = useState<string>("");
  const currentTimeRef = useRef<string>("");

  // Usar ref para evitar múltiples cargas de favoritos
  const favoritesLoadedRef = useRef(false);

  // Calcular el mapeo de fuentes a colores usando useMemo
  const sourceColorMap = useMemo(() => {
    const uniqueSources = new Set<string>();
    activeStations.forEach((station) => {
      if (station.source_name) {
        uniqueSources.add(station.source_name);
      }
    });

    const colorMap: Record<string, string> = {};
    Array.from(uniqueSources).forEach((source, index) => {
      colorMap[source] = ACCESSIBLE_COLORS[index % ACCESSIBLE_COLORS.length];
    });

    return colorMap;
  }, [activeStations]);

  // Efecto para centrar el mapa cuando se selecciona una estación desde la búsqueda
  useEffect(() => {
    if (selectedStation && mapRef.current) {
      const map = mapRef.current;
      const marker = markersRef.current.get(selectedStation.id.toString());

      // Centrar el mapa en la estación con animación
      map.setView([selectedStation.latitude, selectedStation.longitude], 12, {
        animate: true,
        duration: 1,
      });

      // Abrir el popup del marcador si existe
      if (marker) {
        setTimeout(() => {
          marker.openPopup();
        }, 500);
      }
    }
  }, [selectedStation]);

  // Cargar favoritos del usuario autenticado
  useEffect(() => {
    const loadUserFavorites = async () => {
      // Solo cargar una vez cuando la autenticación ya terminó y el usuario está resuelto
      if (
        authLoading ||
        !authenticated ||
        !resolvedUserId ||
        favoritesLoadedRef.current
      ) {
        return;
      }

      try {
        favoritesLoadedRef.current = true;
        const userStations = await getUserStations(resolvedUserId);
        const favoriteIds = new Set(
          userStations.map((station) => station.ws_ext_id?.toString() || ""),
        );
        setFavorites(favoriteIds);
      } catch (error) {
        console.error("Error al cargar favoritos:", error);
        setFavorites(new Set());
        favoritesLoadedRef.current = false; // Permitir reintentar si falla
      }
    };

    loadUserFavorites();
  }, [authLoading, authenticated, resolvedUserId]);

  const toggleFavorite = async (stationId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();

    if (authLoading) {
      return;
    }

    if (!authenticated) {
      alert(t("map.alerts.loginRequired"));
      return;
    }

    if (!resolvedUserId) {
      alert(t("map.alerts.userMissing"));
      return;
    }

    // Encontrar userId de la misma manera que en loadUserFavorites
    const userId = resolvedUserId;
    if (!userId) {
      console.error("No se pudo encontrar userId para toggleFavorite");
      alert(t("map.alerts.userMissing"));
      return;
    }

    // Añadir a loading state
    const newLoadingFavorites = new Set(loadingFavorites);
    newLoadingFavorites.add(stationId);
    setLoadingFavorites(newLoadingFavorites);

    try {
      const isFavorite = favorites.has(stationId);

      if (isFavorite) {
        // Eliminar de favoritos
        await deleteUserStation(userId, stationId);
        const newFavorites = new Set(favorites);
        newFavorites.delete(stationId);
        setFavorites(newFavorites);
      } else {
        // Agregar a favoritos
        try {
          await addUserStation(userId, {
            ws_ext_id: stationId,
            notification: {
              email: true,
              push: false,
            },
          });
          const newFavorites = new Set(favorites);
          newFavorites.add(stationId);
          setFavorites(newFavorites);
        } catch (addError) {
          // Si el error es porque ya existe, actualizar el estado local
          if (
            addError instanceof Error &&
            addError.message.includes("favoritos")
          ) {
            const newFavorites = new Set(favorites);
            newFavorites.add(stationId);
            setFavorites(newFavorites);
            alert("Esta estación ya está en favoritos");
          } else {
            throw addError;
          }
        }
      }
    } catch (error) {
      console.error("Error al gestionar favorito:", error);
      alert("Error al actualizar favoritos. Por favor, intente de nuevo.");
    } finally {
      // Remover del loading state
      const newLoadingFavorites = new Set(loadingFavorites);
      newLoadingFavorites.delete(stationId);
      setLoadingFavorites(newLoadingFavorites);
    }
  };

  // Wrapper para onTimeChange que también actualiza el estado local
  const handleTimeChange = (time: string) => {
    currentTimeRef.current = time;
    setCurrentTime(time);
    onTimeChange(time);
  };

  const renderCommunityLabels = () =>
    customMarkers.map((marker) => (
      <Marker
        key={`custom-community-${marker.id}`}
        position={[marker.lat, marker.lon] as LatLngExpression}
        icon={createCommunityLabelIcon(
          marker.name,
          marker.department,
          marker.color,
        )}
        keyboard={false}
      />
    ));

  // Componente para manejar clics en el mapa (solo para datos espaciales)
  const MapClickHandler = () => {
    const map = useMap();

    useMapEvents({
      click: async (e) => {
        const { lat, lng } = e.latlng;
        const pixelTitle = t("map.pixel.title");
        const pixelLoading = t("map.pixel.loading");
        const pixelValueLabel = t("map.pixel.value");
        const pixelError = t("map.pixel.error");

        // Si hay una función personalizada para clics, usarla y salir
        if (onMapClick) {
          onMapClick(lat, lng);
          return;
        }

        // Solo procesar clics si hay capas WMS y no estamos en modo de estaciones
        if (wmsLayers.length === 0 || showMarkers) {
          return;
        }

        // Crear contenido HTML para el popup con estado de carga
        const popupContent = document.createElement("div");
        popupContent.className = "p-2";
        popupContent.innerHTML = `
          <div style="display:flex; flex-direction:column; gap:4px;">
            <h3 class="font-semibold text-sm">${pixelTitle}</h3>
            <div class="text-xs text-gray-600" style="display:inline-flex; align-items:center; gap:4px; line-height:1; white-space:nowrap;">
              <span style="display:inline-flex; align-items:center; justify-content:center; width:18px; height:18px; flex-shrink:0;">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="#4b5563" style="display:block; transform:translateY(-1px);">
                  <path fill-rule="evenodd" clip-rule="evenodd" d="M11.54 22.351a.75.75 0 0 0 .92 0c1.342-1.066 5.79-4.994 5.79-10.101A6.75 6.75 0 1 0 5.75 12.25c0 5.107 4.448 9.035 5.79 10.101ZM12 15.75a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" />
                </svg>
              </span>
              <span style="line-height:1;">${lat.toFixed(5)}, ${lng.toFixed(5)}</span>
            </div>
            <div class="text-sm text-gray-500" style="line-height:1.2;">${pixelLoading}</div>
          </div>
        `;

        // Mostrar popup inmediatamente
        const popup = L.popup()
          .setLatLng([lat, lng])
          .setContent(popupContent)
          .openOn(map);

        // Obtener el valor del píxel
        try {
          const layer = wmsLayers[0];
          const bounds = map.getBounds();
          const size = map.getSize();

          // Construir la URL de GetFeatureInfo
          const point = map.latLngToContainerPoint(e.latlng);

          // Para WMS 1.3.0 con EPSG:4326, el orden del BBOX es: miny,minx,maxy,maxx (lat,lon,lat,lon)
          const bbox = `${bounds.getSouth()},${bounds.getWest()},${bounds.getNorth()},${bounds.getEast()}`;

          // Verificar que tengamos el tiempo (desde el estado o desde la capa)
          const timeToUse = currentTimeRef.current || currentTime || layer.time;

          const params = new URLSearchParams({
            SERVICE: "WMS",
            VERSION: layer.version || "1.3.0",
            REQUEST: "GetFeatureInfo",
            LAYERS: layer.layers,
            QUERY_LAYERS: layer.layers,
            STYLES: layer.styles || "",
            BBOX: bbox,
            WIDTH: size.x.toString(),
            HEIGHT: size.y.toString(),
            CRS: "EPSG:4326",
            FORMAT: "image/png",
            TRANSPARENT: "true",
            INFO_FORMAT: "application/json",
            FEATURE_COUNT: "1",
            I: Math.floor(point.x).toString(),
            J: Math.floor(point.y).toString(),
          });

          // Agregar parámetros adicionales si existen
          if (timeToUse) {
            params.append("TIME", timeToUse);
          }

          const url = apiPath(`/api/wms?proxyTo=${encodeURIComponent(layer.url)}&${params.toString()}`);
          const response = await fetch(url);
          const data = await response.json();

          let pixelValue = t("map.pixel.noData");

          if (data.features && data.features.length > 0) {
            const properties = data.features[0].properties;
            const grayIndex = properties.GRAY_INDEX;

            if (grayIndex !== null && grayIndex !== undefined) {
              // GRAY_INDEX contiene el valor real del pixel
              pixelValue = Number(grayIndex).toFixed(2);
            }
          }

          // Determinar la unidad a mostrar
          const unit = layer.unit || "";

          // Actualizar el contenido del popup
          popupContent.innerHTML = `
            <div style="display:flex; flex-direction:column; gap:4px;">
              <h3 class="font-semibold text-sm">${pixelTitle}</h3>
              <div class="text-xs text-gray-600" style="display:inline-flex; align-items:center; gap:4px; line-height:1; white-space:nowrap;">
                <span style="display:inline-flex; align-items:center; justify-content:center; width:18px; height:18px; flex-shrink:0;">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="#4b5563" style="display:block; transform:translateY(-1px);">
                    <path fill-rule="evenodd" clip-rule="evenodd" d="M11.54 22.351a.75.75 0 0 0 .92 0c1.342-1.066 5.79-4.994 5.79-10.101A6.75 6.75 0 1 0 5.75 12.25c0 5.107 4.448 9.035 5.79 10.101ZM12 15.75a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" />
                  </svg>
                </span>
                <span style="line-height:1;">${lat.toFixed(5)}, ${lng.toFixed(5)}</span>
              </div>
              <div class="text-sm font-medium text-gray-800" style="line-height:1.2;">
                ${pixelValueLabel}: ${pixelValue}${unit ? " " + unit : ""}
              </div>
            </div>
          `;
        } catch (error) {
          console.error("Error al obtener información del píxel:", error);
          popupContent.innerHTML = `
            <div style="display:flex; flex-direction:column; gap:4px;">
              <h3 class="font-semibold text-sm">${pixelTitle}</h3>
              <div class="text-xs text-gray-600" style="display:inline-flex; align-items:center; gap:4px; line-height:1; white-space:nowrap;">
                <span style="display:inline-flex; align-items:center; justify-content:center; width:18px; height:18px; flex-shrink:0;">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="16" height="16" fill="#4b5563" style="display:block; transform:translateY(-1px);">
                    <path fill-rule="evenodd" clip-rule="evenodd" d="M11.54 22.351a.75.75 0 0 0 .92 0c1.342-1.066 5.79-4.994 5.79-10.101A6.75 6.75 0 1 0 5.75 12.25c0 5.107 4.448 9.035 5.79 10.101ZM12 15.75a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7Z" />
                  </svg>
                </span>
                <span style="line-height:1;">${lat.toFixed(5)}, ${lng.toFixed(5)}</span>
              </div>
              <div class="text-sm text-red-600" style="line-height:1.2;">${pixelError}</div>
            </div>
          `;
        }
      },
    });

    return null;
  };

  // Función para formatear los datos de la estación para mostrar en el popup
  const renderStationData = (station: Station) => {
    const data = stationData[station.id.toString()];
    const hasData = data && data.length > 0;
    const localeTag = locale === "es" ? "es-ES" : "en-US";

    // Obtener la fecha formateada si hay datos
    const dateFormatted = hasData
      ? new Date(data[0].date).toLocaleDateString(localeTag)
      : "N/A";

    // Mapeo de medidas a iconos y configuración
    const measureConfig: Record<
      string,
      { labelKey?: string; unit?: string; icon?: any }
    > = {
      Tmax: {
        labelKey: "map.measureLabels.tmax",
        unit: "°C",
        icon: faTemperatureArrowUp,
      },
      Tmin: {
        labelKey: "map.measureLabels.tmin",
        unit: "°C",
        icon: faTemperatureArrowDown,
      },
      Prec: {
        labelKey: "map.measureLabels.prec",
        unit: "mm",
        icon: faCloudRain,
      },
      Rad: {
        labelKey: "map.measureLabels.rad",
        unit: "MJ/m²",
        icon: faSun,
      },
      Cmax: {
        labelKey: "map.measureLabels.cmax",
        unit: "mm³/seg",
        icon: faWater,
      },
      Cmin: {
        labelKey: "map.measureLabels.cmin",
        unit: "mm³/seg",
        icon: faTint,
      },
      Cmed: {
        labelKey: "map.measureLabels.cmed",
        unit: "mm³/seg",
        icon: faWaveSquare,
      },
    };

    // Helper map to translate names when short names don't match
    const labelAliasMap: Record<string, string> = {
      "maximum temperature": "map.measureLabels.tmax",
      "minimum temperature": "map.measureLabels.tmin",
      "temperatura máxima": "map.measureLabels.tmax",
      "temperatura minima": "map.measureLabels.tmin",
      precipitation: "map.measureLabels.prec",
      precipitación: "map.measureLabels.prec",
      "solar radiation": "map.measureLabels.rad",
      "radiación solar": "map.measureLabels.rad",
      "caudal mínimo diario": "map.measureLabels.cmin",
      "caudal maximo diario": "map.measureLabels.cmax",
      "caudal máximo diario": "map.measureLabels.cmax",
      "caudal medio diario": "map.measureLabels.cmed",
    };
    const getFallbackIcon = (label: string): any => {
      const lowerLabel = label.toLowerCase();
      if (lowerLabel.includes("caudal máximo")) return faWater;
      if (lowerLabel.includes("caudal mínimo")) return faTint;
      if (lowerLabel.includes("caudal medio")) return faWaveSquare;
      if (lowerLabel.includes("caudal")) return faWater;
      if (lowerLabel.includes("temperatur") && lowerLabel.includes("mínim"))
        return faTemperatureArrowDown;
      if (lowerLabel.includes("temperatur")) return faTemperatureArrowUp;
      if (lowerLabel.includes("precipita") || lowerLabel.includes("lluvia"))
        return faCloudRain;
      if (lowerLabel.includes("radiac")) return faSun;
      return null;
    };

    return (
      <div className="flex flex-col">
        <div className="flex justify-between items-center text-sm text-gray-700 mb-2">
          <span>
            {t("map.station.lastDate")}:{" "}
            <span className="font-medium">{dateFormatted}</span>
          </span>
        </div>

        <h4 className="font-semibold text-sm text-brand-green mb-1 uppercase tracking-wider">
          {t("map.station.summary")}
        </h4>

        <div className="flex flex-col gap-1">
          {!hasData ? (
            <p className="text-gray-500 text-sm italic">
              {t("map.station.noData")}
            </p>
          ) : (
            data.map((item: any, index: number) => {
              const config = measureConfig[item.measure_short_name];
              let label = config?.labelKey
                ? t(config.labelKey)
                : item.measure_name || item.measure_short_name;
              let unit = config?.unit || item.measure_unit || "";
              let icon = config?.icon;

              // Force translation if needed
              const aliasKey = labelAliasMap[label.toLowerCase()];
              if (aliasKey) {
                label = t(aliasKey);
              }

              // Try fallback icon if not found by short name
              if (!icon) {
                icon = getFallbackIcon(label);
              }

              // Override unit specifically for caudal to be formatted correctly
              if (
                label.toLowerCase().includes("caudal") &&
                (unit.includes("m^3") || unit.includes("mm^3"))
              ) {
                unit = unit.replace("^3", "³");
              }

              return (
                <div key={index} className="flex items-center text-sm mt-1">
                  <div className="w-5 flex-shrink-0 flex justify-center text-brand-green opacity-80 mr-2">
                    {icon ? (
                      <FontAwesomeIcon icon={icon} className="text-sm" />
                    ) : (
                      <span className="w-3 h-3 rounded-full bg-brand-green opacity-40"></span>
                    )}
                  </div>
                  <div className="flex justify-between w-full">
                    <span className="text-gray-700">{label}:</span>
                    <span className="font-medium ml-2 text-right">
                      {Number(item.value).toFixed(1)} {unit}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  };

  return (
    <div
      className="relative h-full w-full"
      style={{
        cursor: wmsLayers.length > 0 && !showMarkers ? "crosshair" : "grab",
      }}
    >
      <MapContainer
        center={mapCenter}
        zoom={mapZoom}
        bounds={bounds}
        className="h-full w-full"
        zoomControl={false}
        ref={mapRef}
      >
        <TileLayer
          attribution={rasterLayers[baseLayerIndex].attribution}
          url={rasterLayers[baseLayerIndex].url}
        />

        {noStationsMode && !wmsLayers.length && (
          <>
            <TileLayer
              attribution={rasterLayers[1].attribution}
              url={rasterLayers[1].url}
              opacity={0.7}
            />
            <TileLayer
              attribution={rasterLayers[2].attribution}
              url={rasterLayers[2].url}
              opacity={0.3}
            />
          </>
        )}

        {/* Capas WMS climáticas (raster) - se dibujan primero */}
        {/* Solo renderizar WMSTileLayer si showTimeline es false, ya que el timeline crea su propia capa */}
        {wmsLayers.length > 0 &&
          !showTimeline &&
          wmsLayers.map((layer, index) => (
            <WMSTileLayer
              key={`wms-${index}-${layer.layers}-${layer.time || "notime"}`}
              // include layer and time in key so React re-mounts layer when they change
              url={apiPath(`/api/wms?proxyTo=${encodeURIComponent(layer.url)}`)}
              layers={layer.layers}
              format={layer.format || "image/png"}
              transparent={layer.transparent !== false}
              version={layer.version || "1.3.0"}
              opacity={layer.opacity !== undefined ? layer.opacity : 1.0}
              styles={layer.styles || ""}
              attribution={layer.attribution || ""}
              params={
                {
                  ...(layer.time && { time: layer.time }),
                  ...(layer.cql_filter && { cql_filter: layer.cql_filter }),
                } as any
              }
            />
          ))}

        {/* Control de capas con las capas administrativas dinámicas */}
        {wmsLayers.length > 0 &&
          showAdminLayer &&
          (adminLayers.length > 0 || customMarkers.length > 0) && (
            <LayersControl position="topright">
              {adminLayers.map((adminLayer) => (
                <LayersControl.Overlay
                  key={`admin-${adminLayer.level}-${adminLayer.layer}`}
                  name={adminLayer.name}
                  checked={true}
                >
                  <WMSTileLayer
                    url={apiPath(`/api/wms?proxyTo=${encodeURIComponent(`https://geo.aclimate.org/geoserver/${adminLayer.workspace}/wms`)}`)}
                    layers={adminLayer.layer}
                    format="image/png"
                    transparent={true}
                    version="1.1.1"
                    opacity={1}
                    styles={adminLayer.styles?.[0]}
                    attribution=""
                    zIndex={1000 + adminLayer.level}
                  />
                </LayersControl.Overlay>
              ))}

              {customMarkers.length > 0 && (
                <LayersControl.Overlay
                  name={t("map.communities")}
                  checked={true}
                >
                  <LayerGroup>{renderCommunityLabels()}</LayerGroup>
                </LayersControl.Overlay>
              )}
            </LayersControl>
          )}

        {/* Manejador de clics para datos espaciales */}
        {(onMapClick || (wmsLayers.length > 0 && !showMarkers)) && (
          <MapClickHandler />
        )}

        {showTimeline && wmsLayers.length > 0 && (
          <TimelineController
            dimensionName="time"
            layer={wmsLayers[0].layers}
            onTimeChange={handleTimeChange}
            wmsUrl={wmsLayers[0].url}
            opacity={
              wmsLayers[0].opacity !== undefined ? wmsLayers[0].opacity : 1.0
            }
            displayFormat={displayFormat}
            locale={displayFormat === "MonthName" ? (locale === "es" ? "es-ES" : "en-US") : undefined}
          />
        )}

        {showLegend && wmsLayers.length > 0 && (
          <MapLegend
            wmsUrl={wmsLayers[0].url}
            layerName={wmsLayers[0].layers}
            position="bottomleft"
            avoidTimeline={showTimeline}
          />
        )}

        {showZoomControl && <ZoomControl position="topright" />}

        {showActionButton && onActionButtonClick && (
          <MapActionButton
            show={showActionButton}
            onClick={onActionButtonClick}
          />
        )}

        {showMarkers &&
          hasStations &&
          !singleStationMode &&
          activeStations.map((station) => {
            const markerColor = station.source_name
              ? sourceColorMap[station.source_name]
              : ACCESSIBLE_COLORS[0];

            return (
              <Marker
                key={station.id}
                position={
                  [station.latitude, station.longitude] as LatLngExpression
                }
                icon={createColoredIcon(markerColor)}
                ref={(ref) => {
                  if (ref) {
                    markersRef.current.set(station.id.toString(), ref);
                  }
                }}
              >
                <Popup>
                  <div className="p-4 min-w-[280px]">
                    <div className="border-b border-gray-200">
                      <h3 className="font-semibold text-lg text-brand-green">
                        {station.name}
                      </h3>
                      <p className="text-gray-600 flex items-center text-sm !m-0 !p-0">
                        <FontAwesomeIcon
                          icon={faMapMarkerAlt}
                          className="text-sm mr-1"
                        />
                        {station.admin1_name}, {station.admin2_name}
                      </p>
                    </div>

                    <div className="mb-3">
                      {/* Mostrar datos de la última fecha disponible */}
                      {renderStationData(station)}
                    </div>

                    <div className="flex justify-between items-center mt-3 pt-2">
                      <UIButton
                        variant="secondary"
                        onClick={(e) =>
                          toggleFavorite(station.id.toString(), e)
                        }
                        disabled={
                          loadingFavorites.has(station.id.toString()) ||
                          authLoading ||
                          !authenticated ||
                          !resolvedUserId
                        }
                        className={`text-xs ${
                          favorites.has(station.id.toString())
                            ? "text-[#a85a1f] border-[#bc6c25] bg-[#f8f3ee]"
                            : ""
                        }`}
                      >
                        {loadingFavorites.has(station.id.toString()) ? (
                          <div className="animate-spin h-4 w-4 mr-1 border-2 border-current border-t-transparent rounded-full"></div>
                        ) : (
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-4 w-4 mr-1"
                            viewBox="0 0 20 20"
                            fill={
                              favorites.has(station.id.toString())
                                ? "currentColor"
                                : "none"
                            }
                            stroke="currentColor"
                            strokeWidth="1.5"
                          >
                            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                          </svg>
                        )}
                        {!authenticated
                          ? t("map.favorites.login")
                          : favorites.has(station.id.toString())
                            ? t("map.favorites.saved")
                            : t("map.favorites.favorite")}
                      </UIButton>

                      <Link
                        className="flex items-center justify-center text-sm px-4 py-2 bg-[#C27830] !text-white rounded-lg hover:bg-[#A96627] transition-colors font-medium"
                        href={`/m/${station.machine_name}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <FontAwesomeIcon icon={faChartPie} className="mr-2" />
                        {t("map.dataButton")}
                      </Link>
                    </div>
                  </div>
                </Popup>
              </Marker>
            );
          })}

        {showMarkers &&
          singleStationMode &&
          activeStations.map((station) => {
            const markerColor = station.source_name
              ? sourceColorMap[station.source_name]
              : ACCESSIBLE_COLORS[0];

            return (
              <Marker
                key={station.id}
                position={
                  [station.latitude, station.longitude] as LatLngExpression
                }
                icon={createColoredIcon(markerColor)}
                ref={(ref) => {
                  if (ref) {
                    markersRef.current.set(station.id.toString(), ref);
                  }
                }}
              />
            );
          })}

        {(!showAdminLayer || wmsLayers.length === 0) && renderCommunityLabels()}

        {/* Leyenda de fuentes - solo mostrar cuando hay estaciones con marcadores */}
        {showMarkers &&
          hasStations &&
          Object.keys(sourceColorMap).length > 0 && (
            <MapLegend
              position="topright"
              title={t("map.legendSources")}
              maxHeight="200px"
            >
              <div className="space-y-1">
                {Object.entries(sourceColorMap).map(([source, color]) => (
                  <div key={source} className="flex items-center gap-2">
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"
                        fill={color}
                        stroke="#ffffff"
                        strokeWidth="0.5"
                      />
                    </svg>
                    <span className="text-xs text-gray-600">{source}</span>
                  </div>
                ))}
              </div>
            </MapLegend>
          )}
      </MapContainer>
    </div>
  );
};

export default MapComponent;
