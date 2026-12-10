/**
 * The look of every e-mail the site sends (ADR 0007): the confirmation of a Prenumeration and an inlägg sent as
 * e-mail. E-mail programs understand little CSS, so this is a single centred table with inline styles, system fonts
 * after the site's own (most programs do not load web fonts) and the design system's colours (src/styles/tokens.json).
 *
 * Pure functions without Astro or node:fs: the Worker and the build both call them.
 */

/** The design system's colours, as e-mail programs need them: plain hex. */
const FARG = {
  green: "#0E4A38",
  cotton: "#FBFBF8",
  white: "#FFFFFF",
  ink: "#0B2E24",
  inkSoft: "#3D5E53",
  mint: "#CFE3D8",
  gold: "#F4B400",
} as const;

const TEXT = `'Familjen Grotesk', Helvetica, Arial, sans-serif`;
const RUBRIK = `'Bricolage Grotesque', 'Familjen Grotesk', Helvetica, Arial, sans-serif`;

/** Escapes text for HTML. Everything that comes from an inlägg or a visitor goes through this. */
export function skydda(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

/** A gold button with ink text, as on the site. `href` must already be safe (an address the site made). */
export function knapp(text: string, href: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:28px 0 8px"><tr><td style="background:${FARG.gold};border-radius:999px"><a href="${skydda(href)}" style="display:inline-block;padding:14px 26px;font-family:${TEXT};font-size:17px;font-weight:700;color:${FARG.ink};text-decoration:none !important">${skydda(text)}</a></td></tr></table>`;
}

export interface Brev {
  /** The `<title>` and, in the send script, the e-mail's subject. Plain text. */
  amne: string;
  /** Shown in the list of e-mails before the e-mail is opened. Plain text. */
  forhandstext: string;
  /** The body: HTML that is already safe. */
  innehall: string;
  /** The small print at the bottom: HTML that is already safe. */
  fot: string;
}

/** A whole e-mail as an HTML document. */
export function brev({ amne, forhandstext, innehall, fot }: Brev): string {
  return `<!doctype html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="robots" content="noindex">
<title>${skydda(amne)}</title>
<style>
  .innehall a { color: ${FARG.green}; font-weight: 600; }
  .innehall img { max-width: 100%; height: auto; }
  .innehall h2, .innehall h3 { font-family: ${RUBRIK}; color: ${FARG.ink}; line-height: 1.2; margin: 28px 0 10px; }
  .innehall p, .innehall li { margin: 0 0 16px; }
</style>
</head>
<body style="margin:0;padding:0;background:${FARG.cotton}">
<div style="display:none;max-height:0;overflow:hidden">${skydda(forhandstext)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${FARG.cotton}">
<tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px">
<tr><td style="background:${FARG.green};padding:22px 32px;border-radius:8px 8px 0 0">
<span style="font-family:${RUBRIK};font-size:24px;font-weight:700;letter-spacing:-0.02em;color:${FARG.cotton}">Streetlight</span>
</td></tr>
<tr><td style="background:${FARG.gold};height:4px;line-height:4px;font-size:0">&nbsp;</td></tr>
<tr><td class="innehall" style="background:${FARG.white};padding:32px;font-family:${TEXT};font-size:18px;line-height:1.55;color:${FARG.ink}">
${innehall}
</td></tr>
<tr><td style="padding:20px 32px;font-family:${TEXT};font-size:14px;line-height:1.5;color:${FARG.inkSoft}">
${fot}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`;
}

/** The style of the e-mail's heading, for the inlägg and the confirmation alike. */
export const RUBRIKSTIL = `font-family:${RUBRIK};font-size:30px;line-height:1.1;letter-spacing:-0.02em;color:${FARG.ink};margin:0 0 16px`;

/** The style of a lede under the heading. */
export const INGRESSTIL = `font-size:20px;line-height:1.45;color:${FARG.inkSoft};margin:0 0 20px`;

/** The style of the small line above the heading (Ämne and date). */
export const METASTIL = `font-size:14px;font-weight:600;letter-spacing:0.02em;color:${FARG.inkSoft};margin:0 0 10px`;

export interface Bekraftelse {
  /** The link that confirms the Prenumeration. */
  lank: string;
  /** How many days the link works. */
  dagar: number;
}

/** The confirmation e-mail sent after the form on Nyheter, as HTML and plain text. */
export function bekraftelsebrev({ lank, dagar }: Bekraftelse): { amne: string; html: string; text: string } {
  const amne = "Bekräfta att du vill få Streetlights nyheter";
  const html = brev({
    amne,
    forhandstext: "Ett klick, så får du föreningens nyheter med e-post.",
    innehall: [
      `<h1 style="${RUBRIKSTIL}">Bekräfta din e-post</h1>`,
      `<p>Den här adressen har anmälts för att få nyheter från Streetlight med e-post. Klicka på knappen, så är det klart.</p>`,
      knapp("Ja, skicka nyheterna till mig", lank),
      `<p style="font-size:15px;color:${FARG.inkSoft}">Länken fungerar i ${dagar} dagar. Var det inte du som anmälde dig behöver du inte göra något. Då får du inga fler mejl från oss.</p>`,
    ].join("\n"),
    fot: "Streetlight är en ideell förening som stöttar 20 barns skolgång i Addis Abeba.",
  });
  const text = [
    "Bekräfta din e-post",
    "",
    "Den här adressen har anmälts för att få nyheter från Streetlight med e-post. Öppna länken, så är det klart:",
    lank,
    "",
    `Länken fungerar i ${dagar} dagar. Var det inte du som anmälde dig behöver du inte göra något. Då får du inga fler mejl från oss.`,
  ].join("\n");
  return { amne, html, text };
}

/**
 * Makes the links and images in an inlägg's body work in an e-mail: a relative address becomes absolute on the site.
 * An image without an ordinary address (an image in the body that Astro has not yet optimised) is left out; the
 * inlägg on the site still has it.
 */
export function gorAbsolut(html: string, bas: string): string {
  return html
    .replace(/<img\b(?![^>]*\ssrc=)[^>]*>/gi, "")
    .replace(/\s(href|src)="([^"]*)"/gi, (helt, attribut: string, adress: string) => {
      if (/^(https?:|mailto:|tel:|#)/i.test(adress)) return helt;
      try {
        return ` ${attribut}="${new URL(adress.replaceAll("&amp;", "&"), bas).href.replaceAll("&", "&amp;")}"`;
      } catch {
        return helt;
      }
    });
}

