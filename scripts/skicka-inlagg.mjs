// Sends an inlägg as e-mail with Resend (ADR 0007). Run by .github/workflows/skicka-inlagg.yml when an editor presses
// "Skicka som e-post" on an inlägg in Pages CMS. The work is done in src/lib/utskick.ts; this reads the run's input.
//
// Environment: PAYLOAD (Pages CMS's JSON, untrusted), RESEND_API_KEY, RESEND_SEGMENT_ID, PROVMOTTAGARE (comma-separated
// test addresses), SAJT (optional, defaults to https://www.streetlight.nu).
// Locally, for a test: PAYLOAD='{"context":{"path":"src/content/nyheter/<fil>.md"},"inputs":{"mottagare":"prov"}}'
import { readFileSync } from "node:fs";

import { AVSANDARE } from "../src/lib/nyheter-med-epost.ts";
import { skickaInlagg, slugFranSokvag, UtskicksFel } from "../src/lib/utskick.ts";

function stopp(meddelande) {
  console.error(`::error::${meddelande}`);
  process.exit(1);
}

let payload;
try {
  payload = JSON.parse(process.env.PAYLOAD ?? "");
} catch {
  stopp("PAYLOAD är inte JSON från Pages CMS.");
}

const sokvag = String(payload?.context?.path ?? "");
const slug = slugFranSokvag(sokvag);
if (!slug) stopp(`${sokvag || "(ingen sökväg)"} är inte ett inlägg i Nyheter.`);

const mottagare = payload?.inputs?.mottagare;
if (mottagare !== "prov" && mottagare !== "alla") stopp("Välj vilka som ska få mejlet: prov eller alla.");

const fil = readFileSync(sokvag, "utf8");
const framsida = fil.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? "";
if (mottagare === "alla" && /^example:\s*true\s*$/m.test(framsida)) stopp("Ett exempelinlägg skickas inte till alla.");

const { RESEND_API_KEY, RESEND_SEGMENT_ID } = process.env;
if (!RESEND_API_KEY || !RESEND_SEGMENT_ID) stopp("RESEND_API_KEY eller RESEND_SEGMENT_ID saknas bland repots secrets.");

const foreningsuppgifter = JSON.parse(readFileSync("src/data/foreningsuppgifter.json", "utf8"));

try {
  const resultat = await skickaInlagg({
    slug,
    prov: mottagare === "prov",
    provmottagare: (process.env.PROVMOTTAGARE ?? "").split(",").map((a) => a.trim()).filter(Boolean),
    sajt: (process.env.SAJT || "https://www.streetlight.nu").replace(/\/$/, ""),
    nyckel: RESEND_API_KEY,
    segment: RESEND_SEGMENT_ID,
    fran: AVSANDARE,
    svaraTill: foreningsuppgifter.epost?.trim() || undefined,
  });
  console.log(`::notice::${resultat}`);
} catch (fel) {
  stopp(fel instanceof UtskicksFel ? fel.message : `Något gick fel: ${fel}`);
}
