import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "UL Navigator AI",
    short_name: "UL Navigator",
    description: "An independent guide to University of Limerick courses, modules and student life.",
    lang: "en-GB",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f7ef",
    theme_color: "#234f3d",
    categories: ["education", "productivity"],
    icons: [
      { src: "/icons/navigator-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/navigator-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/navigator-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Ask AI", url: "/chat", description: "Ask a question and follow the sources" },
      { name: "My semester", url: "/my-semester", description: "Your modules and study plan" },
      { name: "Grade target planner", url: "/grade-planner", description: "Calculate a target in your browser" },
    ],
  };
}
