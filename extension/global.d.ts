declare global {
  interface ImportMeta {
    env?: {
      VITE_BASE_PATH?: string;
      VITE_UDAY_API_URL?: string;
      VITE_UDAY_API_URL_EU?: string;
      VITE_UDAY_API_URL_US?: string;
      VITE_UDAY_CLIENT_FACING_URL?: string;
      VITE_UDAY_REGION?: string;
      VITE_UDAY_REGION_STORAGE_KEY?: string;
    };
  }
}

export {};
