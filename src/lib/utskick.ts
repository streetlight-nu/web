/**
 * Sends an inlägg as e-mail with Resend (ADR 0007). Called by scripts/skicka-inlagg.mjs, which the GitHub Action
 * "Skicka inlägg med e-post" runs when an editor presses the button in Pages CMS.
 *
 * The e-mail is the inlägg's e-mail version on the published site (/nyheter/<slug>/epost.html), so nothing is sent
 * before the inlägg is out. An inlägg is sent to everyone once: the broadcast is named after the inlägg
 * (`utskicksnamn`), and an inlägg that already has one is not sent again. A test (`prov`) goes only to the test
 * addresses and can be repeated.
 *
 * Pure apart from `fetch`, which the tests replace. It imports nothing, so the script can run it with Node's own
 * TypeScript support, without a build.
 */

/** Resend's placeholder for the link that ends a Prenumeration. Resend fills it in, per contact, in a broadcast. */
export const AVSLUTA_PLATSHALLARE = "{{{RESEND_UNSUBSCRIBE_URL}}}";

/** The broadcast's name in Resend for an inlägg, which is also how a second send is stopped. */
export function utskicksnamn(slug: string): string {
  return `inlagg:${slug}`;
}

/** An inlägg's slug from its path in the repo, as Pages CMS sends it, or undefined if it is not an inlägg. */
export function slugFranSokvag(sokvag: string): string | undefined {
  return sokvag.match(/^src\/content\/nyheter\/([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/)?.[1];
}

const API = "https://api.resend.com";

export interface Utskick {
  slug: string;
  /** A test to `provmottagare` instead of the whole segment. */
  prov: boolean;
  provmottagare: string[];
  /** The site, such as https://www.streetlight.nu, without a trailing slash. */
  sajt: string;
  nyckel: string;
  segment: string;
  fran: string;
  /** Where replies go: the association's contact e-mail, when it is filled in. */
  svaraTill?: string;
  fetch?: typeof fetch;
}

/** Something the editor must be told; the message is shown in Pages CMS's log of the run. */
export class UtskicksFel extends Error {}

/** Reads the e-mail's subject from the document's `<title>`. */
export function amneFranBrev(html: string): string {
  const titel = html.match(/<title>([^<]*)<\/title>/i)?.[1]?.trim();
  if (!titel) throw new UtskicksFel("E-postversionen saknar <title>.");
  return titel
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&");
}

async function resend(u: Utskick, metod: string, sokvag: string, kropp?: unknown): Promise<unknown> {
  const svar = await (u.fetch ?? fetch)(`${API}${sokvag}`, {
    method: metod,
    headers: { authorization: `Bearer ${u.nyckel}`, "content-type": "application/json" },
    body: kropp === undefined ? undefined : JSON.stringify(kropp),
  });
  const text = await svar.text();
  if (!svar.ok) throw new UtskicksFel(`Resend ${metod} ${sokvag} svarade ${svar.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : undefined;
}

/** Whether Resend already has a broadcast with this name. Pages through all of them. */
async function finnsUtskick(u: Utskick, namn: string): Promise<boolean> {
  let efter: string | undefined;
  for (;;) {
    const sida = (await resend(u, "GET", `/broadcasts?limit=100${efter ? `&after=${efter}` : ""}`)) as {
      data: { id: string; name: string | null }[];
      has_more: boolean;
    };
    if (sida.data.some((b) => b.name === namn)) return true;
    if (!sida.has_more || sida.data.length === 0) return false;
    efter = sida.data[sida.data.length - 1].id;
  }
}

/** Sends the inlägg and says what was done, in a sentence for the editor. */
export async function skickaInlagg(u: Utskick): Promise<string> {
  const hamta = u.fetch ?? fetch;
  const sida = `${u.sajt}/nyheter/${u.slug}/`;
  const publicerad = await hamta(sida, { method: "GET" });
  if (!publicerad.ok) {
    throw new UtskicksFel(
      `Inlägget finns inte på ${sida} (svar ${publicerad.status}). Vänta tills sajten är publicerad och försök igen.`,
    );
  }
  const epost = await hamta(`${sida}epost.html`, { method: "GET" });
  if (!epost.ok) throw new UtskicksFel(`E-postversionen ${sida}epost.html svarade ${epost.status}.`);
  const html = await epost.text();
  const amne = amneFranBrev(html);

  if (u.prov) {
    if (u.provmottagare.length === 0) throw new UtskicksFel("Ingen provmottagare är inställd (PROVMOTTAGARE).");
    // A single e-mail has no Prenumeration to end, so the link goes to Nyheter instead.
    await resend(u, "POST", "/emails", {
      from: u.fran,
      to: u.provmottagare,
      reply_to: u.svaraTill,
      subject: `Prov: ${amne}`,
      html: html.replaceAll(AVSLUTA_PLATSHALLARE, `${u.sajt}/nyheter/`),
    });
    return `Ett prov av ”${amne}” är skickat till ${u.provmottagare.length} provmottagare.`;
  }

  const namn = utskicksnamn(u.slug);
  if (await finnsUtskick(u, namn)) {
    throw new UtskicksFel(`”${amne}” är redan skickat. Ett inlägg skickas bara en gång.`);
  }
  await resend(u, "POST", "/broadcasts", {
    segment_id: u.segment,
    name: namn,
    from: u.fran,
    reply_to: u.svaraTill,
    subject: amne,
    html,
    send: true,
  });
  return `”${amne}” är skickat till alla som får nyheterna med e-post.`;
}
