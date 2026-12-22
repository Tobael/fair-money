import React, {useEffect, useState} from 'react';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import {ciphertext, encryptionTrace} from './encryptionTrace';
import styles from './SecurityFlow.module.css';

const hexBytes = ciphertext.match(/.{2}/g).join(' ');

const icons = {
  key: 'M14 13a5 5 0 1 0-3-3L3 18v3h4v-3h3v-2z M17 7h.01',
  link: 'M10 6l2-2a5.66 5.66 0 0 1 8 8l-3 3a5.7 5.7 0 0 1-8 0 M14 18l-2 2a5.66 5.66 0 0 1-8-8l3-3a5.7 5.7 0 0 1 8 0',
  receipt: 'M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21z M9 8h6 M9 12h6',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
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
    <div className={styles.screen}>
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

function Lake({step, de}) {
  const encrypted = ['lock', 'AES-GCM', ciphertext.slice(0, 8) + '…'];
  const cabin = ['receipt', de ? 'Hütte' : 'Cabin', de ? '120 €' : '€120'];
  const dinner = ['receipt', de ? 'Essen' : 'Dinner', de ? '60 €' : '€60'];
  const joined = ['check', de ? 'Gruppe' : 'Group', de ? 'Am See' : 'Lake trip'];
  const total = ['check', de ? 'Pro Kopf' : 'Each', de ? '60 €' : '€60'];
  const scenes = [
    [['key', de ? 'Gruppe' : 'Group', de ? 'Am See' : 'Lake trip'], ['key', de ? 'Identität' : 'Identity', de ? 'Privat' : 'Private']],
    [['link', de ? 'Einladung' : 'Invitation', 'AES-GCM'], ['link', 'Link', '#key=…'], 'invite'],
    [joined, joined, 'claim'],
    [cabin, dinner],
    [encrypted, dinner],
    [cabin, dinner, 'upload'],
    [cabin, ['check', cabin[1], cabin[2]], 'download'],
    [total, total],
  ];
  const [mia, sam, transfer] = scenes[step];
  return (
    <div className={styles.lake} aria-hidden="true">
      <Phone name="Mia" screen={mia} before={step === 4 ? cabin : null}/>
      <div className={styles.relay}>
        <Icon name="server"/>
        <b>Relay</b>
        <code key={step}>{step >= 5 ? encrypted[2] : step >= 1 ? '••••••••' : '–'}</code>
      </div>
      <Phone name="Sam" screen={sam} before={step === 6 ? encrypted : null}/>
      {transfer && <div key={transfer} className={styles[transfer]}>
        <span className={styles.packet}><Icon name={transfer === 'invite' ? 'link' : 'lock'}/></span>
      </div>}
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

export default function SecurityFlow({steps: overview}) {
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const de = currentLocale === 'de';
  const [detailed, setDetailed] = useState(false);
  const steps = detailed ? encryptionTrace(de) : overview;
  const [step, setStep] = useState(0);
  const [mode, setMode] = useState('manual');
  const playing = mode === 'playing';
  const last = steps.length - 1;
  const [title, caption, location, fields] = steps[step];
  const action = playing ? 'pause' : step === last ? 'replay' : 'play';
  const labels = de
    ? {play: 'Abspielen', pause: 'Pause', replay: 'Wiederholen', previous: 'Zurück', next: 'Weiter'}
    : {play: 'Play', pause: 'Pause', replay: 'Replay', previous: 'Previous', next: 'Next'};

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      setStep(step + 1);
      if (step + 1 === last) setMode('manual');
    }, 11000);
    return () => clearTimeout(timer);
  }, [playing, step, last]);

  function select(index) {
    setMode('manual');
    setStep(index);
  }

  return (
    <section className={styles.player} data-mode={mode}
      aria-label={de ? 'Animation zur Verschlüsselung' : 'Encryption animation'}>
      <div className={styles.modes}>
        <button type="button" aria-pressed={!detailed} onClick={() => {
          if (detailed) { select(0); setDetailed(false); }
        }}>
          {de ? 'Überblick' : 'Overview'}
        </button>
        <button type="button" aria-pressed={detailed} onClick={() => {
          if (!detailed) { select(0); setDetailed(true); }
        }}>
          {de ? 'Verschlüsselung im Detail' : 'Encryption details'}
        </button>
      </div>
      {!detailed && <Lake step={step} de={de}/>}
      <div className={styles.controls}>
        <button type="button" className={styles.play} onClick={() => {
          if (step === last) setStep(0);
          setMode(playing ? 'paused' : 'playing');
        }}>
          <Icon name={action}/>{labels[action]}
        </button>
        <button type="button" aria-label={labels.previous} disabled={step === 0} onClick={() => select(step - 1)}>
          <Icon name="previous"/>
        </button>
        <span>{step + 1} / {steps.length}</span>
        <button type="button" aria-label={labels.next} disabled={step === last} onClick={() => select(step + 1)}>
          <Icon name="next"/>
        </button>
      </div>
      {detailed ? (
        <>
          <label className={styles.chapters}>
            <span aria-hidden="true">{step + 1}. {title}</span>
            <Icon name="next"/>
            <select value={step} onChange={event => select(Number(event.target.value))}
              aria-label={de ? 'Schritt auswählen' : 'Select step'}>
              {steps.map(([label], index) => (
                <option key={label} value={index}>{index + 1}. {label}</option>
              ))}
            </select>
          </label>
          <Trace key={step} location={location} fields={fields} de={de}/>
        </>
      ) : <div className={styles.track}>
        {steps.map(([label], index) => (
          <button type="button" key={label} aria-current={index === step ? 'step' : undefined}
            aria-label={label} title={label} onClick={() => select(index)}/>
        ))}
      </div>}
      <div className={styles.caption} aria-live="polite" aria-atomic="true">
        {!detailed && <strong>{title}</strong>}
        <p>{caption}</p>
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
