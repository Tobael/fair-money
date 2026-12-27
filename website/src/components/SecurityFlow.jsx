import React, {useEffect, useState} from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import sample from './cabin.json';
import {ciphertext, encryptionTrace} from './encryptionTrace';
import styles from './SecurityFlow.module.css';

const hexBytes = ciphertext.match(/.{2}/g).join(' ');

const icons = {
  key: 'M14 13a5 5 0 1 0-3-3L3 18v3h4v-3h3v-2z M17 7h.01',
  link: 'M10 6l2-2a5.66 5.66 0 0 1 8 8l-3 3a5.7 5.7 0 0 1-8 0 M14 18l-2 2a5.66 5.66 0 0 1-8-8l3-3a5.7 5.7 0 0 1 8 0',
  receipt: 'M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21z M9 8h6 M9 12h6',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  reject: 'M12 2l9 4v5q0 7-9 11-9-4-9-11V6z M9 9l6 6 M15 9l-6 6',
  check: 'M12 2l9 4v5q0 7-9 11-9-4-9-11V6z M8 12l3 3 5-6',
  server: 'M2 4h20v7H2z M2 14h20v7H2z M6 7.5h.1 M6 17.5h.1',
  play: 'M6 4l13 8-13 8z',
  pause: 'M8 5v14 M16 5v14',
  replay: 'M4 10a8.3 8.3 0 1 1 1 7 M4 4v6h6',
  previous: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
};

function Icon({name}) {
  return <svg viewBox="0 0 24 24" fill={name === 'play' ? 'currentColor' : 'none'} aria-hidden="true"
    width="22" height="22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={icons[name]}/>
  </svg>;
}