export interface Inlaggsbrev {
  titel: string;
  /** The Ämne's name, such as "Rapport från Addis Abeba". */
  amne: string;
  /** The date as the site writes it. */
  datum: string;
  plats?: string;
  ingress: string;
  /** The inlägg's image, at an absolute address. */
  bild?: { src: string; alt: string };
  /** The body as HTML from the Markdown, already absolute (gorAbsolut). */
  innehall: string;
  /** The inlägg on the site. */
  lank: string;
  /** The link that ends the Prenumeration. In a broadcast, Resend's placeholder (AVSLUTA_PLATSHALLARE). */
  avsluta: string;
}

/** An inlägg as an e-mail: the same heading, lede, image and text as on the site, and a link to it. */
export function inlaggsbrev(inlagg: Inlaggsbrev): string {
  const meta = [inlagg.amne, inlagg.datum, inlagg.plats].filter(Boolean).map((t) => skydda(t!)).join(" · ");
  return brev({
    amne: inlagg.titel,
    forhandstext: inlagg.ingress,
    innehall: [
      `<p style="${METASTIL}">${meta}</p>`,
      `<h1 style="${RUBRIKSTIL}">${skydda(inlagg.titel)}</h1>`,
      `<p style="${INGRESSTIL}">${skydda(inlagg.ingress)}</p>`,
      inlagg.bild
        ? `<img src="${skydda(inlagg.bild.src)}" alt="${skydda(inlagg.bild.alt)}" width="536" style="display:block;width:100%;max-width:536px;height:auto;border-radius:6px;margin:0 0 24px">`
        : "",
      inlagg.innehall,
      knapp("Läs inlägget på sajten", inlagg.lank),
    ]
      .filter(Boolean)
      .join("\n"),
    fot: `Du får det här mejlet för att du har anmält dig till Streetlights nyheter med e-post. <a href="${skydda(inlagg.avsluta)}" style="color:${FARG.inkSoft}">Sluta få nyheterna med e-post</a>.`,
  });
}
