import { spawnSync } from 'node:child_process';

// The minifier processes repository content during the static build only.
// Remove this exception when a patched release is available.
const knownAdvisories = new Set([
    'GHSA-rhj3-8v7v-9x9v',
    'GHSA-8hjf-fpv2-qp3w',
    'GHSA-64vc-xmc6-68xc',
    'GHSA-w94h-pxwq-2r67',
    'GHSA-8qm5-hj8f-2jcg',
    'GHSA-fqqw-8w82-9whr',
    'GHSA-xj2w-hgmw-33h3',
    'GHSA-xwg2-h89f-j6f4',
]);

const audit = spawnSync('npm', ['audit', '--audit-level=high', '--json'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
});
if (audit.error) throw audit.error;
console.log(audit.stdout);
const report = JSON.parse(audit.stdout);
if (report.error || !report.vulnerabilities || !report.metadata?.vulnerabilities) {
    throw new Error('Incomplete documentation audit');
}
if (audit.status === 0) process.exit(0);

const blocking = Object.values(report.vulnerabilities).filter(
    finding => finding.severity === 'high' || finding.severity === 'critical',
);
const [finding] = blocking;
if (audit.status !== 1 || blocking.length !== 1 ||
    finding.name !== 'html-minifier-terser' || finding.severity !== 'high' ||
    !finding.via.length || !finding.via.every(advisory =>
        knownAdvisories.has(advisory.url?.split('/').pop()))) {
    process.exit(1);
}
console.warn('::warning::Known html-minifier-terser advisories in the documentation build. See the audit report above.');