function Screen({data: [icon, label, value]}) {
  return (
    <div className={styles.screen} data-icon={icon}>
      <Icon name={icon}/>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function Phone({name, screen, before}) {
  return (
    <div className={styles.phone}>
      <b>{name}</b>
      <div key={screen[1]} className={before ? styles.transform : undefined}>
        {before && <Screen data={before}/>}
        <Screen data={screen}/>
      </div>
    </div>
  );
}

function overview(de) {
  return de ? {
    group: ['Mia plant ein Wochenende am See', 'Mia gründet eine Gruppe für sich, Sam und Jo. Ihr Handy erzeugt ein Gruppengeheimnis und einen eigenen Zugang zum Server, dem Relay.'],
    invite: ['Ein privater Link für Sam', 'Mia sendet Sam eine verschlüsselte Einladung. Der Teil nach dem # enthält den Schlüssel. Wer den ganzen Link hat, kann das Gruppengeheimnis lesen.'],
    join: ['Sam tritt bei', 'Sams Handy öffnet die Einladung und prüft den Platz im signierten Verlauf. Sam signiert die Übernahme des Platzes. Die App verschlüsselt den Eintrag vor dem Versand.'],
    offline: ['Zwei Rechnungen, kein Netz', 'Mia zahlt 120 € für die Hütte, Sam 60 € fürs Essen. Beide Handys signieren und speichern die Einträge offline. Jo zählt bei der Aufteilung schon mit.'],
    encrypt: ['Aus der Rechnung wird Geheimtext', 'Wieder online verschlüsselt Mias Handy eine Kopie des signierten Eintrags mit AES-256-GCM. Die lesbare Rechnung bleibt auf dem Handy.'],
    publish: ['Was sieht das Relay?', 'Das Relay sieht verschlüsselte Daten und eine ID. Es erkennt wiederholte Übertragungen, erfährt aber weder „Hütte“ noch 120 €. Sams Handy sendet das Essen auf dieselbe Weise.'],
    verify: ['Sam prüft die Rechnung', 'Sams Handy entschlüsselt die Kopie und prüft den Eintrag, die Signatur und Mias Berechtigung. Erst danach zählen die 120 € für die Abrechnung.'],
    split: ['Jo schuldet Mia 60 €', 'Die 180 € teilen sich durch drei. Sam hat genau den eigenen Anteil bezahlt. Jo sieht nach dem Beitritt dieselbe Abrechnung. Für das Relay bleiben die Beträge verschlüsselt.'],
  } : {
    group: ['Mia plans a weekend at the lake', 'Mia creates a group for herself, Sam and Jo. Her phone generates a group secret and a separate access token for the sync server, called a relay.'],
    invite: ['A private link for Sam', 'Mia sends Sam an encrypted invitation. The part after # holds the key. Anyone with the whole link can read the group secret.'],
    join: ['Sam joins the group', 'Sam’s phone opens the invitation and checks the slot against the signed history. Sam signs the claim. The app encrypts it before sending it.'],
    offline: ['Two bills, no signal', 'Mia pays €120 for the cabin and Sam pays €60 for dinner. Both phones sign and save their entries offline. Both include Jo in the split.'],
    encrypt: ['The bill becomes ciphertext', 'Back online, Mia’s phone encrypts a copy of the signed entry using AES-256-GCM. The readable bill stays on the phone.'],
    publish: ['What does the relay see?', 'The relay sees encrypted data and a record ID. It can recognize repeat uploads but can’t read “Cabin” or €120. Sam’s phone sends the dinner entry the same way.'],
    verify: ['Sam checks the bill', 'Sam’s phone decrypts the copy and checks the entry, signature and Mia’s permission to add the bill. Only then does €120 count.'],
    split: ['Jo owes Mia €60', 'The €180 total comes to €60 each. Sam has paid exactly that. Jo sees the same balance after joining and syncing. The amounts stay encrypted on the relay.'],
  };
}

function Lake({scene, action, de}) {
  const encrypted = ['lock', 'AES-GCM', ciphertext.slice(0, 8) + '…'];
  const cabin = ['receipt', de ? 'Hütte' : 'Cabin', de ? '120 €' : '€120'];
  const dinner = ['receipt', de ? 'Essen' : 'Dinner', de ? '60 €' : '€60'];
  const joined = ['check', de ? 'Gruppe' : 'Group', de ? 'Am See' : 'Lake trip'];
  const total = ['check', de ? 'Pro Kopf' : 'Each', de ? '60 €' : '€60'];
  const identity = ['key', de ? 'Identität' : 'Identity', de ? 'Privat' : 'Private'];
  const groupKey = ['key', 'HKDF', '256 bit'];
  const verifying = action === 'validate';
  const sendingLink = !action || action === 'link';
  const encrypting = !action || action === 'cipher';
  const scenes = {
    group: [['key', joined[1], joined[2]], identity],
    invite: [['link', de ? 'Einladung' : 'Invitation', 'AES-GCM'], sendingLink ? ['link', 'Link', '#key=…'] : identity, sendingLink && 'invite'],
    join: [joined, joined, 'claim'],
    offline: [cabin, dinner],
    encrypt: [encrypted, dinner],
    publish: [encrypted, dinner, 'upload'],
    verify: [cabin, ['check', cabin[1], cabin[2]], !verifying && 'download'],
    split: [total, total],
  };
  const previews = {
    device: [identity, identity],
    issue: [['receipt', de ? 'Platz' : 'Slot', 'Sam'], identity],
    sign: [['check', 'ML-DSA-65', cabin[2]], dinner],
    extract: [['key', 'HKDF', 'PRK'], ['key', 'HKDF', 'PRK']],
    expand: [groupKey, groupKey],
    nonce: [['key', 'Nonce', '96 bit'], dinner],
    context: [['receipt', 'AAD', '127 B'], dinner],
    tag: [['lock', 'Tag', '128 bit'], dinner],
    envelope: [['lock', 'AES-GCM', '7755 B'], dinner],
    reject: [cabin, ['reject', de ? 'Abgelehnt' : 'Rejected', '0x3a'], 'download'],
    open: [cabin, ['receipt', 'JSON', '7726 B'], 'download'],
  };
  const [mia, sam, transfer] = previews[action] ?? scenes[scene];
  const delivered = ['publish', 'verify', 'split'].includes(scene);
  return (
    <div className={styles.lake} aria-hidden="true">
      <Phone name="Mia" screen={mia} before={scene === 'encrypt' && encrypting ? cabin : null}/>
      <div className={styles.relay}>
        <Icon name="server"/>
        <b>Relay</b>
        <code>{delivered ? encrypted[2] : scene === 'group' ? '–' : '••••••••'}</code>
      </div>
      <Phone name="Sam" screen={sam} before={transfer === 'download' ? encrypted : null}/>
      {transfer && <div key={action || transfer} className={styles[transfer]}>
        <span className={styles.packet}><Icon name={transfer === 'invite' ? 'link' : 'lock'}/></span>
      </div>}
    </div>
  );
}

function CipherStage({scene, action, de}) {
  const visible = action ? ['pack', 'claim', 'cipher', 'open', 'reject'].includes(action)
    : ['invite', 'join', 'encrypt', 'verify'].includes(scene);
  if (!visible) return null;
  const invite = scene === 'invite' || (scene === 'join' && !action);
  const opening = scene === 'verify' || scene === 'join';
  const rejected = action === 'reject';
  const plain = action === 'claim' ? 'ClaimCapabilityIssued' : invite ? `CBOR · ${sample.inviteBytes} B` : de ? 'Hütte · 120 €' : 'Cabin · €120';
  const encrypted = action === 'claim' ? (de ? 'Gruppenverlauf' : 'Group history') : invite ? (de ? 'Geheimtext · ' : 'Ciphertext · ') + sample.inviteBytes + ' B'
    : (rejected ? (parseInt(ciphertext.slice(0, 2), 16) ^ 1).toString(16).padStart(2, '0') + ciphertext.slice(2, 16) : ciphertext.slice(0, 16)) + '…';
  const label = invite ? (de ? 'Einladungsschlüssel' : 'Invitation key') : (de ? 'Gruppenschlüssel' : 'Group key');
  const source = opening ? encrypted : plain;
  const target = opening ? plain : encrypted;
  const check = rejected ? (de ? 'Tag ungültig' : 'Invalid tag') : opening ? (de ? 'Tag geprüft' : 'Tag verified') : 'Tag · 16 B';
  return (
    <div className={styles.cipherStage} data-opening={opening} data-rejected={rejected}>
      <div key={action || scene} className={styles.keyInput}>
        <Icon name="key"/>{label} · 256 bit
      </div>
      <div key={source} className={styles.conversion}>
        <span className={styles.source}>{source}</span>
        <span className={styles.algorithm}><Icon name={rejected ? 'reject' : 'lock'}/>AES-256-GCM</span>
        <span className={styles.target}>{rejected ? (de ? 'Verworfen' : 'Discarded') : target}</span>
      </div>
      <div key={check} className={styles.tagCheck}><Icon name={rejected ? 'reject' : 'check'}/>{check}</div>
    </div>
  );
}

function Trace({location, fields, de}) {
  return (
    <div className={styles.trace}>
      <div className={styles.actor}>
        <Icon name={location === 'Relay' ? 'server' : 'lock'}/>
        {location}
        <small>{de ? 'Beispieldaten · Schlüssel verborgen' : 'Sample data · keys hidden'}</small>
      </div>
      <dl>
        {fields.map(([name, value], i) => (
          <div key={name} style={{animationDelay: i * .85 + 's'}}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export default function SecurityFlow() {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const de = currentLocale === 'de';
  const [detailed, setDetailed] = useState(false);
  // Keep the exact technical step when showing or hiding its explanation.
  const [cursor, setCursor] = useState(0);
  const [mode, setMode] = useState('manual');
  const playing = mode === 'playing';
  const trace = encryptionTrace(de);
  const {scene, action, title, caption, location, fields} = trace[cursor];
  const story = overview(de);
  const scenes = Object.keys(story).map(name => ({
    name, start: trace.findIndex(frame => frame.scene === name),
  }));
  const sceneIndex = scenes.findIndex(item => item.name === scene);
  const step = detailed ? cursor : sceneIndex;
  const last = (detailed ? trace : scenes).length - 1;
  const playIcon = playing ? 'pause' : step === last ? 'replay' : 'play';
  const labels = de
    ? {play: 'Abspielen', pause: 'Pause', replay: 'Wiederholen', previous: 'Zurück', next: 'Weiter'}
    : {play: 'Play', pause: 'Pause', replay: 'Replay', previous: 'Previous', next: 'Next'};

  const next = detailed ? cursor + 1 : scenes[sceneIndex + 1]?.start;
  const previous = detailed ? cursor - 1 : scenes[sceneIndex - 1]?.start;
  useEffect(() => {
    if (!playing || step === last) return;
    const timer = setTimeout(() => {
      setCursor(next);
      if (step + 1 === last) setMode('manual');
    }, detailed ? 11000 : 8500);
    return () => clearTimeout(timer);
  }, [playing, step, last, next, detailed]);

  function select(index) {
    setMode('manual');
    setCursor(index);
  }

  return (
    <section className={styles.player} data-mode={mode}
      aria-label={de ? 'Animation zur Verschlüsselung' : 'Encryption animation'}>
      <Lake scene={scene} action={detailed ? action : null} de={de}/>
      <CipherStage scene={scene} action={detailed ? action : null} de={de}/>
      <div className={styles.bill}>
        <span>{de ? 'Hütte' : 'Cabin'} <b>{de ? '120 €' : '€120'}</b></span>
        <span>{de ? 'Essen' : 'Dinner'} <b>{de ? '60 €' : '€60'}</b></span>
        <span>{de ? 'Gesamt' : 'Total'} <b>{de ? '180 €' : '€180'}</b></span>
      </div>
      <div className={styles.controls}>
        <button type="button" className={styles.play} onClick={() => {
          if (step === last) setCursor(0);
          setMode(playing ? 'paused' : 'playing');
        }}>
          <Icon name={playIcon}/>{labels[playIcon]}
        </button>
        <button type="button" aria-label={labels.previous} disabled={step === 0} onClick={() => select(previous)}>
          <Icon name="previous"/>
        </button>
        <span>{step + 1} / {last + 1}</span>
        <button type="button" aria-label={labels.next} disabled={step === last} onClick={() => select(next)}>
          <Icon name="next"/>
        </button>
      </div>
      <div className={styles.track}>
        {scenes.map(({name, start}, index) => (
          <button type="button" key={name} aria-current={index === sceneIndex ? 'step' : undefined}
            aria-label={story[name][0]} title={story[name][0]} onClick={() => select(start)}/>
        ))}
      </div>
      <label className={styles.toggle}>
        <input type="checkbox" checked={detailed} onChange={event => {
          setDetailed(event.target.checked);
          if (!playing) setMode('manual');
        }}/>
        {de ? 'Verschlüsselungsdetails anzeigen' : 'Show encryption details'}
      </label>
      {detailed && (
        <label className={styles.chapters}>
          <span aria-hidden="true">{cursor + 1}. {title}</span>
          <Icon name="next"/>
          <select value={cursor} onChange={event => select(Number(event.target.value))}
            aria-label={de ? 'Schritt auswählen' : 'Select step'}>
            {trace.map((frame, index) => (
              <option key={frame.action} value={index}>{index + 1}. {frame.title}</option>
            ))}
          </select>
        </label>
      )}
      {detailed && <Trace key={action} location={location} fields={fields} de={de}/>}
      <div className={styles.caption} aria-live="polite" aria-atomic="true">
        {!detailed && <strong>{story[scene][0]}</strong>}
        <p>{detailed ? caption : story[scene][1]}</p>
      </div>
      {detailed && <details className={styles.bytes} onToggle={event => {
        if (event.currentTarget.open && playing) setMode('paused');
      }}>
        <summary>{de ? 'Alle 7.726 Geheimtextbytes in Hex anzeigen' : 'Show all 7,726 ciphertext bytes in hex'}</summary>
        <pre tabIndex={0}>{hexBytes}</pre>
      </details>}
    </section>
  );
}
