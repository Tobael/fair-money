import React from 'react';
import Link from '@docusaurus/Link';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import styles from './FeatureComparison.module.css';

// A missing mention in a product description is not evidence that a feature is absent.
const features = [
  ['End-to-end encryption', 'E2E-Verschlüsselung', 'y???'],
  ['Self-hosted sync', 'Eigener Sync-Server', 'y???'],
  ['Rebuild the server from local history', 'Relay aus Verlauf neu befüllen', 'y???'],
  ['Signed history', 'Signierter Verlauf', 'y???'],
  ['Start without signing up', 'Ohne Anmeldung', 'ynyy'],
  ['Record expenses offline', 'Offline erfassen', 'yyyy'],
  ['Export a PDF statement', 'PDF-Export', 'y?y?'],
  ['Separate balances by currency', 'Saldo je Währung', 'yy?n'],
  ['Automatic conversion', 'Automatische Umrechnung', 'yyyy'],
  ['Scan receipts', 'Belege scannen', 'yy??'],
  ['Send payment requests', 'Zahlungen anfordern', 'n??y'],
];

export default function FeatureComparison() {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const de = currentLocale === 'de';
  const labels = de ? {y: 'Ja', n: 'Nein'} : {y: 'Yes', n: 'No'};
  const marks = {y: '✓', n: '×'};
  const apps = ['Fair Money', 'Splitwise Pro', 'Splid', 'Tricount'];
  const tips = {
    'End-to-end encryption': de ? 'Eure Geräte verschlüsseln Ausgaben vor dem Versand. Das Relay kann sie nicht lesen.' : 'Your devices encrypt expenses before sending them. The relay cannot read them.',
    'Self-hosted sync': de ? 'Ihr könnt das Relay selbst betreiben.' : 'Run your own relay.',
    'Rebuild the server from local history': de ? 'Ein Gerät mit vollständigem Verlauf kann ein leeres Relay wieder befüllen.' : 'One device with the full history can repopulate an empty relay.',
    'Signed history': de ? 'Jede Änderung ist signiert. Frühere Einträge bleiben erhalten.' : 'Each change is signed. Earlier entries remain in the history.',
    'Separate balances by currency': de ? 'Ihr gleicht jede Währung einzeln aus.' : 'Settle each currency separately.',
    'Start without signing up': de ? 'Ein Anzeigename genügt. Die Schlüssel entstehen auf deinem Gerät.' : 'Choose a name. Your device creates the keys.',
    'Scan receipts': de ? 'Die App schlägt Händler, Datum, Betrag und Währung vor. Du prüfst die Angaben.' : 'Review the suggested merchant, date, total and currency.',
    'Export a PDF statement': de ? 'Die PDF zeigt Zahlungen und Anteile je Person.' : 'The PDF lists each person’s payments and shares.',
    'Automatic conversion': de ? 'Der Gegenwert folgt dem letzten EZB-Kurs. Die Buchung bleibt in der Originalwährung.' : 'The estimate uses the latest ECB rate. Entries retain their original currency.',
  };
  const unknown = de ? 'Die angegebenen Quellen bestätigen diese Funktion nicht.' : 'The listed sources do not confirm this feature.';

  return (
    <div className={styles.matrix}>
      <table aria-label={de ? 'Funktionsvergleich' : 'Feature comparison'}>
        <thead>
          <tr>
            <th scope="col">{de ? 'Funktion' : 'Feature'}</th>
            {apps.map(name => <th key={name} scope="col">{name}</th>)}
          </tr>
        </thead>
        <tbody>
          {features.map(([english, german, values]) => (
            <tr key={english}>
              <th scope="row">{de ? german : english}</th>
              {values.split('').map((code, index) => {
                const tip = code === '?' ? unknown : index === 0 ? tips[english] : null;
                return (
                  <td key={apps[index]}>
                    {code !== '?' && <span className={styles.mark} data-value={code} aria-label={labels[code]} role="img">
                      {marks[code]}
                    </span>}
                    {tip && (
                      <sup className={styles.help} data-unknown={code === '?'}>
                        <button type="button" aria-label={apps[index] + ' · ' + tip}
                          onClick={event => event.currentTarget.focus()}
                          onKeyDown={event => { if (event.key === 'Escape') event.currentTarget.blur(); }}>?</button>
                        <span role="tooltip">{tip}</span>
                      </sup>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <Link className={styles.sources} to="/guide/#comparison-sources">
        {de ? 'Quellen · 27. Dezember 2026' : 'Sources · December 27, 2026'}
      </Link>
    </div>
  );
}
