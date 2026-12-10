# Streetlight

Streetlight är en ideell förening i Sverige och Etiopien som stöttar 20 fadderbarns skolgång och deras familjer i Addis Abeba. Webbplatsen ska få nya faddrar och berätta om arbetet.

## Föreningen

**Streetlight Sverige**:
Den svenska ideella föreningen som samlar in pengar och stöttar arbetet i Etiopien ekonomiskt. Föreningens eget namn är bara ”Streetlight”, och så skrivs det i juridiska texter, till exempel på Villkor och kontakt. ”Streetlight Sverige” används när den ska skiljas från Streetlight Etiopien.
_Undvik_: Streetlight AB, organisationen

**Streetlight Etiopien**:
Den etiopiska ideella föreningen som bär arbetet med barnen och familjerna på plats i Addis Abeba. Fristående från Streetlight Sverige, med egen styrelse.
_Undvik_: partnern, systerorganisationen

**Föreningen**:
Det vardagliga ordet för Streetlight Sverige i texter riktade till svenska läsare.

## Fadderskap

**Fadderbarn**:
Ett av de 20 barn vars skolgång Streetlight betalar. Väljs ut tillsammans med de lokala myndigheterna i Addis Abeba.
_Undvik_: sponsorbarn, mottagare, elev

**Fadder**:
En person som ger regelbundet och därmed stöttar alla 20 fadderbarnen tillsammans. Det är den vanliga formen av fadderskap.
_Undvik_: sponsor, donator. Den som ger en gång är en **Givare**, inte en fadder.

**Givare**:
En person som ger en gång, till exempel ett julpaket eller en gåva med Swish, och som inte är fadder.
_Undvik_: donator, sponsor

**Fadder för ett barn**:
En variant av fadderskap där faddern följer ett av fadderbarnen. En fadder för ett barn är fortfarande en fadder.
_Undvik_: personlig fadder, barnfadder

**Föreningsuppgifter**:
De offentliga uppgifter som visar vem föreningen är och hur man ger: organisationsnummer, bankgiro, Swish-nummer, e-post, årsredovisning och sidorna på Facebook och Instagram. Hur varje uppgift heter och visas på sajten bestäms på ett ställe, i `src/lib/foreningsuppgifter.ts`.
_Undvik_: kontaktinfo, betalinfo

## Ge ett julpaket

**Ge ett julpaket**:
Namnet på insamlingen i jul, på sidan, i menyn och på startsidan. Kortformen är ”julpaket”, där hela namnet inte får plats.
_Undvik_: julkampanj, julinsamling

**Julpaket**:
En gåva i insamlingen Ge ett julpaket till barnen i Addis Abeba, där personen själv väljer belopp. Ges via Repejo.
_Undvik_: julklapp, donation, julgåva

**Julkort**:
Kortet som följer med ett julpaket: personen skriver en hälsning, och föreningen skickar kortet i personens namn på julaftonsmorgonen till någon hen tycker om.
_Undvik_: gåvobevis, e-kort

**Repejo**:
Föreningens insamlingstjänst, som sköter betalningen, checkouten i Ge ett julpaket och insamlingsmätaren. Den externa tjänst som sidan Ge ett julpaket och sidan Bli fadder anropar. Repejos skript hämtar i sin tur andra tjänster (ADR 0003).

## Nyheter

**Nyheter**:
Föreningens samlade inlägg om arbetet.
_Undvik_: blogg, artiklar, nyhetsbrev

**Inlägg**:
En enskild nyhet med ett ämne, ett datum och en text.
_Undvik_: blogginlägg, artikel, post

**Ämne**:
Det slag av nyhet som ett inlägg är. Det finns exakt fyra: Rapport från Addis Abeba, Nyhet från föreningen, Berättelse från en familj och Tack till faddrarna.
_Undvik_: kategori, tagg

**Nyheter med e-post**:
Att få föreningens nyheter skickade till sin e-post. Besökaren anmäler sig i formuläret ”Få nyheterna med e-post” på Nyheter. Ett inlägg skickas när en redaktör trycker på **Skicka som e-post** i Pages CMS (ADR 0007).
_Undvik_: nyhetsbrev, utskick

**Prenumeration**:
Att anmäla sig till Nyheter med e-post: en person lämnar sin e-post och sitt medgivande i formuläret och bekräftar med länken i mejlet som kommer. Föreningens formulär hos Wix används tills det egna är påslaget.
_Undvik_: registrering, signup

**Exempelinlägg**:
Ett påhittat inlägg som visar hur ett inlägg ser ut och som är tydligt märkt "Exempel". Det tas bort när föreningens egna inlägg finns.
_Undvik_: testinlägg, dummy

**Kakval**:
Besökarens val att tillåta eller avvisa mätning (Acceptera eller Avvisa). Besökaren gör valet i Kakrutan första gången hen kommer och kan ändra det med länken Kakval i sidfoten. Utan Acceptera mäts ingenting. Inte samma sak som Samtycke.
_Undvik_: kaksamtycke, cookie-samtycke

**Kakrutan**:
Rutan längst ned på sidan där besökaren gör sitt Kakval.
_Undvik_: cookiebanner, cookie-popup

**Samtycke**:
Familjens tillåtelse att ett foto eller en berättelse om dem publiceras. Utan samtycke publiceras ingenting som visar ett fadderbarn eller en familj.
_Undvik_: godkännande, tillstånd
