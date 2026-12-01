import tailwindcss from "@tailwindcss/vite";
import scholarPublications from "./assets/scholar_publications.json";

const academicPaperCount = scholarPublications.filter(
  (pub) => !("venue" in pub && typeof pub.venue === "string" && /github/i.test(pub.venue)),
).length;

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-04-24",
  devtools: { enabled: process.env.NODE_ENV === "development" },
  ssr: true,

  runtimeConfig: {
    public: {
      academicPaperCount,
    },
  },

  features: {
    inlineStyles: true,
  },

  experimental: {
    appManifest: false,
    defaults: {
      nuxtLink: {
        prefetchOn: {
          visibility: false,
          interaction: true,
        },
      },
    },
  },

  routeRules: {
    "/**": {
      headers: {
        "Strict-Transport-Security": "max-age=31536000; includeSubDomains; preload",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "DENY",
        "Cross-Origin-Opener-Policy": "same-origin",
        "Referrer-Policy": "strict-origin-when-cross-origin",
        "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      },
    },
    "/images/**": {
      headers: {
        "Cache-Control": "public, max-age=2592000",
      },
    },
    "/favicon.svg": {
      headers: {
        "Cache-Control": "public, max-age=2592000",
      },
    },
    "/favicon.ico": {
      headers: {
        "Cache-Control": "public, max-age=2592000",
      },
    },
    "/apple-touch-icon.png": {
      headers: {
        "Cache-Control": "public, max-age=2592000",
      },
    },
    "/meet": {
      redirect: { to: "https://calendar.app.google/Bdwk9knaB9bQ1Cge9", statusCode: 301 },
    },
  },

  modules: [
    "@nuxt/eslint",
    "@nuxt/fonts",
    "@pinia/nuxt",
    "@nuxtjs/sitemap",
    "nuxt-link-checker",
    "nitro-cloudflare-dev",
  ],
  // For the sitemap module.
  site: {
    url: "https://lucainvernizzi.net",
    name: "Luca Invernizzi",
  },
  sitemap: {
    zeroRuntime: true,
  },
  nitro: {
    prerender: {
      crawlLinks: true,
      routes: [
        "/",
        "/cv",
        "/projects",
        "/publications",
        "/committees",
      ],
    },
    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
    },
  },
  linkChecker: {
    failOnError: true,
  },
  typescript: {
    typeCheck: true,
  },
  // Families are referenced from the `--font-*` tokens in assets/css/main.css;
  // @nuxt/fonts downloads and self-hosts them at build time.
  fonts: {
    defaults: {
      subsets: ["latin"],
      styles: ["normal"],
    },
    families: [
      {
        name: "Manrope",
        provider: "google",
        weights: ["400 700"],
        fallbacks: [],
        preload: true,
      },
      {
        name: "IBM Plex Mono",
        provider: "google",
        weights: [400, 500],
        fallbacks: [],
        preload: { subsets: ["latin"], styles: ["normal"], weights: [400, 500] },
      },
    ],
  },
  css: ["~/assets/css/main.css", "~/assets/css/transitions.css"],
  app: {
    head: {
      meta: [
        { charset: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { name: "robots", content: "index,follow" },
        { name: "theme-color", content: "#0d0d0f" },
      ],
      link: [
        { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
        { rel: "icon", type: "image/x-icon", href: "/favicon.ico", sizes: "any" },
        { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png" },
      ],
    },
    pageTransition: {
      name: "page",
      mode: "out-in",
    },
  },
  sourcemap: {
    server: false, // Disable source maps for server-side code
    client: false, // Disable source maps for client-side code
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      sourcemap: false, // Disable source map generation
      minify: "terser", // Use Terser for minification
      terserOptions: {
        format: {
          comments: false, // Strip comments from generated JavaScript
        },
        compress: {
          drop_console: true, // Remove console statements
          drop_debugger: true, // Remove debugger statements
        },
      },
    },
  },
});
