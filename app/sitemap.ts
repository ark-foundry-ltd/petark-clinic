import type { MetadataRoute } from "next";

const baseUrl = "https://usepetark.com";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: baseUrl },
    { url: `${baseUrl}/contact` },
    { url: `${baseUrl}/login` },
    { url: `${baseUrl}/terms` },
    { url: `${baseUrl}/privacy-policy` },
  ];
}