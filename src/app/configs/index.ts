import { getDefaultConfig, BranchConfig } from "./base";
import { hondurasConfig } from "./honduras";
import { amazoniaConfig } from "./sat";
import { nicaraguaConfig } from "./nicaragua";
import { salvadorConfig } from "./salvador";
import { guatemalaConfig } from "./guatemala";
import { colombiaConfig } from "./colombia";
import { peruConfig } from "./peru";
import { angolaConfig } from "./angola";
import { malawiConfig } from "./malawi";
import { zambiaConfig } from "./zambia";
import { tanzaniaConfig } from "./tanzania";
import { COUNTRY_NAME } from "../config";

// Función para obtener el nombre de la rama actual basado en COUNTRY_NAME
const getCurrentBranch = (): string => {
  // Usar COUNTRY_NAME en lowercase para comparación
  const countryName = COUNTRY_NAME.toLowerCase();

  // Mapear nombres de países a configuraciones (case insensitive)
  switch (countryName) {
    case "honduras":
      return "honduras";
    case "sat amazonia":
    case "sat":
    case "amazonia":
      return "amazonia";
    case "nicaragua":
      return "nicaragua";
    case "el salvador":
    case "salvador":
      return "salvador";
    case "guatemala":
      return "guatemala";
    case "colombia":
      return "colombia";
    case "peru":
    case "perú":
      return "peru";
    case "angola":
      return "angola";
    case "malawi":
      return "malawi";
    case "zambia":
      return "zambia";
    case "tanzania":
      return "tanzania";
    default:
      return "default";
  }
};

// Mapa de configuraciones por rama
const branchConfigs: Record<string, BranchConfig> = {
  default: getDefaultConfig(),
  honduras: hondurasConfig,
  amazonia: amazoniaConfig,
  nicaragua: nicaraguaConfig,
  salvador: salvadorConfig,
  guatemala: guatemalaConfig,
  colombia: colombiaConfig,
  peru: peruConfig,
  angola: angolaConfig,
  malawi: malawiConfig,
  zambia: zambiaConfig,
  tanzania: tanzaniaConfig,
};

// Hook para obtener la configuración actual
export const useBranchConfig = (): BranchConfig => {
  const currentBranch = getCurrentBranch();
  return branchConfigs[currentBranch] || getDefaultConfig();
};

// Función para obtener configuración de forma sincrónica
export const getBranchConfig = (branch?: string): BranchConfig => {
  const targetBranch = branch || getCurrentBranch();
  return branchConfigs[targetBranch] || getDefaultConfig();
};

// Exportar configuraciones específicas para uso directo
export {
  hondurasConfig,
  amazoniaConfig,
  nicaraguaConfig,
  salvadorConfig,
  guatemalaConfig,
  colombiaConfig,
  peruConfig,
  angolaConfig,
  malawiConfig,
  zambiaConfig,
  tanzaniaConfig,
};
export type { BranchConfig };
