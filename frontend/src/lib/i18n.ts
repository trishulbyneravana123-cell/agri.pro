import type { SupportedLanguage } from "@/types/api";

export const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  en: "English",
  kn: "ಕನ್ನಡ (Kannada)",
  hi: "हिन्दी (Hindi)",
};

interface Dictionary {
  tagline: string;
  nav: {
    home: string;
    dashboard: string;
    crop: string;
    disease: string;
    assistant: string;
    soil: string;
    history: string;
    settings: string;
    about: string;
    signIn: string;
    signOut: string;
  };
  hero: {
    badge: string;
    title: string;
    subtitle: string;
    ctaPrimary: string;
    ctaSecondary: string;
  };
  dashboard: {
    welcome: string;
    subtitle: string;
    totalCrops: string;
    totalDiseases: string;
    totalSoil: string;
    totalChats: string;
    quickActions: string;
    recentActivity: string;
    noDataTitle: string;
    noDataDesc: string;
  };
}

export const TRANSLATIONS: Record<SupportedLanguage, Dictionary> = {
  en: {
    tagline: "Smarter Farming Through Artificial Intelligence",
    nav: {
      home: "Home",
      dashboard: "Dashboard",
      crop: "Crop Recommendation",
      disease: "Disease Detection",
      assistant: "AgriSense Assistant",
      soil: "Soil & Fertilizer",
      history: "Prediction History",
      settings: "Profile & Settings",
      about: "About Project",
      signIn: "Sign In",
      signOut: "Sign Out",
    },
    hero: {
      badge: "AI-Powered Agricultural Decision Support",
      title: "Smarter Farming Through Artificial Intelligence",
      subtitle:
        "Unify machine learning crop suitability, deep learning leaf disease screening, reference-based soil fertility advisory, and multilingual Gemini AI guidance in one transparent platform.",
      ctaPrimary: "Open Dashboard",
      ctaSecondary: "Explore Modules",
    },
    dashboard: {
      welcome: "Farm Intelligence Overview",
      subtitle: "Monitor your saved analyses, soil nutrient trends, and AI modules in one workspace.",
      totalCrops: "Crop Predictions",
      totalDiseases: "Disease Analyses",
      totalSoil: "Soil Reports",
      totalChats: "AI Consultations",
      quickActions: "Quick Actions",
      recentActivity: "Recent Activity",
      noDataTitle: "No saved predictions yet",
      noDataDesc:
        "Run a crop recommendation, leaf disease scan, or soil analysis to see your real agronomic history here.",
    },
  },
  kn: {
    tagline: "ಕೃತಕ ಬುದ್ಧಿಮತ್ತೆಯ ಮೂಲಕ ಸ್ಮಾರ್ಟ್ ಕೃಷಿ",
    nav: {
      home: "ಮುಖಪುಟ",
      dashboard: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್",
      crop: "ಬೆಳೆ ಶಿಫಾರಸು",
      disease: "ರೋಗ ಪತ್ತೆ",
      assistant: "ಕೃಷಿ ಸಹಾಯಕ",
      soil: "ಮಣ್ಣು ಮತ್ತು ಗೊಬ್ಬರ",
      history: "ಇತಿಹಾಸ",
      settings: "ಪ್ರೊಫೈಲ್ ಮತ್ತು ಸೆಟ್ಟಿಂಗ್ಸ್",
      about: "ಯೋಜನೆಯ ಬಗ್ಗೆ",
      signIn: "ಲಾಗಿನ್",
      signOut: "ಲಾಗ್ ಔಟ್",
    },
    hero: {
      badge: "ಎಐ ಆಧಾರಿತ ಕೃಷಿ ನಿರ್ಧಾರ ಬೆಂಬಲ",
      title: "ಕೃತಕ ಬುದ್ಧಿಮತ್ತೆಯ ಮೂಲಕ ಸ್ಮಾರ್ಟ್ ಕೃಷಿ",
      subtitle:
        "ಬೆಳೆ ಶಿಫಾರಸು, ಎಲೆ ರೋಗ ತಪಾಸಣೆ, ಮಣ್ಣಿನ ಆರೋಗ್ಯ ಸಲಹೆ ಮತ್ತು ಕನ್ನಡದಲ್ಲಿ ಎಐ ಕೃಷಿ ಮಾರ್ಗದರ್ಶನವನ್ನು ಒಂದೇ ವೇದಿಕೆಯಲ್ಲಿ ಪಡೆಯಿರಿ.",
      ctaPrimary: "ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ತೆರೆಯಿರಿ",
      ctaSecondary: "ಮಾಡ್ಯೂಲ್‌ಗಳನ್ನು ನೋಡಿ",
    },
    dashboard: {
      welcome: "ಕೃಷಿ ಬುದ್ಧಿಮತ್ತೆ ಅವಲೋಕನ",
      subtitle: "ನಿಮ್ಮ ಉಳಿಸಿದ ವಿಶ್ಲೇಷಣೆಗಳು, ಮಣ್ಣಿನ ಪೋಷಕಾಂಶಗಳು ಮತ್ತು ಎಐ ಸಾಧನಗಳನ್ನು ಇಲ್ಲಿ ನೋಡಿ.",
      totalCrops: "ಬೆಳೆ ಶಿಫಾರಸುಗಳು",
      totalDiseases: "ರೋಗ ವಿಶ್ಲೇಷಣೆಗಳು",
      totalSoil: "ಮಣ್ಣಿನ ವರದಿಗಳು",
      totalChats: "ಎಐ ಸಂವಾದಗಳು",
      quickActions: "ತ್ವರಿತ ಕ್ರಿಯೆಗಳು",
      recentActivity: "ಇತ್ತೀಚಿನ ಚಟುವಟಿಕೆ",
      noDataTitle: "ಇನ್ನೂ ಯಾವುದೇ ವರದಿಗಳು ಉಳಿಸಲಾಗಿಲ್ಲ",
      noDataDesc:
        "ನಿಮ್ಮ ನಿಜವಾದ ಕೃಷಿ ಇತಿಹಾಸವನ್ನು ನೋಡಲು ಬೆಳೆ ಶಿಫಾರಸು, ರೋಗ ತಪಾಸಣೆ ಅಥವಾ ಮಣ್ಣಿನ ವಿಶ್ಲೇಷಣೆ ನಡೆಸಿ.",
    },
  },
  hi: {
    tagline: "आर्टिफिशियल इंटेलिजेंस के माध्यम से स्मार्ट खेती",
    nav: {
      home: "होम",
      dashboard: "डैशबोर्ड",
      crop: "फसल अनुशंसा",
      disease: "रोग पहचान",
      assistant: "एग्रीसेंस सहायक",
      soil: "मिट्टी और उर्वरक",
      history: "इतिहास",
      settings: "प्रोफ़ाइल और सेटिंग्स",
      about: "परियोजना के बारे में",
      signIn: "साइन इन",
      signOut: "साइन आउट",
    },
    hero: {
      badge: "एआई-संचालित कृषि निर्णय सहायता",
      title: "आर्टिफिशियल इंटेलिजेंस के माध्यम से स्मार्ट खेती",
      subtitle:
        "मशीन लर्निंग फसल चयन, डीप लर्निंग पत्ती रोग जांच, मृदा स्वास्थ्य सलाह और हिंदी में जेमिनी एआई मार्गदर्शन एक ही मंच पर प्राप्त करें।",
      ctaPrimary: "डैशबोर्ड खोलें",
      ctaSecondary: "मॉड्यूल देखें",
    },
    dashboard: {
      welcome: "फार्म इंटेलिजेंस अवलोकन",
      subtitle: "अपने सहेजे गए विश्लेषण, मिट्टी के पोषक तत्व और एआई टूल एक जगह देखें।",
      totalCrops: "फसल अनुशंसाएँ",
      totalDiseases: "रोग विश्लेषण",
      totalSoil: "मृदा रिपोर्ट",
      totalChats: "एआई परामर्श",
      quickActions: "त्वरित कार्य",
      recentActivity: "हालिया गतिविधि",
      noDataTitle: "अभी तक कोई रिकॉर्ड सहेजा नहीं गया है",
      noDataDesc:
        "अपना वास्तविक कृषि इतिहास देखने के लिए फसल अनुशंसा, रोग जांच या मृदा विश्लेषण चलाएँ।",
    },
  },
};
