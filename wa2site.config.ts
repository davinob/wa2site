import type { Wa2SiteConfig } from "./src/lib/config";

const config: Wa2SiteConfig = {
  site: {
    name: "My Q&A",
    description: "Questions and answers from our WhatsApp group",
    locale: "en",
    experts: [
      {
        name: "Dr. Smith",
        photo: "/images/expert.png",
        bio: "Expert in the field with 15 years of experience answering community questions.",
      },
    ],
  },
  extraction: {
    groupName: "My WhatsApp Group",
    expertPhones: ["+1234567890"],
    categories: [
      "General",
      "Health",
      "Finance",
      "Legal",
      "Family",
      "Technology",
      "Other",
    ],
  },
};

export default config;
