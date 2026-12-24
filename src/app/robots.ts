import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/landing", "/login", "/privacidade", "/termos"],
        disallow: ["/api/", "/admin", "/emails", "/newsletters", "/clickup", "/financeiro", "/drive", "/github", "/conhecimento", "/indicadores", "/semana", "/configuracoes"],
      },
    ],
  };
}
