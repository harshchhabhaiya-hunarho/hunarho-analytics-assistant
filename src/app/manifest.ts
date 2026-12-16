import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Hunarho Analytics AI",
    short_name: "Hunarho AI",
    description:
      "Voice- and chat-controlled Google Analytics 4 command center with executive insights.",
    start_url: "/",
    display: "standalone",
    background_color: "#eef1fc",
    theme_color: "#36348E",
    icons: [
      {
        src: "/hunarho_small_logo.png",
        sizes: "192x192",
        type: "image/png",
      },
      {
        src: "/hunarho_small_logo.png",
        sizes: "512x512",
        type: "image/png",
      },
    ],
  };
}
