import { documentationUrl, repositoryUrl } from '../lib/project';
import { applicationVersion } from '../platform/BrowserReload';
import { Link } from 'react-router-dom';
import { useI18n } from '../i18n';

export function Footer() {
    const { t, locale } = useI18n();

    return (
        <footer className="mt-auto border-t border-[#004502]/10 px-6 py-8 text-center text-xs text-[#716969]">
            <div className="mb-2 flex flex-wrap justify-center gap-x-4 gap-y-2">
                <Link to="/impressum" className="hover:text-[#004502] hover:underline">{t.footer.impressum}</Link>
                <a href={documentationUrl(locale)} target="_blank" rel="noreferrer" className="hover:underline">{t.footer.docs}</a>
                <a href={repositoryUrl} target="_blank" rel="noreferrer" className="hover:underline">GitHub</a>
                <Link to="/privacy" className="hover:text-[#004502] hover:underline">{t.footer.privacy}</Link>
            </div>
            <div className="tabular-nums">
                &copy; {new Date().getFullYear()} Fair Money · {applicationVersion()}
            </div>
        </footer>
    );
}
