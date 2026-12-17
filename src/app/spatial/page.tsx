// page.tsx
"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import dynamic from "next/dynamic";
import { COUNTRY_NAME, GEOSERVER_URL, apiPath } from "@/app/config";
import { useCountry } from "@/app/contexts/CountryContext";
import {
  spatialService,
  IndicatorCategory,
  Indicator,
} from "@/app/services/spatialService";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useBranchConfig } from "@/app/configs/index";
import { UIButton } from "@/app/components/ui/button";
import {
  faDatabase,
  faFileArrowDown,
  faDownload,
  faFileText,
} from "@fortawesome/free-solid-svg-icons";
import HydrologicalIndicatorsSection from "@/app/components_special/amazonas/HydrologicalIndicatorsSection";
import type {
  AdminLayer,
  CustomCommunityMarker,
} from "@/app/components/MapComponent";
import { useI18n } from "@/app/contexts/I18nContext";
import type { Locale } from "@/app/i18n/i18n";

/** IDs de indicadores que NO son espaciales (no tienen capa en el mapa).
 *  Vaciar este array para restaurarlos. */
const NON_SPATIAL_INDICATOR_IDS = new Set([18, 19, 20, 21, 22, 23, 24, 25, 26]);

// Cargar el mapa dinámicamente sin SSR
const MapComponent = dynamic(() => import("@/app/components/MapComponent"), {
  ssr: false,
  loading: () => (
    <div className="h-80 w-full flex items-center justify-center bg-gray-100 rounded-lg">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-green"></div>
    </div>
  ),
});

interface RasterFileInfo {
  url: string;
  layer: string;
  time: string;
  title: string;
}

interface LayerInfo {
  name: string;
  title: string;
  variable: string;
  available: boolean;
}

// Información de tooltip para cada variable climática
const variableInfo: Record<string, string> = {
  "Temperatura máxima": "spatial.variableInfo.tmax",
  Precipitación: "spatial.variableInfo.prec",
  "Temperatura mínima": "spatial.variableInfo.tmin",
  "Radiación solar": "spatial.variableInfo.rad",
  Evapotranspiración: "spatial.variableInfo.et0",
};

// Descripciones detalladas para cada variable climática
const variableDescriptions: Record<string, string> = {
  Precipitación: "spatial.variableDescriptions.prec",
  "Temperatura máxima": "spatial.variableDescriptions.tmax",
  "Temperatura mínima": "spatial.variableDescriptions.tmin",
  "Radiación solar": "spatial.variableDescriptions.rad",
  Evapotranspiración: "spatial.variableDescriptions.et0",
};

// Descripciones para indicadores climáticos específicos
const indicatorDescriptions: Record<string, string> = {
  "Annual maximum of daily maximum temperature":
    "Este mapa muestra el valor más alto de temperatura máxima registrado en cada zona durante el año. Recorre las áreas coloreadas para identificar regiones más cálidas y compara distintos años usando la fecha.",
  "Tropical nights":
    "Consulta cuántas noches del año registran temperaturas elevadas en cada región. Usa el mapa para identificar zonas donde las noches cálidas son más frecuentes y ajusta la fecha para analizar su evolución en el tiempo.",
};

// Mapeo de códigos de país a códigos usados en geoserver
const countryCodeMap: Record<string, string> = {
  "1": "co", // Colombia
  "2": "hn", // Honduras
  "3": "st", // SAT AMAZONIA
  "4": "ni", // Nicaragua
  "5": "sv", // El Salvador
  "6": "gt", // Guatemala
  "7": "pe", // Peru
  "8": "ao", // Angola
  "9": "zm", // Zambia
  "10": "tz", // Tanzania
  "11": "mw", // Malawi
};

// Opciones de período para indicadores
const indicatorPeriodOptions = [
  { value: "daily", labelKey: "spatial.period.daily" },
  { value: "monthly", labelKey: "spatial.period.monthly" },
  { value: "annual", labelKey: "spatial.period.annual" },
  { value: "seasonal", labelKey: "spatial.period.seasonal" },
  { value: "decadal", labelKey: "spatial.period.decadal" },
  { value: "other", labelKey: "spatial.period.other" },
];

const agroDepartmentOptions = [
  { value: "amazonas", label: "Amazonas" },
  { value: "caqueta", label: "Caquetá" },
  { value: "putumayo", label: "Putumayo" },
];

const normalizeText = (text: string) =>
  text
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/\s+/g, " ")
    .replace(/[\u0300-\u036f]/g, "");

const isScenarioCategory = (category: IndicatorCategory) => {
  const normalizedName = normalizeText(category.name || "");
  return normalizedName.includes("escenario");
};

const isAgroclimaticCategory = (category: IndicatorCategory) => {
  const normalizedName = normalizeText(category.name || "");
  const normalizedDescription = normalizeText(category.description || "");

  // En SAT, esta categoría debe mostrarse en el acordeón agroclimático
  const isMeteorologicalAgriculturalDrought = normalizedName.includes(
    "sequia meteorologica y agricola",
  );

  return (
    isMeteorologicalAgriculturalDrought ||
    normalizedName.includes("agro") ||
    normalizedDescription.includes("agro") ||
    normalizedName.includes("agricol") ||
    normalizedDescription.includes("agricol")
  );
};

