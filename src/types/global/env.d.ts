declare module "@/vite-env" {
  interface ENV {
    buildDate: string;
    temp: string;
  }

  const env: ENV;
  export default env;
}
