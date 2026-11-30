import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MediBot Clinical Operations Platform",
    short_name: "MediBot",
    description:
      "Secure-by-default multi-agent clinical operations platform for Indonesian clinics.",
    start_url: "/login",
    display: "standalone",
    background_color: "#f8fafc",
    theme_color: "#0d9488",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }]
  };
}
