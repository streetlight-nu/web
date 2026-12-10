/**
 * Nyheter med e-post, the association's own way (ADR 0007): the form on Nyheter and the Worker that confirms a
 * Prenumeration. Sending an inlägg is in utskick.ts. Everything here is plain values and pure
 * functions, so the Worker, the pages, the send script and the tests all read the same names.
 *
 * The e-mail service is Resend. Its key and ids are secrets (Worker secrets and repo secrets), never in the repo.
 */

/** The site's address in production. Only there does the Worker call Resend (see `arSkarpVard`). */
export const SAJTENS_ADRESS = "https://www.streetlight.nu";

/** Where the form posts. Handled by the Worker (src/worker/prenumeration.ts). */
export const ANMALAN_SOKVAG = "/api/prenumeration";

/** The link in the confirmation e-mail. Handled by the Worker. */
export const BEKRAFTA_SOKVAG = "/api/prenumeration/bekrafta";

/** The page after the form: "Bekräfta i din e-post". */
export const ANMALD_SIDA = "/nyheter-med-epost/bekrafta/";

/** The page after the link in the confirmation e-mail: the Prenumeration is done. */
export const BEKRAFTAD_SIDA = "/nyheter-med-epost/klart/";

/**
 * The page when something did not work: the address was not an e-mail address, the link in the confirmation e-mail
 * was broken or too old, or Resend could not be reached. Nothing was saved, so the visitor fills in the form again.
 */
export const FEL_SIDA = "/nyheter-med-epost/gick-inte/";

/** The form's fields. `webbplats` is a field people never see; a robot that fills it in gets no e-mail. */
export const FALT = { epost: "epost", medgivande: "medgivande", falla: "webbplats" } as const;

/** How long the link in the confirmation e-mail works. */
export const LANKENS_GILTIGHET_DAGAR = 7;

/**
 * The sender of every e-mail. GISSNING: the address is not decided by the association yet. Resend must have the
 * domain streetlight.nu verified (SPF and DKIM) before anything can be sent from it.
 */
export const AVSANDARE = "Streetlight <nyheter@streetlight.nu>";

/** The words beside the Medgivande checkbox. GISSNING: the association has not approved the wording. */
export const MEDGIVANDE_TEXT =
  "Ja, jag vill få föreningens nyheter med e-post. Jag kan avsluta när jag vill med länken i varje mejl.";

/** A plausible e-mail address: something, @, something with a dot. Resend checks the rest. */
export function arEpost(varde: string): boolean {
  return varde.length <= 320 && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(varde);
}
