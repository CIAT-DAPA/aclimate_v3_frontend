import { BranchConfig } from "./base";


export const peruConfig: BranchConfig = {
  name: "peru",
  idCountry: 7,
  displayName: "AClimate Perú",
  aboutUs: {
    title: "Sobre la herramienta",
    description:
      "AClimate Perú es una plataforma web que reúne información climática y agroclimática para apoyar la toma de decisiones.",
    projectTitle: "Sobre el proyecto",
    projectDescription: `Esta plataforma es desarrollada por la Alianza Bioversity International & CIAT.`,
    partnersTitle: "Colaboradores",
    projectLink: "https://www.aclimate.org/",
    partners: [
      {
        name: "Alliance Bioversity-CIAT",
        url: "https://alliancebioversityciat.org/",
        logo: "/assets/img/partners/alliance.png",
        alt: "Alliance Bioversity-CIAT logo",
      },
      {
        name: "CGIAR",
        url: "https://cgiar.org/",
        logo: "/assets/img/partners/cgiar.png",
        alt: "CGIAR logo",
      },
      {
        name: "PERU Hub (Peruvian Extension and Research Utilization)",
        url: "https://alliancebioversityciat.org/stories/kick-meeting-peru-hub-peruvian-extension-and-research-utilization-project-will-bring",
        logo: "/assets/img/partners/peru_hub.png",
        alt: "PERU Hub logo",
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
    center: [-9.19, -75.0],
    zoom: 5,
  },
  analytics: {
    gaId: "G-0BLC9BPZH4",
  },
};
