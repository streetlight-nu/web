import { describe, expect, test } from "vitest";

import { bekraftelsebrev, gorAbsolut, inlaggsbrev, skydda } from "@/lib/epostmall";

describe("mejlens mall", () => {
  test("text från inlägget och besökaren skyddas", () => {
    expect(skydda(`<script>"a" & 'b'</script>`)).toBe("&lt;script&gt;&quot;a&quot; &amp; &#39;b&#39;&lt;/script&gt;");
  });

  test("relativa länkar och bilder blir absoluta, och en bild utan adress tas bort", () => {
    const bas = "https://www.streetlight.nu/nyheter/skolstart/";
    expect(gorAbsolut(`<a href="/bli-fadder">x</a><a href="#a">y</a><a href="mailto:a@b.se">z</a>`, bas)).toBe(
      `<a href="https://www.streetlight.nu/bli-fadder">x</a><a href="#a">y</a><a href="mailto:a@b.se">z</a>`,
    );
    expect(gorAbsolut(`<p><img __ASTRO_IMAGE_="{}"></p><img src="bild.jpg" alt="">`, bas)).toBe(
      `<p></p><img src="https://www.streetlight.nu/nyheter/skolstart/bild.jpg" alt="">`,
    );
  });

  test("bekräftelsemejlet har länken i både HTML och text", () => {
    const { amne, html, text } = bekraftelsebrev({ lank: "https://www.streetlight.nu/api/prenumeration/bekrafta?t=a.b", dagar: 7 });
    expect(amne).toBe("Bekräfta att du vill få Streetlights nyheter");
    expect(html).toContain('href="https://www.streetlight.nu/api/prenumeration/bekrafta?t=a.b"');
    expect(text).toContain("https://www.streetlight.nu/api/prenumeration/bekrafta?t=a.b");
    expect(html).toContain("7 dagar");
  });

  test("ett inlägg som mejl har rubrik, ingress, länk till inlägget och en länk för att sluta", () => {
    const html = inlaggsbrev({
      titel: "Skolstart <i Addis>",
      amne: "Rapport från Addis Abeba",
      datum: "14 sep 2026",
      ingress: "Ingressen.",
      innehall: "<p>Brödtext.</p>",
      lank: "https://www.streetlight.nu/nyheter/skolstart/",
      avsluta: "{{{RESEND_UNSUBSCRIBE_URL}}}",
    });
    expect(html).toContain("<title>Skolstart &lt;i Addis&gt;</title>");
    expect(html).toContain("Rapport från Addis Abeba · 14 sep 2026");
    expect(html).toContain("<p>Brödtext.</p>");
    expect(html).toContain('href="https://www.streetlight.nu/nyheter/skolstart/"');
    expect(html).toContain('href="{{{RESEND_UNSUBSCRIBE_URL}}}"');
  });
});
