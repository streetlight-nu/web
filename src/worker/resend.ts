/**
 * The few calls the Worker makes to Resend (ADR 0007). Kept in one place so the e-mail service can be replaced.
 * API reference: https://resend.com/docs/api-reference
 */

const API = "https://api.resend.com";

export interface ResendKonto {
  /** The API key (Worker secret RESEND_API_KEY). */
  nyckel: string;
  /** The segment every confirmed Prenumeration goes into (Worker secret RESEND_SEGMENT_ID). */
  segment: string;
  /** fetch, so the tests can stand in for Resend. */
  fetch?: typeof fetch;
}

/** A call to Resend that did not answer 2xx. The message names the call and the status, never the address. */
export class ResendFel extends Error {}

async function anropa(konto: ResendKonto, metod: string, sokvag: string, kropp?: unknown): Promise<Response> {
  const svar = await (konto.fetch ?? fetch)(`${API}${sokvag}`, {
    method: metod,
    headers: { authorization: `Bearer ${konto.nyckel}`, "content-type": "application/json" },
    body: kropp === undefined ? undefined : JSON.stringify(kropp),
  });
  return svar;
}

/** Sends one e-mail (the confirmation). */
export async function skickaEpost(
  konto: ResendKonto,
  brev: { fran: string; till: string; amne: string; html: string; text: string },
): Promise<void> {
  const svar = await anropa(konto, "POST", "/emails", {
    from: brev.fran,
    to: [brev.till],
    subject: brev.amne,
    html: brev.html,
    text: brev.text,
  });
  if (!svar.ok) throw new ResendFel(`Resend /emails svarade ${svar.status}`);
}

/**
 * Makes the address a subscribed contact in the segment. A new address is created there. An address Resend already
 * has (perhaps one that ended its Prenumeration earlier and now asks again) is subscribed again and added to the
 * segment. GISSNING: what Resend answers when the contact is already in the segment is not documented, so 409 and 422
 * count as "already there".
 */
export async function prenumerera(konto: ResendKonto, epost: string): Promise<void> {
  const ny = await anropa(konto, "POST", "/contacts", {
    email: epost,
    unsubscribed: false,
    segments: [{ id: konto.segment }],
  });
  if (ny.ok) return;

  const adress = encodeURIComponent(epost);
  const uppdaterad = await anropa(konto, "PATCH", `/contacts/${adress}`, { unsubscribed: false });
  if (!uppdaterad.ok) throw new ResendFel(`Resend /contacts svarade ${ny.status} och sedan ${uppdaterad.status}`);
  const iSegment = await anropa(konto, "POST", `/contacts/${adress}/segments/${encodeURIComponent(konto.segment)}`);
  if (!iSegment.ok && iSegment.status !== 409 && iSegment.status !== 422) throw new ResendFel(`Resend /contacts/…/segments svarade ${iSegment.status}`);
}
