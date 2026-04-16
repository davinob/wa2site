export interface Wa2SiteConfig {
  site: {
    name: string;
    description: string;
    locale: string;
    experts: {
      name: string;
      photo: string;
      bio: string;
    }[];
  };
  extraction: {
    groupName: string;
    expertPhones: string[];
    categories: string[];
  };
}

import siteConfig from "@/../wa2site.config";

export function getConfig(): Wa2SiteConfig {
  return siteConfig;
}
