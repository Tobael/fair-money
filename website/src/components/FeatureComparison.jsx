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
  ['Automatic currency conversion', 'Währungen automatisch umrechnen', 'nyyy'],
  ['Scan receipts', 'Belege scannen', 'ny??'],
  ['Send payment requests', 'Zahlungen anfordern', 'n??y'],
];

export default function FeatureComparison() {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const de = currentLocale === 'de';
  const labels = de
    ? {y: 'Ja', n: 'Nein', '?': 'Nicht belegt'}
    : {y: 'Yes', n: 'No', '?': 'Unconfirmed'};
  const marks = {y: '✓', n: '×', '?': '?'};
  const mark = code => <span className={styles.mark} data-value={code}>{marks[code]}</span>;

  return (
    <div className={styles.matrix}>
      <table aria-label={de ? 'Funktionsvergleich' : 'Feature comparison'}>
        <thead>
          <tr>
            <th scope="col">{de ? 'Funktion' : 'Feature'}</th>
            <th scope="col">Fair Money</th>
            <th scope="col">Splitwise Pro</th>
            <th scope="col">Splid</th>
            <th scope="col">Tricount</th>
          </tr>
        </thead>
        <tbody>
          {features.map(([english, german, values]) => (
            <tr key={english}>
              <th scope="row">{de ? german : english}</th>
              {[...values].map((code, index) => (
                <td key={index} aria-label={labels[code]}>{mark(code)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className={styles.legend}>
        {Object.keys(labels).map(code => (
          <span key={code}>{mark(code)} {labels[code]}</span>
        ))}
        <small>{de ? 'Stand Dezember 2026' : 'December 2026'}</small>
      </div>
    </div>
  );
}
