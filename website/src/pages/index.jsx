import React from 'react';
import Layout from '@theme/Layout';
import Link from '@docusaurus/Link';
import Translate, {translate} from '@docusaurus/Translate';
import FeatureComparison from '../components/FeatureComparison';
import SecurityFlow from '../components/SecurityFlow';
import styles from './index.module.css';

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

function Comparison() {
  return (
    <section className={styles.comparison} aria-labelledby="comparison-title">
      <h2 id="comparison-title">
        <Translate id="home.compare.title">What makes Fair Money different?</Translate>
      </h2>
      <p>
        <Translate id="home.compare.pitch">Your group holds the keys. Your devices keep the history. You can even run the server that syncs your expenses.</Translate>
      </p>
      <FeatureComparison/>
      <Link to="/guide/#comparison">
        <Translate id="home.compare.more">How the features compare and where the data comes from</Translate>
      </Link>
    </section>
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
                <path d="M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
              </svg>
              <Translate id="home.security">What stays private?</Translate>
            </Link>
            <div className={styles.actions}>
              <a href="https://money.betz.coffee/"><Translate id="home.open">Open Fair Money</Translate></a>
              <Link to="/guide/"><Translate id="home.guide">How it works</Translate></Link>
            </div>
            <small><Translate id="home.platforms">Use in your browser or install on iOS, Android or desktop.</Translate></small>
          </div>
          <SecurityFlow/>
        </div>
        <Comparison/>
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
