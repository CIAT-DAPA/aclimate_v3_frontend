import { BranchConfig } from "./base";


export const malawiConfig: BranchConfig = {
  name: "malawi",
  idCountry: 11,
  displayName: "AClimate Malawi",
  aboutUs: {
    title: "About the tool",
    description:
      "AClimate Malawi is a web platform that brings together climate and agroclimatic information to support decision-making.",
    projectTitle: "About the project",
    projectDescription: `This platform is developed by the Alliance of Bioversity International & CIAT.`,
    partnersTitle: "Partners",
    projectLink: "https://www.aclimate.org/",
    partners: [
      {
        name: "Alliance Bioversity-CIAT",
        url: "https://alliancebioversityciat.org/",
        logo: "/assets/img/partners/alliance.png",
        alt: "Alliance Bioversity-CIAT logo",
      },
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
    showClimateIndicator: true,
    showAgroclimaticIndicator: false,
    showClimateData: true,
    showHydrologicalIndicator: false,
    showForecastPctChange: false,
  },
  data: {
    center: [-13.25, 34.3],
    zoom: 7,
  },
  analytics: {
    gaId: "G-GH1P4JXBB8",
  },
};
