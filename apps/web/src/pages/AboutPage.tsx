export function AboutPage() {
  return (
    <article className="stack" style={{ gap: '1.5rem' }}>
      <h1 style={{ fontSize: 'var(--step-2)' }}>Om StrømNu</h1>
      <p>
        StrømNu viser, hvornår strømmen er billig, så du kan flytte opvask, vask og opladning
        dertil. Appen er gratis, uden reklamer og open source.
      </p>

      <section className="stack">
        <h2>Hvad prisen består af</h2>
        <p>
          Elprisen fra elbørsen, dit netselskabs tarif (dyrest kl. 17–21), Energinets tariffer,
          elafgift og 25 % moms. Dit elselskabs tillæg og faste abonnementer er ikke med. Priserne
          er vejledende og kan afvige fra din elregning.
        </p>
      </section>

      <section className="stack">
        <h2>Datakilder</h2>
        <p>
          Elpriser og tariffer: Energinet,{' '}
          <a href="https://www.energidataservice.dk" target="_blank" rel="noreferrer">
            Energi Data Service
          </a>
          .
        </p>
        <p>
          Netselskab ud fra postnummer: data fra{' '}
          <a href="https://stromligning.dk" target="_blank" rel="noreferrer">
            Strømligning
          </a>
          .
        </p>
      </section>

      <section className="stack">
        <h2>Dine data</h2>
        <p>
          Uden login gemmes alt kun på din enhed: postnummer og netselskab. Vi bruger ingen cookies
          til sporing og ingen analyseværktøjer.
        </p>
        <p>
          Med login gemmer vi et anonymt bruger-id, dine indstillinger, dine påmindelser og den
          adresse din browser bruger til notifikationer. Vi gemmer ikke navn eller adresse. Logger
          du ind med e-mail, gemmer vi din e-mail og en hash af adgangskoden – aldrig selve koden.
          Logger du ind med Google, gemmer vi kun Googles interne id for dig. Du kan slette din
          konto og alle data under Indstillinger.
        </p>
      </section>
    </article>
  );
}
