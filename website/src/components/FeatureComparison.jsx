import React from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import styles from './FeatureComparison.module.css';

// A missing mention in a product description is not evidence that a feature is absent.
const features = [
  ['End-to-end encrypted group entries', 'Ende-zu-Ende-verschlüsselte Einträge', 'y???'],
  ['Host your own sync server', 'Eigenen Sync-Server betreiben', 'y???'],
  ['Restore the server from a member’s device', 'Server aus dem Gruppenverlauf wiederherstellen', 'y???'],
  ['Signed history of corrections', 'Signierter Änderungsverlauf', 'y???'],
  ['Start without registering', 'Ohne Anmeldung starten', 'ynyy'],
  ['Record expenses offline', 'Ausgaben offline erfassen', 'yyyy'],
  ['Export a PDF statement', 'Abrechnung als PDF exportieren', 'y?y?'],
  ['Separate balances by currency', 'Getrennte Salden je Währung', 'yy?n'],
  ['Automatic currency conversion', 'Automatische Währungsumrechnung', 'yyyy'],
  ['Scan receipts', 'Belege scannen', 'ny??'],
  ['Send payment requests', 'Zahlungen anfordern', 'n??y'],
];

export default function FeatureComparison() {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const de = currentLocale === 'de';
  const labels = de
    ? {y: 'Ja', n: 'Nein', '?': 'Nicht belegt'}
    : {y: 'Yes', n: 'No', '?': 'Unconfirmed'};
  const marks = {y: '✓', n: '×', '?': '–'};
  const sources = [
    'https://github.com/Tobael/fair-money',
    'https://www.splitwise.com/pro',
    'https://splid.app/german/',
    'https://tricount.com/',
  ];
  const unknown = de ? 'In den Herstellerangaben nicht belegt.' : 'Unconfirmed in product documentation.';
  const tips = {
    'Separate balances by currency': de ? 'Euro und Franken bleiben getrennt.' : 'Euros and francs stay separate.',
    'Automatic currency conversion': de ? 'Fair Money zeigt den Gegenwert zum EZB-Tageskurs. Die Buchung bleibt in der Originalwährung.' : 'Fair Money shows the equivalent at the daily ECB rate. Entries keep their original currency.',
    'Restore the server from a member’s device': de ? 'Ein vollständiger Verlauf genügt, um ein leeres Relay erneut zu befüllen.' : 'One complete history can repopulate an empty relay.',
  };

  return (
    <div className={styles.matrix}>
      <table aria-label={de ? 'Funktionsvergleich' : 'Feature comparison'}>
        <thead>
          <tr>
            <th scope="col">{de ? 'Funktion' : 'Feature'}</th>
            {['Fair Money', 'Splitwise Pro', 'Splid', 'Tricount'].map((name, index) => (
              <th key={name} scope="col"><a href={sources[index]}>{name}</a></th>
            ))}
          </tr>
        </thead>
        <tbody>
          {features.map(([english, german, values]) => (
            <tr key={english}>
              <th scope="row">{de ? german : english}</th>
              {values.split('').map((code, index) => (
                <td key={index}>
                  <span className={styles.mark} data-value={code} aria-label={labels[code]} role="img">
                    {marks[code]}
                  </span>
                  {code === '?' || tips[english] ? (
                    <sup className={styles.help}>
                      <button type="button" aria-label={code === '?' ? unknown : tips[english]}
                        onClick={event => event.currentTarget.focus()}
                        onKeyDown={event => { if (event.key === 'Escape') event.currentTarget.blur(); }}>?</button>
                      <span role="tooltip">{code === '?' ? unknown : tips[english]}</span>
                    </sup>
                  ) : null}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
