import React, {useState} from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import styles from './index.module.css';

function TripDemo() {
  const [synced, setSynced] = useState(false);
  const {i18n: {currentLocale}} = useDocusaurusContext();
  const euro = new Intl.NumberFormat(currentLocale, {
    style: 'currency', currency: 'EUR', maximumFractionDigits: 0,
  });
  const cabin = 120;
  const dinner = 60;
  const share = (cabin + dinner) / 3;
  return (
    <section className={styles.scene} aria-labelledby="trip">
      <div className={styles.receipt}>
        <div className={styles.caption}><Translate id="home.example">Interactive example</Translate></div>
        <h2 id="trip"><Translate id="home.trip">Lake weekend</Translate></h2>
        <dl>
          <div className={styles.row}>
            <dt>Mia · <Translate id="home.stay">Cabin</Translate></dt><dd>{euro.format(cabin)}</dd>
          </div>
          <div className={styles.row}>
            <dt>Sam · <Translate id="home.meal">Dinner</Translate></dt><dd>{euro.format(dinner)}</dd>
          </div>
          <div className={styles.row}>
            <dt>Jo</dt><dd><Translate id="home.later">Joining later</Translate></dd>
          </div>
        </dl>
        <div aria-live="polite" aria-atomic="true">
          <div className={styles.result}>
            {synced ? <Translate id="home.settled">Jo owes Mia</Translate>
              : <Translate id="home.local">Two offline entries</Translate>}
            {synced && <strong>{euro.format(share)}</strong>}
          </div>
          <p>{synced
            ? <Translate id="home.after">Mia and Sam see the same split. The server can’t read anyone’s name or how much Jo owes.</Translate>
            : <Translate id="home.before">No signal at the lake. Mia and Sam each record a payment on their own phone.</Translate>}
          </p>
        </div>
        <button type="button" onClick={() => setSynced(!synced)}>
          {synced ? <Translate id="home.reset">Replay example</Translate>
            : <Translate id="home.connect">See what happens online</Translate>}
        </button>
      </div>
    </section>
  );
}

function Path({number, to, title, children}) {
  return (
    <Link to={to} className={styles.path}>
      <span className={styles.caption}>{number}</span>
      <h2>{title}<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
        <path d="M4 12h16m-7-7 7 7-7 7"/>
      </svg></h2>
      <p>{children}</p>
    </Link>
  );
}

export default function Home() {
  const description = translate({
    id: 'home.description',
    message: 'Track shared expenses without an account, even offline. Each phone encrypts the entries before sending them.',
  });
  return (
    <Layout title={translate({id: 'home.title', message: 'Private expense sharing without an account'})} description={description}>
      <main className={styles.home}>
        <div className={styles.hero}>
          <div className={styles.copy}>
            <div className={styles.caption}><Translate id="home.tag">Fair Money · End-to-end encrypted</Translate></div>
            <h1><Translate id="home.line1">Split the bill.</Translate><br/>
              <em><Translate id="home.line2">Keep it private.</Translate></em>
            </h1>
            <p>
              <strong className={styles.promise}>
                <Translate id="home.promise">Because your shared expenses are nobody else’s business.</Translate>
              </strong>
              {description}
            </p>
            <Link to="/security/" className={styles.security}>
              <svg aria-hidden="true" width="23" height="23" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.7"/>
                <path d="M10 7.5v9l7-4.5z" fill="currentColor"/>
              </svg>
              <Translate id="home.security">See how encryption works</Translate>
            </Link>
            <div className={styles.actions}>
              <a href="https://money.betz.coffee/"><Translate id="home.open">Open Fair Money</Translate></a>
              <Link to="/guide/"><Translate id="home.guide">How it works</Translate></Link>
            </div>
            <small><Translate id="home.platforms">Use in your browser or install on iOS, Android or desktop.</Translate></small>
          </div>
          <TripDemo/>
        </div>
        <div className={styles.paths}>
          <Path number="01" to="/flows/01-group-creation/" title={<Translate id="home.start">No sign-up queue</Translate>}>
            <Translate id="home.invite">Add a friend by name and include them in the first bill. If they join next week, their share is already there.</Translate>
          </Path>
          <Path number="02" to="/flows/04-synchronization/" title={<Translate id="home.offline">Your devices keep the history</Translate>}>
            <Translate id="home.sync">Even if the sync server loses its copy, a member with the full history can restore the group’s encrypted updates by reconnecting.</Translate>
          </Path>
          <Path number="03" to="/relay-self-hosting/" title={<Translate id="home.host">Your choice of server</Translate>}>
            <Translate id="home.relay">Use the shared relay or run your own. Either way, your devices encrypt the entries before sending them.</Translate>
          </Path>
        </div>
      </main>
    </Layout>
  );
}
