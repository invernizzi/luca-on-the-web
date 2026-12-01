<template>
  <div class="min-h-screen text-text-primary flex flex-col">
    <!-- Background elements with lower z-index (the page background itself is on <body>, see app.vue) -->
    <LazyGameOfLife hydrate-on-idle />
    <!-- Foreground content with higher z-index -->
    <div class="relative z-20 flex flex-col min-h-screen">
      <NavBar />
      <PageTransition>
        <SwipeHandler>
          <main class="relative flex-grow">
            <slot />
          </main>
        </SwipeHandler>
      </PageTransition>
      <footer class="mt-auto border-t border-white/[0.08]">
        <div
          class="max-w-[980px] mx-auto px-5 sm:px-7 py-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs font-mono text-text-secondary"
        >
          <p>© {{ new Date().getFullYear() }} Luca Invernizzi</p>
          <p>Zurich, Switzerland</p>
        </div>
      </footer>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useOpenGraphStore } from "~/stores/open_graph";

const ogStore = useOpenGraphStore();
const route = useRoute();

// --- Schema.org Structured Data (JSON-LD) ---
// Test with https://search.google.com/test/rich-results
// Test with https://validator.schema.org/
const schemaOrgJson = computed(() => {
  const siteUrl = ogStore.siteUrl;
  const identityId = `${siteUrl}#identity`;
  const websiteId = `${siteUrl}#website`;
  const breadcrumbId = `${siteUrl}#breadcrumb`;
  const imageId = `${siteUrl}#/schema/image/1`;

  const personFields = {
    name: ogStore.personName,
    givenName: ogStore.personGivenName,
    familyName: ogStore.personFamilyName,
    description: ogStore.personDescription,
    jobTitle: ogStore.personJobTitle,
    email: ogStore.personEmail,
    url: siteUrl,
    sameAs: ogStore.personSocialProfiles,
    worksFor: {
      "@type": "Organization",
      name: ogStore.employerName,
      url: ogStore.employerUrl,
    },
  };

  const graph: Record<string, unknown>[] = [
    {
      "@id": ogStore.currentPageUrl,
      "@type": "WebPage",
      description: ogStore.pageDescription,
      name: ogStore.pageTitle,
      url: ogStore.currentPageUrl,
      about: { "@id": identityId },
      breadcrumb: { "@id": breadcrumbId },
      isPartOf: { "@id": websiteId },
      potentialAction: [
        {
          "@type": "ReadAction",
          target: [ogStore.currentPageUrl],
        },
      ],
    },
    {
      "@id": websiteId,
      "@type": "WebSite",
      description: ogStore.siteDescription,
      inLanguage: "en-US",
      name: ogStore.siteName,
      url: siteUrl,
      publisher: { "@id": identityId },
    },
    {
      "@id": identityId,
      "@type": "Person",
      ...personFields,
      image: { "@id": imageId },
    },
    {
      "@id": breadcrumbId,
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", name: "Home", item: siteUrl, position: 1 },
        { "@type": "ListItem", name: "Projects", item: `${siteUrl}/projects`, position: 2 },
        { "@type": "ListItem", name: "Publications", item: `${siteUrl}/publications`, position: 3 },
        { "@type": "ListItem", name: "Service", item: `${siteUrl}/committees`, position: 4 },
        { "@type": "ListItem", name: "CV", item: `${siteUrl}/cv`, position: 5 },
      ],
    },
    {
      "@id": imageId,
      "@type": "ImageObject",
      contentUrl: ogStore.personImageUrlAbsolute,
      inLanguage: "en-US",
      url: ogStore.personImageUrlAbsolute,
    },
  ];

  if (route.path === "/") {
    graph.push({
      "@id": `${siteUrl}#profilepage`,
      "@type": "ProfilePage",
      url: ogStore.currentPageUrl,
      mainEntity: { "@id": identityId },
    });
  }

  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": graph,
  })
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
});

// --- SEO Meta Tags (including Open Graph & Twitter Cards) ---
useSeoMeta({
  title: () => ogStore.pageTitle,
  description: () => ogStore.pageDescription,

  // -- Open Graph (og:*) --
  ogTitle: () => ogStore.pageTitle,
  ogDescription: () => ogStore.pageDescription,
  ogUrl: () => ogStore.currentPageUrl,
  ogType: "website",
  ogLocale: "en_US",
  ogSiteName: () => ogStore.siteName,
  ogImage: () => ogStore.personImageUrlAbsolute,

  // -- Twitter Card (twitter:*) --
  twitterCard: "summary_large_image",
  twitterSite: () => `@${ogStore.twitterHandle}`,
  twitterCreator: () => `@${ogStore.twitterHandle}`,
  twitterTitle: () => ogStore.pageTitle,
  twitterDescription: () => ogStore.pageDescription,
  twitterImage: () => ogStore.personImageUrlAbsolute,
});

// --- Set Canonical Link & Structured Data ---
useHead({
  htmlAttrs: { lang: "en-US" },
  link: [
    {
      rel: "canonical",
      href: () => ogStore.currentPageUrl,
    },
  ],
  script: [
    {
      key: "schema-org-graph",
      type: "application/ld+json",
      textContent: schemaOrgJson,
    },
  ],
});
</script>
