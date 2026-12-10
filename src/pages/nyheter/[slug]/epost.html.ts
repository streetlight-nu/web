import path from "node:path";

import type { APIRoute, ImageMetadata } from "astro";
import { getImage } from "astro:assets";
import type { CollectionEntry } from "astro:content";

import { amne } from "@/lib/amnen";
import { gorAbsolut, inlaggsbrev, skydda } from "@/lib/epostmall";
import { formateraDatum } from "@/lib/nyheter";
import { allaNyheter } from "@/lib/nyheter-samling";
import { AVSLUTA_PLATSHALLARE } from "@/lib/utskick";
import { href } from "@/lib/utils";

/**
 * An inlägg as e-mail, at /nyheter/<slug>/epost.html (ADR 0007). The send script (scripts/skicka-inlagg.mjs) fetches
 * this from the published site and sends it with Resend, so the e-mail is built from the same Markdown as the page.
 * No page links here, and the document asks search engines not to list it.
 */
/** Every image under src/assets, by its path from the repo's root ("/src/assets/nyheter/…"). */
const bilder = import.meta.glob<ImageMetadata>("/src/assets/**/*.{jpg,jpeg,png,webp,avif,gif}", {
  eager: true,
  import: "default",
});

/** An image as the e-mail shows it: a JPEG at twice the column's width, at an absolute address. */
async function epostbild(bild: ImageMetadata, bas: URL): Promise<string> {
  return new URL((await getImage({ src: bild, width: 1072, format: "jpg" })).src, bas).href;
}

/**
 * Astro leaves an image in the body of an inlägg as a placeholder (`<img __ASTRO_IMAGE_="{…}">`) until the page is
 * rendered. Here it becomes an ordinary image with an absolute address. One that cannot be found is left for
 * gorAbsolut to remove.
 */
async function bilderIBrodtexten(html: string, fil: string | undefined, bas: URL): Promise<string> {
  const delar = await Promise.all(
    html.split(/(<img __ASTRO_IMAGE_="[^"]*"[^>]*>)/).map(async (del) => {
      const json = del.match(/^<img __ASTRO_IMAGE_="([^"]*)"/)?.[1];
      if (!json || !fil) return del;
      const { src, alt } = JSON.parse(json.replaceAll("&quot;", '"').replaceAll("&amp;", "&")) as { src: string; alt?: string };
      const bild = bilder[`/${path.posix.normalize(path.posix.join(path.posix.dirname(fil), src))}`];
      if (!bild) return del;
      return `<img src="${skydda(await epostbild(bild, bas))}" alt="${skydda(alt ?? "")}" width="536" style="display:block;width:100%;max-width:536px;height:auto;border-radius:6px">`;
    }),
  );
  return delar.join("");
}

export async function getStaticPaths() {
  const allaInlagg = await allaNyheter();
  return allaInlagg.map((inlagg) => ({ params: { slug: inlagg.id }, props: { inlagg } }));
}

export const GET: APIRoute<{ inlagg: CollectionEntry<"nyheter"> }> = async ({ props, site, params }) => {
  const { title, date, topic, place, lede, image, imageAlt } = props.inlagg.data;
  const bas = site ?? new URL("http://localhost:4321");
  const sida = new URL(href(`/nyheter/${params.slug}/`), bas).href;
  const bild = image ? { src: await epostbild(image, bas), alt: imageAlt! } : undefined;
  const brodtext = await bilderIBrodtexten(props.inlagg.rendered?.html ?? "", props.inlagg.filePath, bas);

  const html = inlaggsbrev({
    titel: title,
    amne: amne(topic).namn,
    datum: formateraDatum(date),
    plats: place,
    ingress: lede,
    bild,
    innehall: gorAbsolut(brodtext, sida),
    lank: sida,
    avsluta: AVSLUTA_PLATSHALLARE,
  });
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
};
