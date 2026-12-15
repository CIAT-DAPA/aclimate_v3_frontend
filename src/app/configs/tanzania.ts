import { BranchConfig } from "./base";


export const tanzaniaConfig: BranchConfig = {
  name: "tanzania",
  idCountry: 10,
  displayName: "AClimate Tanzania",
  aboutUs: {
    title: "About the tool",
    description:
      "AClimate Tanzania is a web platform that brings together climate and agroclimatic information to support decision-making.",
    projectTitle: "About the project",
    projectDescription: `This platform is developed by the Alliance of Bioversity International & CIAT.`,
    partnersTitle: "Partners",
    projectLink: "https://www.aclimate.org/",
    partners: [
      {
        name: "USAID",
        url: "https://www.usaid.gov/",
        logo: "/assets/img/partners/usaid.png",
        alt: "USAID logo",
      },
      {
        name: "Accelerated Innovation Delivery Initiative (AID-I)",
        logo: "/assets/img/partners/aid_i.png",
        alt: "AID-I logo",
      },
      {
        name: "CGIAR Initiative on Diversification in East and Southern Africa",
        url: "https://www.cgiar.org/initiative/diversification-in-esa/",
        logo: "/assets/img/partners/cgiar.png",
        alt: "CGIAR Diversification in East and Southern Africa logo",
      },
    ],
  },
  showScenario: false,
  station: {
    showClimateIndicator: false,
  },
  spatial: {
    showClimateIndicator: false,
    showAgroclimaticIndicator: false,
    showClimateData: true,
    showHydrologicalIndicator: false,
    showForecastPctChange: false,
  },
  data: {
    center: [-6.37, 34.89],
    zoom: 6,
  },
  analytics: {
    gaId: "G-4V7CZJFVZ8",
  },
};