const formatLayerMonthLabel = (dateStr: string, locale: Locale): string => {
  const [year, month, day] = dateStr.split("-");
  const dateObj = new Date(
    Date.UTC(parseInt(year), parseInt(month) - 1, parseInt(day)),
  );
  const localeTag = locale === "es" ? "es-ES" : "en-US";
  return new Intl.DateTimeFormat(localeTag, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(dateObj);
};

const AMAZONIA_COMMUNITY_MARKERS: CustomCommunityMarker[] = [
  {
    id: "amazonas_el_progreso",
    name: "El progreso",
    department: "Amazonas",
    lat: -4.01487,
    lon: -70.11267,
    color: "#0f766e",
  },
  {
    id: "amazonas_loma_linda",
    name: "Loma Linda",
    department: "Amazonas",
    lat: -3.79104,
    lon: -70.42497,
    color: "#0f766e",
  },
  {
    id: "amazonas_maloka_yaguas",
    name: "Maloka Yaguas",
    department: "Amazonas",
    lat: -4.01807,
    lon: -70.10704,
    color: "#0f766e",
  },
  {
    id: "amazonas_nuevo_jardin",
    name: "Nuevo Jardin",
    department: "Amazonas",
    lat: -4.00604,
    lon: -70.13428,
    color: "#0f766e",
  },
  {
    id: "amazonas_nuevo_paraiso",
    name: "Nuevo Paraiso",
    department: "Amazonas",
    lat: -3.75821,
    lon: -70.40201,
    color: "#0f766e",
  },
  {
    id: "amazonas_san_francisco",
    name: "San Francisco",
    department: "Amazonas",
    lat: -3.76334,
    lon: -70.39101,
    color: "#0f766e",
  },
  {
    id: "amazonas_santa_sofia",
    name: "Santa Sofia",
    department: "Amazonas",
    lat: -4.00521,
    lon: -70.13175,
    color: "#0f766e",
  },
  {
    id: "amazonas_santa_teresita",
    name: "Santa Teresita",
    department: "Amazonas",
    lat: -3.74929,
    lon: -70.42415,
    color: "#0f766e",
  },
  {
    id: "caqueta_alto_zabaleta",
    name: "Alto Zabaleta",
    department: "Caquetá",
    lat: 1.24683,
    lon: -76.20804,
    color: "#c27830",
  },
  {
    id: "caqueta_la_alberto",
    name: "La Alberto",
    department: "Caquetá",
    lat: 1.13469,
    lon: -76.19996,
    color: "#c27830",
  },
  {
    id: "caqueta_la_primavera",
    name: "La Primavera",
    department: "Caquetá",
    lat: 1.16317,
    lon: -76.19873,
    color: "#c27830",
  },
  {
    id: "caqueta_resguardo_san_miguel",
    name: "Resguardo San Miguel",
    department: "Caquetá",
    lat: 1.14353,
    lon: -76.25037,
    color: "#c27830",
  },
  {
    id: "resguardo_yarinal",
    name: "Resguardo Yarinal",
    department: "Putumayo",
    lat: 0.26754,
    lon: -76.82698,
    color: "#28b117",
  },
  {
    id: "resguardo_campoalegre_del_afilador",
    name: "Resguardo Campoalegre del Afilador",
    department: "Putumayo",
    lat: 0.32105,
    lon: -76.75931,
    color: "#28b117",
  },
  {
    id: "resguardo_paez_de_alto_lorenzo",
    name: "Resguardo Páez de Alto Lorenzo",
    department: "Putumayo",
    lat: 0.33896,
    lon: -76.54494,
    color: "#28b117",
  },
];

export default function SpatialDataPage() {
  const config = useBranchConfig();
  const { t, locale } = useI18n();
  const shouldShowAmazoniaCommunities = config.name === "amazonia";
  const branchCommunityMarkers = shouldShowAmazoniaCommunities
    ? AMAZONIA_COMMUNITY_MARKERS
    : [];
  const { countryId } = useCountry();
  const [isClimaticOpen, setIsClimaticOpen] = useState(true);
  const [isForecastChangeOpen, setIsForecastChangeOpen] = useState(true);
  const [isIndicatorsOpen, setIsIndicatorsOpen] = useState(true);
  const [isAgroIndicatorsOpen, setIsAgroIndicatorsOpen] = useState(true);
  const [latestForecastPctTime, setLatestForecastPctTime] = useState("");
  const [forecastPctDateLabel, setForecastPctDateLabel] = useState("");
  const [latestScenarioTime, setLatestScenarioTime] = useState("");
  const [scenarioDateLabel, setScenarioDateLabel] = useState("");

  const rasterFilesRef = useRef<Record<string, RasterFileInfo>>({});
  const [downloadReady, setDownloadReady] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number>(0);
  const [isPreparingDownload, setIsPreparingDownload] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);

  // Estados para datos climáticos
  const [timePeriod, setTimePeriod] = useState<string>("daily");
  const [availableLayers, setAvailableLayers] = useState<LayerInfo[]>([]);
  const [loadingLayers, setLoadingLayers] = useState(false);

  // Estados para indicadores
  const [indicatorPeriod, setIndicatorPeriod] = useState<string>("annual");
  const [indicatorCategories, setIndicatorCategories] = useState<
    IndicatorCategory[]
  >([]);
  const [selectedCategory, setSelectedCategory] =
    useState<IndicatorCategory | null>(null);
  const [indicators, setIndicators] = useState<Indicator[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [loadingIndicators, setLoadingIndicators] = useState(false);
  const [availableTemporalities, setAvailableTemporalities] = useState<
    string[]
  >([]);

  // Estados para indicadores agroclimáticos
  const [agroIndicatorCategories, setAgroIndicatorCategories] = useState<
    IndicatorCategory[]
  >([]);
  const [selectedAgroCategory, setSelectedAgroCategory] =
    useState<IndicatorCategory | null>(null);
  const [selectedAgroDepartment, setSelectedAgroDepartment] =
    useState<string>("amazonas");
  const [agroIndicators, setAgroIndicators] = useState<Indicator[]>([]);
  const [loadingAgroCategories, setLoadingAgroCategories] = useState(false);
  const [loadingAgroIndicators, setLoadingAgroIndicators] = useState(false);

  // Estado para departamento seleccionado en escenarios
  const [selectedScenarioDepartment, setSelectedScenarioDepartment] =
    useState<string>("amazonas");

  // Estados para capas administrativas dinámicas
  const [adminLayers, setAdminLayers] = useState<AdminLayer[]>([]);
  const [loadingAdminLayers, setLoadingAdminLayers] = useState(false);

  const timePeriodLabelMap: Record<string, string> = {
    daily: t("spatial.period.daily"),
    monthly: t("spatial.period.monthly"),
    climatology: t("spatial.period.climatology"),
  };

  const resolveTimePeriodLabel = (period: string) =>
    timePeriodLabelMap[period] || period;

  //const countryId = "2";
  const countryCode = countryCodeMap[countryId || "2"] || "hn";

  // Construir workspace y WMS URL dinámicamente
  const workspace = `climate_historical_${timePeriod}`;
  const wmsBaseUrl = `${GEOSERVER_URL}/${workspace}/wms`;

  // Coordenadas por país
  const countryCoordinates: Record<
    string,
    { center: [number, number]; zoom: number; bbox: string; bboxWMS13: string }
  > = {
    hn: {
      center: [14.5, -86.5],
      zoom: 7,
      bbox: "-89.5,12.9,-83.1,16.5", // WMS 1.1.0 format: minx,miny,maxx,maxy
      bboxWMS13: "12.9,-89.5,16.5,-83.1", // WMS 1.3.0 EPSG:4326 format: miny,minx,maxy,maxx
    },
    co: {
      center: [4.5, -74.0],
      zoom: 6,
      bbox: "-79.0,-4.2,-66.9,12.5",
      bboxWMS13: "-4.2,-79.0,12.5,-66.9",
    },
    st: {
      center: [-1.25, -71.25],
      zoom: 6,
      bbox: "-76.0,-5.5,-66.5,3.0",
      bboxWMS13: "-5.5,-76.0,3.0,-66.5",
    },
    ni: {
      center: [12.5, -85.0],
      zoom: 7,
      bbox: "-87.0,10.5,-82.0,14.5",
      bboxWMS13: "10.5,-87.0,14.5,-82.0",
    },
    sv: {
      center: [13.69, -89.19],
      zoom: 8,
      bbox: "-90.0,13.0,-87.5,15.0",
      bboxWMS13: "13.0,-90.0,15.0,-87.5",
    },
    gt: {
      center: [15.78, -90.23],
      zoom: 7,
      bbox: "-92.2,13.7,-88.2,17.8",
      bboxWMS13: "13.7,-92.2,17.8,-88.2",
    },
    pe: {
      center: [-9.19, -75.0],
      zoom: 5,
      bbox: "-81.4,-18.4,-68.6,0.0",
      bboxWMS13: "-18.4,-81.4,0.0,-68.6",
    },
    ao: {
      center: [-11.2, 17.9],
      zoom: 6,
      bbox: "11.5,-18.2,24.2,-4.3",
      bboxWMS13: "-18.2,11.5,-4.3,24.2",
    },
    mw: {
      center: [-13.25, 34.3],
      zoom: 7,
      bbox: "32.5,-17.2,36.0,-9.3",
      bboxWMS13: "-17.2,32.5,-9.3,36.0",
    },
    zm: {
      center: [-13.13, 27.85],
      zoom: 6,
      bbox: "21.9,-18.2,33.8,-8.1",
      bboxWMS13: "-18.2,21.9,-8.1,33.8",
    },
    tz: {
      center: [-6.37, 34.89],
      zoom: 6,
      bbox: "29.2,-11.8,40.5,-0.9",
      bboxWMS13: "-11.8,29.2,-0.9,40.5",
    },
  };

  const currentCountry =
    countryCoordinates[countryCode] || countryCoordinates["hn"];

  useEffect(() => {
    const loadForecastPctDate = async () => {
      if (!config.spatial?.showForecastPctChange) return;

      try {
        const dates = await spatialService.getDatesFromGeoserver(
          `${GEOSERVER_URL}/climate_forecast_st/wms`,
          "climate_forecast_st:climate_forecast_st_monthly_pct_change",
        );

        if (dates.length > 0) {
          const latest = dates[dates.length - 1];
          setLatestForecastPctTime(latest);
          setForecastPctDateLabel(formatLayerMonthLabel(latest, locale));
        }
      } catch (error) {
        console.error("Error cargando fecha para cambio porcentual:", error);
      }
    };

    loadForecastPctDate();
  }, [config.spatial?.showForecastPctChange, locale]);

  useEffect(() => {
    const loadScenarioDate = async () => {
      if (!config.showScenario) return;

      try {
        const dates = await spatialService.getDatesFromGeoserver(
          `${GEOSERVER_URL}/climate_forecast_st/wms`,
          "climate_forecast_st:climate_forecast_st_monthly",
        );

        if (dates.length > 0) {
          const latest = dates[dates.length - 1];
          setLatestScenarioTime(latest);
          setScenarioDateLabel(formatLayerMonthLabel(latest, locale));
        }
      } catch (error) {
        console.error("Error cargando fecha para escenario mensual:", error);
      }
    };

    loadScenarioDate();
  }, [config.showScenario, locale]);

  // Cargar capas administrativas dinámicamente
  useEffect(() => {
    const loadAdminLayers = async () => {
      setLoadingAdminLayers(true);
      try {
        const layers = await spatialService.getAdminLayers(
          GEOSERVER_URL,
          countryCode,
        );
        setAdminLayers(layers);
      } catch (error) {
        console.error("Error cargando capas administrativas:", error);
        setAdminLayers([]);
      } finally {
        setLoadingAdminLayers(false);
      }
    };

    loadAdminLayers();
  }, [countryCode]);

  // Inicializar tooltips de Flowbite
  useEffect(() => {
    const initFlowbite = async () => {
      const { initTooltips } = await import("flowbite");
      initTooltips();
    };

    initFlowbite();
  }, [availableLayers, selectedCategory]);

  // Cargar capas disponibles cuando cambia el período de tiempo
  useEffect(() => {
    const loadLayers = async () => {
      setLoadingLayers(true);
      try {
        const layers = await spatialService.getAvailableLayers(
          GEOSERVER_URL,
          workspace,
          countryCode,
          timePeriod,
        );
        setAvailableLayers(layers);
      } catch (error) {
        console.error("Error cargando capas:", error);
        setAvailableLayers([]);
      } finally {
        setLoadingLayers(false);
      }
    };

    loadLayers();
  }, [timePeriod, workspace, countryCode]);

  // Cargar categorías de indicadores
  useEffect(() => {
    const loadCategories = async () => {
      if (!countryId) return;

      setLoadingCategories(true);
      try {
        const categories =
          await spatialService.getIndicatorCategories(countryId);

        const filteredCategories = categories.filter((category) => {
          if (isScenarioCategory(category)) {
            return false;
          }

          if (config.spatial?.showAgroclimaticIndicator) {
            return !isAgroclimaticCategory(category);
          }

          return true;
        });

        setIndicatorCategories(filteredCategories);
        // Seleccionar la primera categoría por defecto
        if (filteredCategories.length > 0) {
          setSelectedCategory(filteredCategories[0]);
        } else {
          setSelectedCategory(null);
        }
      } catch (error) {
        console.error("Error cargando categorías:", error);
        setIndicatorCategories([]);
        setSelectedCategory(null);
      } finally {
        setLoadingCategories(false);
      }
    };

    loadCategories();
  }, [countryId, config.spatial?.showAgroclimaticIndicator]);

  // Cargar categorías de indicadores agroclimáticos
  useEffect(() => {
    const loadAgroCategories = async () => {
      if (!countryId || !config.spatial?.showAgroclimaticIndicator) {
        setAgroIndicatorCategories([]);
        setSelectedAgroCategory(null);
        return;
      }

      setLoadingAgroCategories(true);
      try {
        const categories =
          await spatialService.getIndicatorCategories(countryId);
        const filteredCategories = categories.filter(isAgroclimaticCategory);
        setAgroIndicatorCategories(filteredCategories);

        if (filteredCategories.length > 0) {
          setSelectedAgroCategory(filteredCategories[0]);
        } else {
          setSelectedAgroCategory(null);
        }
      } catch (error) {
        console.error("Error cargando categorías agroclimáticas:", error);
        setAgroIndicatorCategories([]);
        setSelectedAgroCategory(null);
      } finally {
        setLoadingAgroCategories(false);
      }
    };

    loadAgroCategories();
  }, [countryId, config.spatial?.showAgroclimaticIndicator]);

  // Detectar temporalidades disponibles en el geoserver
  useEffect(() => {
    const detectAvailableTemporalities = async () => {
      if (!selectedCategory) return;

      try {
        const availableTemps = await spatialService.getAvailableTemporalities(
          GEOSERVER_URL,
          countryCode,
        );
        setAvailableTemporalities(availableTemps);

        // Si la temporalidad actual no está disponible, cambiar a la primera disponible
        if (
          availableTemps.length > 0 &&
          !availableTemps.includes(indicatorPeriod)
        ) {
          setIndicatorPeriod(availableTemps[0]);
        }
      } catch (error) {
        console.error("Error detectando temporalidades:", error);
        // En caso de error, mostrar todas las opciones
        setAvailableTemporalities([
          "daily",
          "monthly",
          "annual",
          "seasonal",
          "decadal",
          "other",
        ]);
      }
    };

    detectAvailableTemporalities();
  }, [selectedCategory, countryCode]);

  // Cargar indicadores cuando cambia la categoría o el período
  useEffect(() => {
    const loadIndicators = async () => {
      if (!countryId || !selectedCategory) return;

      setLoadingIndicators(true);
      try {
        const indicatorsList = await spatialService.getIndicators(
          countryId,
          indicatorPeriod,
          selectedCategory.id,
        );
        setIndicators(
          indicatorsList.filter((ind) => !NON_SPATIAL_INDICATOR_IDS.has(ind.id))
        );
      } catch (error) {
        console.error("Error cargando indicadores:", error);
        setIndicators([]);
      } finally {
        setLoadingIndicators(false);
      }
    };

    loadIndicators();
  }, [countryId, indicatorPeriod, selectedCategory]);

  // Cargar indicadores agroclimáticos por categoría (sin filtrar por temporalidad)
  useEffect(() => {
    const loadAgroIndicators = async () => {
      if (!countryId || !selectedAgroCategory) return;

      setLoadingAgroIndicators(true);
      try {
        const indicatorsList = await spatialService.getIndicatorsByCategory(
          selectedAgroCategory.id,
        );

        setAgroIndicators(indicatorsList);
      } catch (error) {
        console.error("Error cargando indicadores agroclimáticos:", error);
        setAgroIndicators([]);
      } finally {
        setLoadingAgroIndicators(false);
      }
    };

    loadAgroIndicators();
  }, [countryId, selectedAgroCategory]);

  // Habilitar botón de descarga solo cuando hay capas disponibles
  useEffect(() => {
    const hasAvailableLayers = availableLayers.some((layer) => layer.available);
    const hasIndicators = indicators.length > 0;
    const hasAgroIndicators = agroIndicators.length > 0;
    setDownloadReady(hasAvailableLayers || hasIndicators || hasAgroIndicators);
  }, [availableLayers, indicators, agroIndicators]);

  const handleTimeChange = useCallback(
    (time: string, layerName: string, layerTitle: string) => {
      const bbox = currentCountry.bboxWMS13;

      // Extraer el workspace del layerName (ej: "climate_index:climate_index_annual_hn_TXx")
      const workspace = layerName.split(":")[0];
      const wmsUrl = `${GEOSERVER_URL}/${workspace}/wms`;

      // Crear URL para la capa específica usando formato GeoTIFF
      const url = `${wmsUrl}?service=WMS&request=GetMap&version=1.3.0&layers=${layerName}&styles=&format=image/geotiff&time=${time}&bbox=${bbox}&width=1024&height=1024&crs=EPSG:4326`;

      // Guardar la URL proxificada para evitar CORS/ORB en el navegador
      const proxiedUrl = apiPath(`/api/wms?url=${encodeURIComponent(url)}`);

      // Actualizar la referencia sin causar rerender
      rasterFilesRef.current[layerName] = {
        url: proxiedUrl,
        layer: layerName,
        time,
        title: layerTitle,
      };
      setDownloadReady(Object.keys(rasterFilesRef.current).length > 0);
    },
    [currentCountry.bboxWMS13],
  );

  // Función para obtener el archivo raster actual de una capa (usada por los botones individuales)
  const getCurrentRasterFile = useCallback(
    async (layerName: string, layerTitle: string, wmsUrl: string) => {
      try {
        // Si ya existe en la referencia, devolverlo
        if (rasterFilesRef.current[layerName]) {
          return rasterFilesRef.current[layerName];
        }

        // Si no existe, obtener la primera fecha disponible de la capa
        const capabilitiesUrl = `${wmsUrl}?service=WMS&request=GetCapabilities&version=1.3.0`;

        // Usar el proxy para evitar bloqueos CORS al leer GetCapabilities
        const response = await fetch(
          apiPath(`/api/wms?url=${encodeURIComponent(capabilitiesUrl)}`),
        );
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const text = await response.text();
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(text, "text/xml");

        // Buscar la dimensión de tiempo para esta capa
        const layers = xmlDoc.getElementsByTagName("Layer");
        let timeValue = "";

        for (let i = 0; i < layers.length; i++) {
          const layer = layers[i];
          const nameElement = layer.getElementsByTagName("Name")[0];
          if (nameElement && nameElement.textContent === layerName) {
            const dimension = layer.getElementsByTagName("Dimension")[0];
            if (dimension && dimension.getAttribute("name") === "time") {
              const times = dimension.textContent?.trim().split(",") || [];
              timeValue = times[times.length - 1] || ""; // Usar la última fecha disponible
            }
            break;
          }
        }

        if (timeValue) {
          const bbox = currentCountry.bboxWMS13;
          // Usar image/geotiff para obtener los valores reales del raster
          // WMS 1.3.0 con EPSG:4326 requiere orden: miny,minx,maxy,maxx (lat,lon,lat,lon)
          const url = `${wmsUrl}?service=WMS&request=GetMap&version=1.3.0&layers=${layerName}&styles=&format=image/geotiff&time=${timeValue}&bbox=${bbox}&width=1024&height=1024&crs=EPSG:4326`;
          const proxied = apiPath(`/api/wms?url=${encodeURIComponent(url)}`);
          const fileInfo = {
            url: proxied,
            layer: layerName,
            time: timeValue,
            title: layerTitle,
          };
          rasterFilesRef.current[layerName] = fileInfo;
          return fileInfo;
        }

        return null;
      } catch (error) {
        console.error(`Error obteniendo tiempo de capa ${layerTitle}:`, error);
        return null;
      }
    },
    [currentCountry.bboxWMS13],
  );

  // Descargar una capa de escenarios usando el bbox propio de la capa (departamento)
  const downloadScenarioLayer = async (
    layerName: string,
    layerTitle: string,
    selectedTime: string,
  ) => {
    try {
      const [workspaceName, shortName] = layerName.split(":");
      const wmsUrl = `${GEOSERVER_URL}/${workspaceName}/wms`;
      const capabilitiesUrl = `${wmsUrl}?service=WMS&request=GetCapabilities&version=1.3.0`;

      let bbox = currentCountry.bboxWMS13;
      let width = 1024;
      let height = 1024;
      let timeValue = selectedTime;

      try {
        const response = await fetch(
          apiPath(`/api/wms?url=${encodeURIComponent(capabilitiesUrl)}`),
        );
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const text = await response.text();
        const xmlDoc = new DOMParser().parseFromString(text, "text/xml");
        const layers = xmlDoc.getElementsByTagName("Layer");

        for (let i = 0; i < layers.length; i++) {
          const layer = layers[i];
          const name = layer.getElementsByTagName("Name")[0]?.textContent;
          if (name !== layerName && name !== shortName) continue;

          // EX_GeographicBoundingBox siempre está en lon/lat, sin ambigüedad de orden de ejes
          const geoBox = layer.getElementsByTagName(
            "EX_GeographicBoundingBox",
          )[0];
          if (geoBox) {
            const read = (tag: string) =>
              parseFloat(
                geoBox.getElementsByTagName(tag)[0]?.textContent || "",
              );
            const west = read("westBoundLongitude");
            const east = read("eastBoundLongitude");
            const south = read("southBoundLatitude");
            const north = read("northBoundLatitude");
            if ([west, east, south, north].every((v) => !isNaN(v))) {
              // WMS 1.3.0 con EPSG:4326: miny,minx,maxy,maxx (lat,lon,lat,lon)
              bbox = `${south},${west},${north},${east}`;
              // Mantener la proporción del área para no deformar los píxeles
              const ratio = (north - south) / (east - west);
              if (ratio > 0 && isFinite(ratio)) {
                height = Math.max(1, Math.round(width * ratio));
              }
            }
          }

          if (!timeValue) {
            const dimension = layer.getElementsByTagName("Dimension")[0];
            if (dimension && dimension.getAttribute("name") === "time") {
              const times = dimension.textContent?.trim().split(",") || [];
              timeValue = times[times.length - 1]?.trim() || "";
            }
          }
          break;
        }
      } catch (error) {
        // Si falla GetCapabilities se usa el bbox del país
        console.error(`Error leyendo capacidades de ${layerTitle}:`, error);
      }

      const timeParam = timeValue ? `&time=${timeValue}` : "";
      const url = `${wmsUrl}?service=WMS&request=GetMap&version=1.3.0&layers=${layerName}&styles=&format=image/geotiff${timeParam}&bbox=${bbox}&width=${width}&height=${height}&crs=EPSG:4326`;

      downloadRasterFile({
        url: apiPath(`/api/wms?url=${encodeURIComponent(url)}`),
        layer: layerName,
        time: timeValue.split("T")[0] || "latest",
        title: layerTitle,
      });
    } catch (error) {
      console.error("Error descargando capa de escenario:", error);
      alert(t("spatial.errors.downloadOne"));
    }
  };

  // Función para descargar todos los archivos
  const downloadAllData = async () => {
    if (isPreparingDownload) return; // Evitar múltiples clics

    setIsPreparingDownload(true);
    setDownloadProgress(1);

    try {
      // Obtener todas las capas disponibles (clima + indicadores)
      const allLayers: Array<{ name: string; title: string; wmsUrl: string }> =
        [];

      // Agregar capas climáticas disponibles
      availableLayers.forEach((layer) => {
        if (layer.available) {
          allLayers.push({
            name: layer.name,
            title: layer.title,
            wmsUrl: wmsBaseUrl,
          });
        }
      });

      // Agregar indicadores disponibles
      indicators.forEach((indicator) => {
        const layerName = `climate_index:climate_index_${indicatorPeriod}_${countryCode}_${indicator.short_name}`;
        const indicatorWmsUrl = `${GEOSERVER_URL}/climate_index/wms`;
        allLayers.push({
          name: layerName,
          title: indicator.name,
          wmsUrl: indicatorWmsUrl,
        });
      });

      // Agregar indicadores agroclimáticos disponibles
      agroIndicators.forEach((indicator) => {
        const indicatorTemporality = indicator.temporality || "monthly";
        const departmentSegment = shouldShowAmazoniaCommunities
          ? `_${selectedAgroDepartment}`
          : "";
        const layerName = `agroclimatic_index:agroclimatic_index_${indicatorTemporality}_${countryCode}${departmentSegment}_${indicator.short_name}`;
        const indicatorWmsUrl = `${GEOSERVER_URL}/agroclimatic_index/wms`;
        allLayers.push({
          name: layerName,
          title: indicator.name,
          wmsUrl: indicatorWmsUrl,
        });
      });

      if (allLayers.length === 0) {
        alert(t("spatial.errors.noLayers"));
        setDownloadProgress(0);
        setIsPreparingDownload(false);
        return;
      }

      // Obtener los archivos raster para cada capa
      const filesToDownload: RasterFileInfo[] = [];
      for (let i = 0; i < allLayers.length; i++) {
        const layer = allLayers[i];
        const fileInfo = await getCurrentRasterFile(
          layer.name,
          layer.title,
          layer.wmsUrl,
        );
        if (fileInfo) {
          filesToDownload.push(fileInfo);
        }
        // Actualizar progreso de preparación (0-50%)
        setDownloadProgress(Math.round(((i + 1) / allLayers.length) * 50));
      }

      if (filesToDownload.length === 0) {
        alert(t("spatial.errors.noFiles"));
        setDownloadProgress(0);
        setIsPreparingDownload(false);
        return;
      }

      // Descargar todos los archivos usando fetch + blob para evitar bloqueos del navegador
      for (let i = 0; i < filesToDownload.length; i++) {
        const fileInfo = filesToDownload[i];

        try {
          // Usar fetch para descargar el archivo
          const response = await fetch(fileInfo.url);
          if (!response.ok) {
            console.error(
              `Failed to download ${fileInfo.title}: HTTP ${response.status}`,
            );
            continue;
          }

          const blob = await response.blob();
          const url = window.URL.createObjectURL(blob);
          const link = document.createElement("a");
          link.href = url;
          link.download = `${fileInfo.title.replace(/\s+/g, "_")}_${fileInfo.time}.tiff`;
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);

          // Liberar el objeto URL
          setTimeout(() => window.URL.revokeObjectURL(url), 100);
        } catch (error) {
          console.error(`Error downloading ${fileInfo.title}:`, error);
        }

        // Actualizar progreso de descarga (50-100%)
        setDownloadProgress(
          50 + Math.round(((i + 1) / filesToDownload.length) * 50),
        );

        // Pequeña pausa entre descargas para dar tiempo al navegador
        if (i < filesToDownload.length - 1) {
          await new Promise((resolve) => setTimeout(resolve, 500));
        }
      }

      // Resetear progreso después de 2 segundos
      setTimeout(() => {
        setDownloadProgress(0);
        setIsPreparingDownload(false);
      }, 2000);
    } catch (error) {
      console.error("Error descargando archivos:", error);
      alert(t("spatial.errors.downloadAll"));
      setDownloadProgress(0);
      setIsPreparingDownload(false);
    }
  };

  // Función para descargar un archivo raster individual
  const downloadRasterFile = (fileInfo: RasterFileInfo) => {
    try {
      const link = document.createElement("a");
      link.href = fileInfo.url;
      link.download = `${fileInfo.title.replace(/\s+/g, "_")}_${fileInfo.time}.tiff`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (error) {
      console.error("Error descargando archivo:", error);
      alert(t("spatial.errors.downloadOne"));
    }
  };

  // Generar y descargar PDF bajo demanda cuando el usuario hace clic
  const handleDownloadPDF = async () => {
    if (!hasDataForPDF || pdfLoading) return;
    try {
      setPdfLoading(true);
      // Usar la funcionalidad nativa de impresión del navegador
      // Esto abrirá el diálogo de impresión donde el usuario puede guardar como PDF
      window.print();
    } catch (e) {
      console.error("Error al abrir el diálogo de impresión:", e);
    } finally {
      setPdfLoading(false);
    }
  };

  // Verificar si hay datos suficientes para mostrar el botón PDF
  const hasDataForPDF =
    (availableLayers && availableLayers.some((layer) => layer.available)) ||
    (indicators && indicators.length > 0) ||
    (agroIndicators && agroIndicators.length > 0);

  return (
    <div className="min-h-screen bg-gray-50 pt-4 px-2 sm:px-4 overflow-x-hidden">
      <header className="bg-white rounded-lg shadow-sm max-w-6xl mx-auto p-4 sm:p-6">
        <div className="max-w-7xl mx-auto">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-800">
            {t("spatial.title")}
          </h1>
          <p className="text-sm sm:text-base text-gray-600 mt-2">
            {t("spatial.header.description", {
              country: COUNTRY_NAME,
            })}
          </p>
          <div className="mt-3">
            <p className="text-sm sm:text-base text-gray-600">
              {t("spatial.header.usesTitle")}
            </p>
            <ul className="list-disc list-inside text-sm sm:text-base text-gray-600 mt-1 ms-3">
              <li>{t("spatial.header.uses.item1")}</li>
              <li>{t("spatial.header.uses.item2")}</li>
              <li>{t("spatial.header.uses.item3")}</li>
            </ul>
          </div>
        </div>
      </header>

      {/* Climate perspective banner */}
      {config.spatial?.showClimatePerspective?.enabled && (
        <div className="max-w-6xl mx-auto mt-4">
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 sm:p-4">
            <p className="text-sm text-blue-800 leading-relaxed">
              {t(config.spatial.showClimatePerspective.labelKey)}{" "}
              <a
                href={config.spatial.showClimatePerspective.linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline hover:text-blue-600"
              >
                ({config.spatial.showClimatePerspective.linkText})
              </a>
            </p>
          </div>
        </div>
      )}

      <main className="max-w-6xl mx-auto mt-4 mb-24">
        <div className="bg-white rounded-lg shadow-sm">
          {/* Reemplazo de tabs por acordeones */}
          <div id="accordion-collapse" data-accordion="collapse">
            {/* Acordeón para Datos climáticos */}
            {config.spatial?.showClimateData && (
              <div id="climatic-accordion">
                <h2 id="climatic-accordion-trigger">
                  <button
                    type="button"
                    className="flex items-center justify-between w-full p-5 font-medium text-left text-gray-500 border border-b-0 border-gray-200 rounded-t-xl focus:ring-4 focus:ring-gray-200 hover:bg-gray-100"
                    onClick={() => setIsClimaticOpen(!isClimaticOpen)}
                    aria-expanded={isClimaticOpen}
                  >
                    <span className="text-xl font-semibold text-gray-800">
                      {t("spatial.accordion.climateData.title")}
                    </span>
                    <svg
                      className={`w-6 h-6 shrink-0 ${isClimaticOpen ? "rotate-180" : ""}`}
                      fill="currentColor"
                      viewBox="0 0 20 20"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        fillRule="evenodd"
                        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                        clipRule="evenodd"
                      ></path>
                    </svg>
                  </button>
                </h2>
                <div
                  id="climatic-accordion-content"
                  className={isClimaticOpen ? "" : "hidden"}
                  aria-labelledby="climatic-accordion-trigger"
                >
                  <div className="p-5 border border-b-0 border-gray-200">
                    <div className="flex flex-col gap-8">
                      <div>
                        <p className="text-gray-600 mt-2">
                          {t("spatial.climateData.description")}
                        </p>
                        <p className="text-gray-500 text-xs sm:text-sm mt-1 flex items-center gap-2">
                          <FontAwesomeIcon
                            icon={faDatabase}
                            className="text-sm"
                          />
                          {t("common.dataSource", {
                            sources: t("common.sourcesEraChirps"),
                          })}
                        </p>

                        {/* Selector de período de tiempo para datos climáticos */}
                        <div className="mt-4">
                          <label
                            htmlFor="timePeriod"
                            className="block font-medium text-gray-700 mb-2"
                          >
                            {t("spatial.labels.timePeriod")}
                          </label>
                          <select
                            id="timePeriod"
                            value={timePeriod}
                            onChange={(e) => setTimePeriod(e.target.value)}
                            className="px-4 py-2 border border-gray-300 rounded-md text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-brand-green"
                          >
                            <option value="daily">
                              {t("spatial.period.daily")}
                            </option>
                            <option value="monthly">
                              {t("spatial.period.monthly")}
                            </option>
                            <option value="climatology">
                              {t("spatial.period.climatology")}
                            </option>
                          </select>
                        </div>
                      </div>

                      {loadingLayers ? (
                        <div className="flex items-center justify-center py-12">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-green"></div>
                          <span className="ml-3 text-gray-600">
                            {t("spatial.loading.layers")}
                          </span>
                        </div>
                      ) : availableLayers.length === 0 ? (
                        <div className="text-center py-12 text-gray-600">
                          {t("spatial.empty.layers")}
                        </div>
                      ) : (
                        availableLayers.map((layer) => {
                          let unidad = "";
                          if (
                            layer.variable === "tmax" ||
                            layer.variable === "tmin"
                          ) {
                            unidad = "°C";
                          } else if (layer.variable === "prec") {
                            unidad = "mm";
                          } else if (layer.variable === "rad") {
                            unidad = "MJ/m²";
                          } else if (layer.variable === "et0") {
                            unidad = "mm";
                          }

                          const tooltipId = `tooltip-${layer.variable}`;

                          return (
                            <div
                              key={layer.name}
                              className="flex flex-col gap-3"
                            >
                              <div className="flex items-center gap-2">
                                <h3 className="font-semibold text-gray-800 text-lg">
                                  {layer.title}{" "}
                                  <span className="text-gray-500 text-base">
                                    ({unidad})
                                  </span>
                                </h3>

                                {/* Botón con tooltip */}
                                <button
                                  data-tooltip-target={tooltipId}
                                  data-tooltip-placement="right"
                                  type="button"
                                  className="text-gray-400 hover:text-gray-600 transition-colors focus:ring-0 focus:outline-none"
                                >
                                  <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    className="h-5 w-5"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth={2}
                                      d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                                    />
                                  </svg>
                                </button>

                                {/* Tooltip */}
                                <div
                                  id={tooltipId}
                                  role="tooltip"
                                  className="absolute z-10 invisible inline-block px-3 py-2 text-sm font-medium text-white transition-opacity duration-300 bg-gray-900 rounded-lg shadow-sm opacity-0 tooltip"
                                >
                                  {variableInfo[layer.title]
                                    ? t(variableInfo[layer.title])
                                    : ""}
                                  <div
                                    className="tooltip-arrow"
                                    data-popper-arrow
                                  ></div>
                                </div>

                                {/* Badge de no disponible */}
                                {!layer.available && (
                                  <span className="ml-auto px-3 py-1 text-xs font-medium text-amber-800 bg-amber-100 rounded-full">
                                    {t("spatial.badge.noData")}
                                  </span>
                                )}
                              </div>

                              {/* Descripción detallada de la variable */}
                              {variableDescriptions[layer.title] && (
                                <p className="text-sm text-gray-600 leading-relaxed">
                                  {t(variableDescriptions[layer.title])}
                                </p>
                              )}

                              {layer.available ? (
                                <div className="relative h-[350px] sm:h-[450px] lg:h-[550px] w-full max-w-full rounded-lg overflow-hidden">
                                  <MapComponent
                                    key={layer.name}
                                    center={currentCountry.center}
                                    zoom={currentCountry.zoom}
                                    wmsLayers={[
                                      {
                                        url: wmsBaseUrl,
                                        layers: layer.name,
                                        opacity: 1.0,
                                        transparent: true,
                                        title: layer.title,
                                        unit: unidad,
                                      },
                                    ]}
                                    showMarkers={false}
                                    showZoomControl={true}
                                    showTimeline={true}
                                    displayFormat={timePeriod === "climatology" ? "MonthName" : "YYYY-MM-DD"}
                                    showLegend={true}
                                    showAdminLayer={true}
                                    adminLayers={adminLayers}
                                    customMarkers={branchCommunityMarkers}
                                    onTimeChange={(time) =>
                                      handleTimeChange(
                                        time,
                                        layer.name,
                                        layer.title,
                                      )
                                    }
                                  />
                                  {/* Botón de descarga dentro del mapa - a la derecha de los controles de zoom */}
                                  <button
                                    onClick={async () => {
                                      let rasterFile =
                                        rasterFilesRef.current[layer.name];
                                      if (!rasterFile) {
                                        // Si no existe, obtener la fecha actual del mapa
                                        const result =
                                          await getCurrentRasterFile(
                                            layer.name,
                                            layer.title,
                                            wmsBaseUrl,
                                          );
                                        if (result) {
                                          rasterFile = result;
                                        }
                                      }
                                      if (rasterFile) {
                                        downloadRasterFile(rasterFile);
                                      }
                                    }}
                                    className="absolute top-40 right-4 bg-white hover:bg-gray-100 text-gray-700 font-medium rounded-lg p-2 shadow-md transition-colors cursor-pointer z-[1000]"
                                    title={t("spatial.actions.downloadRaster")}
                                  >
                                    <FontAwesomeIcon
                                      icon={faFileArrowDown}
                                      className="h-4 w-4"
                                    />
                                  </button>
                                </div>
                              ) : (
                                <div className="h-[550px] w-full rounded-lg bg-gray-100 flex items-center justify-center">
                                  <div className="text-center">
                                    <svg
                                      className="mx-auto h-12 w-12 text-gray-400"
                                      fill="none"
                                      viewBox="0 0 24 24"
                                      stroke="currentColor"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
                                      />
                                    </svg>
                                    <p className="mt-2 text-gray-500">
                                      {t("spatial.empty.variable")}
                                    </p>
                                    <p className="text-sm text-gray-400">
                                      {t("spatial.empty.variablePeriod", {
                                        period:
                                          resolveTimePeriodLabel(timePeriod),
                                      })}
                                    </p>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {(config.spatial?.showForecastPctChange || config.showScenario) && (
              <div id="forecast-pct-accordion">
                <h2 id="forecast-pct-accordion-trigger">
                  <button
                    type="button"
                    className="flex items-center justify-between w-full p-5 font-medium text-left text-gray-500 border border-gray-200 hover:bg-gray-100"
                    onClick={() =>
                      setIsForecastChangeOpen(!isForecastChangeOpen)
                    }
                    aria-expanded={isForecastChangeOpen}
                  >
                    <span className="text-xl font-semibold text-gray-800">
                      {t("spatial.accordion.scenarios.title")}
                    </span>
                    <svg
                      className={`w-6 h-6 shrink-0 ${isForecastChangeOpen ? "rotate-180" : ""}`}
                      fill="currentColor"
                      viewBox="0 0 20 20"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        fillRule="evenodd"
                        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                        clipRule="evenodd"
                      ></path>
                    </svg>
                  </button>
                </h2>
                <div
                  id="forecast-pct-accordion-content"
                  className={isForecastChangeOpen ? "" : "hidden"}
                  aria-labelledby="forecast-pct-accordion-trigger"
                >
                  <div className="p-5 border border-t-0 border-gray-200">
                    <div className="flex flex-col gap-8">
                      {/* Department filter for scenarios */}
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                        <label className="font-medium text-gray-700">
                          {t("spatial.filters.department")}:
                        </label>
                        <select
                          value={selectedScenarioDepartment}
                          onChange={(e) =>
                            setSelectedScenarioDepartment(e.target.value)
                          }
                          className="border border-gray-300 rounded-md px-3 py-2 text-sm bg-white text-gray-900"
                        >
                          {agroDepartmentOptions.map((dept) => (
                            <option key={dept.value} value={dept.value}>
                              {dept.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {config.spatial?.showForecastPctChange && (
                        <div className="flex flex-col gap-3">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <h3 className="font-semibold text-gray-700 text-lg mb-1">
                                {t("spatial.scenarios.pctChange.title")}
                              </h3>
                              <p className="text-gray-600">
                                {t("spatial.scenarios.pctChange.description")}
                              </p>
                              <p className="text-gray-500 text-xs sm:text-sm mt-1 flex items-center gap-2">
                                <FontAwesomeIcon
                                  icon={faDatabase}
                                  className="text-sm"
                                />
                                {t("common.dataSource", {
                                  sources: t("common.sourcesIdeamChirps"),
                                })}
                              </p>
                            </div>
                          </div>

                          <div className="relative h-[550px] w-full max-w-full rounded-lg overflow-hidden">
                            <MapComponent
                              center={currentCountry.center}
                              zoom={currentCountry.zoom}
                              wmsLayers={[
                                {
                                  url: `${GEOSERVER_URL}/climate_forecast_monthly/wms`,
                                  layers: `climate_forecast_monthly:climate_forecast_monthly_st_${selectedScenarioDepartment}_pct_change`,
                                  time: latestForecastPctTime || undefined,
                                  opacity: 1.0,
                                  transparent: true,
                                  title: t("spatial.scenarios.pctChange.title"),
                                  unit: "%",
                                },
                              ]}
                              showMarkers={false}
                              showZoomControl={true}
                              showTimeline={true}
                              showLegend={true}
                              showAdminLayer={true}
                              adminLayers={adminLayers}
                              customMarkers={branchCommunityMarkers}
                              onTimeChange={(time) => {
                                setLatestForecastPctTime(time);
                                setForecastPctDateLabel(
                                  formatLayerMonthLabel(time, locale),
                                );
                              }}
                            />
                            {/* Botón de descarga dentro del mapa - posicionado debajo de zoom */}
                            <button
                              onClick={() =>
                                downloadScenarioLayer(
                                  `climate_forecast_monthly:climate_forecast_monthly_st_${selectedScenarioDepartment}_pct_change`,
                                  `${t("spatial.scenarios.pctChange.title")} ${selectedScenarioDepartment}`,
                                  latestForecastPctTime,
                                )
                              }
                              className="absolute top-40 right-4 bg-white hover:bg-gray-100 text-gray-700 font-medium rounded-lg p-2 shadow-md transition-colors cursor-pointer z-[1000]"
                              title={t("spatial.actions.downloadRaster")}
                            >
                              <FontAwesomeIcon
                                icon={faFileArrowDown}
                                className="h-4 w-4"
                              />
                            </button>
                          </div>
                        </div>
                      )}

                      {config.showScenario && (
                        <div className="flex flex-col gap-3">
                          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <h3 className="font-semibold text-gray-700 text-lg mb-1">
                                {t("spatial.scenarios.monthly.title")}
                              </h3>
                              <p className="text-gray-600">
                                {t("spatial.scenarios.monthly.description")}
                              </p>
                              <p className="text-gray-500 text-xs sm:text-sm mt-1 flex items-center gap-2">
                                <FontAwesomeIcon
                                  icon={faDatabase}
                                  className="text-sm"
                                />
                                {t("common.dataSource", {
                                  sources: t("common.sourcesChirpsAgera5"),
                                })}
                              </p>
                            </div>
                          </div>

                          <div className="relative h-[550px] w-full max-w-full rounded-lg overflow-hidden">
                            <MapComponent
                              center={currentCountry.center}
                              zoom={currentCountry.zoom}
                              wmsLayers={[
                                {
                                  url: `${GEOSERVER_URL}/climate_forecast_monthly/wms`,
                                  layers: `climate_forecast_monthly:climate_forecast_monthly_st_${selectedScenarioDepartment}_spei`,
                                  time: latestScenarioTime || undefined,
                                  opacity: 1.0,
                                  transparent: true,
                                  title: t("spatial.scenarios.monthly.title"),
                                  unit: "",
                                },
                              ]}
                              showMarkers={false}
                              showZoomControl={true}
                              showTimeline={true}
                              showLegend={true}
                              showAdminLayer={true}
                              adminLayers={adminLayers}
                              customMarkers={branchCommunityMarkers}
                              onTimeChange={(time) => {
                                setLatestScenarioTime(time);
                                setScenarioDateLabel(
                                  formatLayerMonthLabel(time, locale),
                                );
                              }}
                            />
                            {/* Botón de descarga dentro del mapa - posicionado debajo de zoom */}
                            <button
                              onClick={() =>
                                downloadScenarioLayer(
                                  `climate_forecast_monthly:climate_forecast_monthly_st_${selectedScenarioDepartment}_spei`,
                                  `${t("spatial.scenarios.monthly.title")} ${selectedScenarioDepartment}`,
                                  latestScenarioTime,
                                )
                              }
                              className="absolute top-40 right-4 bg-white hover:bg-gray-100 text-gray-700 font-medium rounded-lg p-2 shadow-md transition-colors cursor-pointer z-[1000]"
                              title={t("spatial.actions.downloadRaster")}
                            >
                              <FontAwesomeIcon
                                icon={faFileArrowDown}
                                className="h-4 w-4"
                              />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Acordeón para Indicadores climáticos */}
            {config.spatial?.showClimateIndicator && (
              <div id="indicators-accordion">
                <h2 id="indicators-accordion-trigger">
                  <button
                    type="button"
                    className="flex items-center justify-between w-full p-5 font-medium text-left text-gray-500 border border-gray-200 hover:bg-gray-100"
                    onClick={() => setIsIndicatorsOpen(!isIndicatorsOpen)}
                    aria-expanded={isIndicatorsOpen}
                  >
                    <span className="text-xl font-semibold text-gray-800">
                      {t("spatial.accordion.indicators.title")}
                    </span>
                    <svg
                      className={`w-6 h-6 shrink-0 ${isIndicatorsOpen ? "rotate-180" : ""}`}
                      fill="currentColor"
                      viewBox="0 0 20 20"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        fillRule="evenodd"
                        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                        clipRule="evenodd"
                      ></path>
                    </svg>
                  </button>
                </h2>
                <div
                  id="indicators-accordion-content"
                  className={isIndicatorsOpen ? "" : "hidden"}
                  aria-labelledby="indicators-accordion-trigger"
                >
                  <div className="p-5 border border-t-0 border-gray-200">
                    <div className="flex flex-col gap-4">
                      <div>
                        <p className="text-gray-600 mt-2">
                          {t("spatial.indicators.description")}
                        </p>
                        <p className="text-gray-500 text-xs sm:text-sm mt-1 flex items-center gap-2">
                          <FontAwesomeIcon
                            icon={faDatabase}
                            className="text-sm"
                          />
                          {t("common.dataSource", {
                            sources: t("common.sourcesEraChirps"),
                          })}
                        </p>
                      </div>

                      {/* Selectores de temporalidad y categoría en la misma fila */}
                      <div className="flex gap-4 items-end">
                        {/* Selector de temporalidad */}
                        <div>
                          <label
                            htmlFor="indicatorPeriod"
                            className="block font-medium text-gray-700 mb-2"
                          >
                            {t("spatial.labels.temporality")}
                          </label>
                          <select
                            id="indicatorPeriod"
                            value={indicatorPeriod}
                            onChange={(e) => setIndicatorPeriod(e.target.value)}
                            className="px-4 py-2 border border-gray-300 rounded-md text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-brand-green"
                            disabled={availableTemporalities.length === 0}
                          >
                            {availableTemporalities.length === 0 ? (
                              <option value="">
                                {t("spatial.loading.options")}
                              </option>
                            ) : (
                              indicatorPeriodOptions
                                .filter((option) =>
                                  availableTemporalities.includes(option.value),
                                )
                                .map((option) => (
                                  <option
                                    key={option.value}
                                    value={option.value}
                                  >
                                    {t(option.labelKey)}
                                  </option>
                                ))
                            )}
                          </select>
                        </div>

                        {/* Selector de categoría */}
                        <div>
                          <label
                            htmlFor="indicatorCategory"
                            className="block font-medium text-gray-700 mb-2"
                          >
                            {t("spatial.labels.category")}
                          </label>
                          {loadingCategories ? (
                            <div className="text-gray-500">
                              {t("spatial.loading.categories")}
                            </div>
                          ) : indicatorCategories.length === 0 ? (
                            <div className="text-gray-500">
                              {t("spatial.empty.categories")}
                            </div>
                          ) : (
                            <select
                              id="indicatorCategory"
                              value={selectedCategory?.id || ""}
                              onChange={(e) => {
                                const category = indicatorCategories.find(
                                  (cat) => cat.id === parseInt(e.target.value),
                                );
                                setSelectedCategory(category || null);
                              }}
                              className="px-4 py-2 border border-gray-300 rounded-md text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-brand-green"
                            >
                              {indicatorCategories.map((category) => (
                                <option key={category.id} value={category.id}>
                                  {category.name}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </div>

                      {/* Descripción de la categoría seleccionada */}
                      {selectedCategory && (
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                          <p className="text-sm text-gray-700 leading-relaxed">
                            {t("spatial.indicators.categoryDescription", {
                              category: selectedCategory.name,
                              description:
                                selectedCategory.description
                                  .charAt(0)
                                  .toLowerCase() +
                                selectedCategory.description.slice(1),
                            })}
                          </p>
                        </div>
                      )}

                      {/* Mapas de indicadores */}
                      {loadingIndicators ? (
                        <div className="flex items-center justify-center py-12">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-green"></div>
                          <span className="ml-3 text-gray-600">
                            {t("spatial.loading.indicators")}
                          </span>
                        </div>
                      ) : indicators.length === 0 ? (
                        <div className="text-center py-12 text-gray-600">
                          {t("spatial.empty.indicators")}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-8">
                          {indicators.map((indicator) => {
                            const layerName = `climate_index:climate_index_${indicatorPeriod}_${countryCode}_${indicator.short_name}`;
                            const indicatorWmsUrl = `${GEOSERVER_URL}/climate_index/wms`;

                            return (
                              <div
                                key={indicator.id}
                                className="flex flex-col gap-3"
                              >
                                <div>
                                  <h3 className="font-semibold text-gray-700 text-lg mb-2">
                                    {indicator.name}
                                  </h3>
                                  {indicator.description && (
                                    <p className="text-sm text-gray-600 leading-relaxed">
                                      {indicator.description}
                                    </p>
                                  )}
                                </div>
                                <div className="relative h-[550px] w-full max-w-full rounded-lg overflow-hidden">
                                  <MapComponent
                                    center={currentCountry.center}
                                    zoom={currentCountry.zoom}
                                    wmsLayers={[
                                      {
                                        url: indicatorWmsUrl,
                                        layers: layerName,
                                        opacity: 1.0,
                                        transparent: true,
                                        title: indicator.name,
                                        unit: indicator.unit,
                                      },
                                    ]}
                                    showMarkers={false}
                                    showZoomControl={true}
                                    showTimeline={true}
                                    displayFormat={indicatorPeriod === "annual" ? "YYYY" : "YYYY-MM-DD"}
                                    showLegend={true}
                                    showAdminLayer={true}
                                    adminLayers={adminLayers}
                                    customMarkers={branchCommunityMarkers}
                                    onTimeChange={(time) =>
                                      handleTimeChange(
                                        time,
                                        layerName,
                                        indicator.name,
                                      )
                                    }
                                  />
                                  {/* Botón de descarga dentro del mapa - posicionado debajo de zoom */}
                                  <button
                                    onClick={async () => {
                                      let rasterFile =
                                        rasterFilesRef.current[layerName];
                                      if (!rasterFile) {
                                        // Si no existe, obtener la fecha actual del mapa
                                        const result =
                                          await getCurrentRasterFile(
                                            layerName,
                                            indicator.name,
                                            indicatorWmsUrl,
                                          );
                                        if (result) {
                                          rasterFile = result;
                                        }
                                      }
                                      if (rasterFile) {
                                        downloadRasterFile(rasterFile);
                                      }
                                    }}
                                    className="absolute top-40 right-4 bg-white hover:bg-gray-100 text-gray-700 font-medium rounded-lg p-2 shadow-md transition-colors cursor-pointer z-[1000]"
                                    title={t("spatial.actions.downloadRaster")}
                                  >
                                    <FontAwesomeIcon
                                      icon={faFileArrowDown}
                                      className="h-4 w-4"
                                    />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Acordeón para Indicadores agroclimáticos */}
            {config.spatial?.showAgroclimaticIndicator && (
              <div id="agro-indicators-accordion">
                <h2 id="agro-indicators-accordion-trigger">
                  <button
                    type="button"
                    className="flex items-center justify-between w-full p-5 font-medium text-left text-gray-500 border border-gray-200 hover:bg-gray-100"
                    onClick={() =>
                      setIsAgroIndicatorsOpen(!isAgroIndicatorsOpen)
                    }
                    aria-expanded={isAgroIndicatorsOpen}
                  >
                    <span className="text-xl font-semibold text-gray-800">
                      {t("spatial.accordion.agro.title")}
                    </span>
                    <svg
                      className={`w-6 h-6 shrink-0 ${isAgroIndicatorsOpen ? "rotate-180" : ""}`}
                      fill="currentColor"
                      viewBox="0 0 20 20"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        fillRule="evenodd"
                        d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                        clipRule="evenodd"
                      ></path>
                    </svg>
                  </button>
                </h2>
                <div
                  id="agro-indicators-accordion-content"
                  className={isAgroIndicatorsOpen ? "" : "hidden"}
                  aria-labelledby="agro-indicators-accordion-trigger"
                >
                  <div className="p-5 border border-t-0 border-gray-200">
                    <div className="flex flex-col gap-4">
                      <div>
                        <p className="text-gray-600 mt-2">
                          {t("spatial.agro.description")}
                        </p>
                        <p className="text-gray-500 text-xs sm:text-sm mt-1 flex items-center gap-2">
                          <FontAwesomeIcon
                            icon={faDatabase}
                            className="text-sm"
                          />
                          {t("common.dataSource", {
                            sources: t("common.sourcesEraChirps"),
                          })}
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-4 items-end">
                        {shouldShowAmazoniaCommunities && (
                          <div className="w-full sm:w-64">
                            <label
                              htmlFor="agroIndicatorDepartment"
                              className="block font-medium text-gray-700 mb-2"
                            >
                              {t("spatial.labels.department")}
                            </label>
                            <select
                              id="agroIndicatorDepartment"
                              value={selectedAgroDepartment}
                              onChange={(e) =>
                                setSelectedAgroDepartment(e.target.value)
                              }
                              className="w-full px-4 py-2 border border-gray-300 rounded-md text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-brand-green"
                            >
                              {agroDepartmentOptions.map((department) => (
                                <option
                                  key={department.value}
                                  value={department.value}
                                >
                                  {department.label}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        <div className="w-full sm:w-64">
                          <label
                            htmlFor="agroIndicatorCategory"
                            className="block font-medium text-gray-700 mb-2"
                          >
                            {t("spatial.labels.category")}
                          </label>
                          {loadingAgroCategories ? (
                            <div className="text-gray-500">
                              {t("spatial.loading.categories")}
                            </div>
                          ) : agroIndicatorCategories.length === 0 ? (
                            <div className="text-gray-500">
                              {t("spatial.empty.agroCategories")}
                            </div>
                          ) : (
                            <select
                              id="agroIndicatorCategory"
                              value={selectedAgroCategory?.id || ""}
                              onChange={(e) => {
                                const category = agroIndicatorCategories.find(
                                  (cat) => cat.id === parseInt(e.target.value),
                                );
                                setSelectedAgroCategory(category || null);
                              }}
                              className="w-full px-4 py-2 border border-gray-300 rounded-md text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-brand-green"
                            >
                              {agroIndicatorCategories.map((category) => (
                                <option key={category.id} value={category.id}>
                                  {category.name}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </div>

                      {selectedAgroCategory && (
                        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
                          <p className="text-sm text-gray-700 leading-relaxed">
                            {t("spatial.agro.categoryDescription", {
                              category: selectedAgroCategory.name,
                              description:
                                selectedAgroCategory.description
                                  .charAt(0)
                                  .toLowerCase() +
                                selectedAgroCategory.description.slice(1),
                            })}
                          </p>
                        </div>
                      )}

                      {loadingAgroIndicators ? (
                        <div className="flex items-center justify-center py-12">
                          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-brand-green"></div>
                          <span className="ml-3 text-gray-600">
                            {t("spatial.loading.agroIndicators")}
                          </span>
                        </div>
                      ) : agroIndicators.length === 0 ? (
                        <div className="text-center py-12 text-gray-600">
                          {t("spatial.empty.agroIndicators")}
                        </div>
                      ) : (
                        <div className="flex flex-col gap-8">
                          {agroIndicators.map((indicator) => {
                            const indicatorTemporality =
                              indicator.temporality || "monthly";
                            const departmentSegment =
                              shouldShowAmazoniaCommunities
                                ? `_${selectedAgroDepartment}`
                                : "";
                            const layerName = `agroclimatic_index:agroclimatic_index_${indicatorTemporality}_${countryCode}${departmentSegment}_${indicator.short_name}`;
                            const indicatorWmsUrl = `${GEOSERVER_URL}/agroclimatic_index/wms`;

                            return (
                              <div
                                key={indicator.id}
                                className="flex flex-col gap-3"
                              >
                                <div>
                                  <h3 className="font-semibold text-gray-700 text-lg mb-2">
                                    {indicator.name}
                                  </h3>
                                  {indicator.description && (
                                    <p className="text-sm text-gray-600 leading-relaxed">
                                      {indicator.description}
                                    </p>
                                  )}
                                </div>
                                <div className="relative h-[550px] w-full max-w-full rounded-lg overflow-hidden">
                                  <MapComponent
                                    center={currentCountry.center}
                                    zoom={currentCountry.zoom}
                                    wmsLayers={[
                                      {
                                        url: indicatorWmsUrl,
                                        layers: layerName,
                                        opacity: 1.0,
                                        transparent: true,
                                        title: indicator.name,
                                        unit: indicator.unit,
                                      },
                                    ]}
                                    showMarkers={false}
                                    showZoomControl={true}
                                    showTimeline={true}
                                    showLegend={true}
                                    showAdminLayer={true}
                                    adminLayers={adminLayers}
                                    customMarkers={branchCommunityMarkers}
                                    onTimeChange={(time) =>
                                      handleTimeChange(
                                        time,
                                        layerName,
                                        indicator.name,
                                      )
                                    }
                                  />
                                  <button
                                    onClick={async () => {
                                      let rasterFile =
                                        rasterFilesRef.current[layerName];
                                      if (!rasterFile) {
                                        const result =
                                          await getCurrentRasterFile(
                                            layerName,
                                            indicator.name,
                                            indicatorWmsUrl,
                                          );
                                        if (result) {
                                          rasterFile = result;
                                        }
                                      }
                                      if (rasterFile) {
                                        downloadRasterFile(rasterFile);
                                      }
                                    }}
                                    className="absolute top-40 right-4 bg-white hover:bg-gray-100 text-gray-700 font-medium rounded-lg p-2 shadow-md transition-colors cursor-pointer z-[1000]"
                                    title={t("spatial.actions.downloadRaster")}
                                  >
                                    <FontAwesomeIcon
                                      icon={faFileArrowDown}
                                      className="h-4 w-4"
                                    />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {config.spatial?.showHydrologicalIndicator && (
              <HydrologicalIndicatorsSection
                countryId={countryId}
                adminLayers={adminLayers}
                countryCenter={currentCountry.center}
                countryZoom={currentCountry.zoom}
                communityMarkers={branchCommunityMarkers}
                onTimeChange={handleTimeChange}
                getCurrentRasterFile={getCurrentRasterFile}
                downloadRasterFile={downloadRasterFile}
              />
            )}
          </div>
        </div>
      </main>

      {/* Botón flotante de descarga de todos los rasters */}
      <UIButton
        onClick={downloadAllData}
        disabled={!downloadReady || isPreparingDownload}
        variant="floating"
        className="fixed bottom-28 right-4 sm:bottom-32 sm:right-8 p-4 shadow-lg no-print z-[9999] transition-all hover:scale-110 min-w-[56px] min-h-[56px] rounded-full border bg-white focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:bg-gray-100 disabled:border-gray-300 disabled:text-gray-400 disabled:cursor-not-allowed disabled:opacity-100"
        title={
          !downloadReady
            ? t("spatial.actions.waitingLayers")
            : downloadProgress > 0
              ? t("spatial.actions.downloading", {
                  progress: downloadProgress,
                })
              : t("spatial.actions.downloadAll")
        }
      >
        {downloadProgress > 0 ? (
          <span className="animate-spin rounded-full h-6 w-6 border-b-2 border-white inline-block"></span>
        ) : (
          <FontAwesomeIcon
            icon={faDownload}
            className="h-6 w-6 sm:h-8 sm:w-8"
          />
        )}
      </UIButton>

      {/* Barra de progreso flotante */}
      {downloadProgress > 0 && (
        <div
          className="fixed bottom-28 right-4 sm:bottom-32 sm:right-8 w-56 sm:w-64 bg-white rounded-lg shadow-lg p-3 sm:p-4 no-print"
          style={{ zIndex: 9999 }}
        >
          <p className="text-sm text-gray-700 mb-2">
            {t("spatial.actions.downloading", {
              progress: downloadProgress,
            })}
          </p>
          <div className="w-full bg-gray-200 rounded-full h-2.5">
            <div
              className="bg-green-600 h-2.5 rounded-full transition-all duration-300"
              style={{ width: `${downloadProgress}%` }}
            ></div>
          </div>
        </div>
      )}

      {/* Botón flotante de descarga PDF */}
      {hasDataForPDF && (
        <UIButton
          onClick={handleDownloadPDF}
          disabled={!hasDataForPDF || pdfLoading}
          variant="floating"
          className="fixed bottom-8 right-4 sm:bottom-8 sm:right-8 p-4 shadow-lg no-print z-[9999] transition-all hover:scale-110 min-w-[56px] min-h-[56px] rounded-full border bg-white focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:bg-gray-100 disabled:border-gray-300 disabled:text-gray-400 disabled:cursor-not-allowed disabled:opacity-100"
          title={t("spatial.actions.downloadPdf")}
        >
          {pdfLoading ? (
            <span className="animate-spin rounded-full h-6 w-6 border-b-2 border-white inline-block"></span>
          ) : (
            <FontAwesomeIcon
              icon={faFileText}
              className="h-6 w-6 sm:h-8 sm:w-8"
            />
          )}
        </UIButton>
      )}
    </div>
  );
}
